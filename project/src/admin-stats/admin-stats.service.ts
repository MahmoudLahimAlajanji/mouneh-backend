import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { OrderStatus, Role, SubscriptionStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AdminStatsService {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  async stats() {
    const [users, orders, special, delivered, commission, activeSubs, scans, topBoxes, wallet] = await Promise.all([
      this.prisma.user.groupBy({ by: ['role'], _count: { _all: true } }),
      this.prisma.order.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.specialOrderRequest.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.order.aggregate({ where: { status: OrderStatus.DELIVERED }, _sum: { total: true } }),
      this.prisma.orderItem.aggregate({
        where: { order: { status: OrderStatus.DELIVERED } }, _sum: { platformFee: true },
      }),
      this.prisma.subscription.count({ where: { status: SubscriptionStatus.ACTIVE } }),
      this.prisma.voiceMessage.aggregate({ _sum: { scanCount: true } }),
      this.prisma.box.findMany({
        orderBy: [{ counter: 'desc' }, { id: 'asc' }], take: 5, select: { id: true, name: true, counter: true },
      }),
      this.prisma.wallet.findFirst({
        where: { user: { email: this.config.get<string>('ADMIN_EMAIL'), role: Role.ADMIN } },
        select: { balance: true },
      }),
    ]);

    return {
      users: Object.fromEntries(users.map((row) => [row.role, row._count._all])),
      orders: Object.fromEntries(orders.map((row) => [row.status, row._count._all])),
      specialOrders: Object.fromEntries(special.map((row) => [row.status, row._count._all])),
      deliveredRevenue: (delivered._sum.total ?? 0).toString(),
      platformCommission: (commission._sum.platformFee ?? 0).toString(),
      adminWalletBalance: (wallet?.balance ?? 0).toString(),
      activeSubscriptions: activeSubs,
      voiceScans: scans._sum.scanCount ?? 0,
      topBoxes,
    };
  }
}