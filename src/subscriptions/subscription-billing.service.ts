import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { OrderType, PaymentMethod, SubscriptionStatus } from '../generated/prisma/client';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { OrdersService } from '../orders/orders.service';
import { PrismaService } from '../prisma/prisma.service';
import { nextBillingDate } from './subscriptions.service';

const utcDay = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));

@Injectable()
export class SubscriptionBillingService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SubscriptionBillingService.name);
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly orders: OrdersService,
    private readonly notifications: NotificationsGateway,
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
      const due = await this.prisma.subscription.findMany({
        where: {
          status: SubscriptionStatus.ACTIVE,
          nextBillingDate: { lte: new Date() },
          user: { isActive: true },
        },
        select: { id: true, userId: true, addressId: true, planType: true, nextBillingDate: true },
        orderBy: [{ nextBillingDate: 'asc' }, { id: 'asc' }],
        take: 100,
      });
      for (const sub of due) {
        const next = utcDay(nextBillingDate(new Date(), sub.planType));
        const claimed = await this.prisma.subscription.updateMany({
          where: { id: sub.id, status: SubscriptionStatus.ACTIVE, nextBillingDate: sub.nextBillingDate },
          data: { nextBillingDate: next },
        });
        if (!claimed.count) continue;
        try {
          await this.orders.create(sub.userId, {
            orderType: OrderType.SUBSCRIPTION,
            paymentMethod: PaymentMethod.WALLET,
            subscriptionId: sub.id,
             ...(sub.addressId != null
              ? { addressId: sub.addressId }
              : { delivery: { pickup: true } }),
          });
        } catch {
          // إعادة المحاولة غداً (لا كل ساعة) حتى لا يبقى الاشتراك الفاشل في مقدمة الطابور
          const retry = utcDay(new Date(Date.now() + 24 * 60 * 60 * 1000));
          await this.prisma.subscription.updateMany({
            where: { id: sub.id, status: SubscriptionStatus.ACTIVE, nextBillingDate: next },
            data: { nextBillingDate: retry },
          });
          this.notifications.notify(sub.userId, 'subscription.billing-failed', { subscriptionId: sub.id });
          this.logger.warn(`Subscription ${sub.id} billing failed`);
        }
      }
    } finally {
      this.running = false;
    }
  }
}