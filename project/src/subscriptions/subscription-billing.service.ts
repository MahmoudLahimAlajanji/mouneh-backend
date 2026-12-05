import { HttpException, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, SubscriptionDayStatus, SubscriptionStatus, TransactionType } from '../generated/prisma/client';
import { lockUser } from '../common/lock-user';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { OrdersService } from '../orders/orders.service';
import { PrismaService } from '../prisma/prisma.service';
import { LOCK_MS } from './subscriptions.service';

@Injectable()
export class SubscriptionBillingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SubscriptionBillingService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsGateway,
    private readonly orders: OrdersService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.run(), 60 * 60 * 1000);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async run() {
    if (this.running) return;
    this.running = true;
    try {
      const due = await this.prisma.subscriptionDay.findMany({
        where: {
          status: SubscriptionDayStatus.SCHEDULED,
          date: { lt: new Date(Date.now() + LOCK_MS) },
          subscription: { status: { not: SubscriptionStatus.PENDING } },
        },
        select: { id: true, subscriptionId: true, subscription: { select: { userId: true } } },
        orderBy: [{ date: 'asc' }, { id: 'asc' }],
        take: 100,
      });
      for (const day of due) {
        const userId = day.subscription.userId;
        try {
          const orderId = await this.settle(day.id, day.subscriptionId, userId);
          if (orderId) {
            this.notifications.notify(userId, 'subscription.day-settled', { subscriptionId: day.subscriptionId, dayId: day.id, orderId });
            void this.orders.notifyMakers(orderId);
          }
        } catch (error) {
          this.logger.warn(`Subscription day ${day.id} settlement failed`);
          if (error instanceof HttpException && error.getStatus() < 500) {
            try {
              await this.refundDay(day.id, day.subscriptionId, userId);
              this.notifications.notify(userId, 'subscription.day-failed', { subscriptionId: day.subscriptionId, dayId: day.id });
            } catch {
              this.logger.warn(`Subscription day ${day.id} refund failed`);
            }
          }
        }
      }
    } finally {
      this.running = false;
    }
  }

  private settle(dayId: number, subscriptionId: number, userId: number): Promise<number | null> {
    return this.prisma.$transaction(async (tx) => {
      if (!await lockUser(tx, userId)) return null;
      const day = await tx.subscriptionDay.findFirst({
        where: { id: dayId, status: SubscriptionDayStatus.SCHEDULED },
        include: { items: true, subscription: { select: { id: true, userId: true, addressId: true } } },
      });
      if (!day) return null; 
      const order = await this.orders.createSubscriptionOrder(tx, day.subscription, day);
      await tx.subscriptionDay.update({
        where: { id: dayId },
        data: { status: SubscriptionDayStatus.SETTLED, settledAt: new Date() },
      });
      await this.expireIfDone(tx, subscriptionId);
      return order.id;
    });
  }

  
  private refundDay(dayId: number, subscriptionId: number, userId: number) {
    return this.prisma.$transaction(async (tx) => {
      if (!await lockUser(tx, userId)) return;
      const day = await tx.subscriptionDay.findFirst({
        where: { id: dayId, status: SubscriptionDayStatus.SCHEDULED }, select: { heldAmount: true },
      });
      if (!day) return;
      if (day.heldAmount.gt(0)) {
        const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId }, select: { id: true } });
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: { increment: day.heldAmount }, heldBalance: { decrement: day.heldAmount } },
        });
        await tx.walletTransaction.create({ data: {
          walletId: wallet.id, type: TransactionType.REFUND, amount: day.heldAmount,
          note: `Subscription #${subscriptionId} day could not be fulfilled`,
        } });
      }
      await tx.subscriptionDay.update({
        where: { id: dayId },
        data: { status: SubscriptionDayStatus.CANCELLED, cancelledAt: new Date(), heldAmount: 0 },
      });
      await this.expireIfDone(tx, subscriptionId);
    });
  }

  private async expireIfDone(tx: Prisma.TransactionClient, subscriptionId: number) {
    const left = await tx.subscriptionDay.count({ where: { subscriptionId, status: SubscriptionDayStatus.SCHEDULED } });
    if (!left) {
      await tx.subscription.updateMany({
        where: { id: subscriptionId, status: SubscriptionStatus.ACTIVE },
        data: { status: SubscriptionStatus.EXPIRED, endDate: new Date() },
      });
    }
  }
}