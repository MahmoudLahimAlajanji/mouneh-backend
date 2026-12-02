import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PlanType, Prisma, SubscriptionStatus } from '../generated/prisma/client';
import { PaginationDto } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { AdminListSubscriptionsDto } from './dto/admin-list-subscriptions.dto';

export function nextBillingDate(start: Date, plan: PlanType): Date {
  const date = new Date(start);
  if (plan === PlanType.WEEKLY) {
    date.setUTCDate(date.getUTCDate() + 7);
    return date;
  }
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + (plan === PlanType.MONTHLY ? 1 : 3));
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date;
}

@Injectable()
export class SubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(userId: number, input: CreateSubscriptionDto) {
   const now = new Date();
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const startDate = input.startDate ? new Date(input.startDate) : today;
    if (!Number.isFinite(startDate.getTime()) || startDate < today) {
       throw new BadRequestException('The subscription start must be now or in the future');
     }

    const keys = new Set<string>();
    for (const line of input.items) {
      if ((line.itemId == null) === (line.boxId == null)) {
        throw new BadRequestException('Each subscription line needs exactly one item or box');
      }
      const key = line.itemId != null ? `item:${line.itemId}` : `box:${line.boxId}`;
      if (keys.has(key)) throw new BadRequestException('Combine duplicate items or boxes into one line');
      keys.add(key);
    }

    const  subscription  = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId }, select: { email: true, fullName: true },
      });
      if (input.addressId != null && !await tx.address.findFirst({ where: { id: input.addressId, userId } })) {
        throw new NotFoundException('Address not found');
      }

      const items = await tx.item.findMany({
        where: { id: { in: input.items.flatMap((line) => line.itemId == null ? [] : [line.itemId]) }, grandMother: { isActive: true } },
        select: { id: true, price: true },
      });
      const boxes = await tx.box.findMany({
        where: { id: { in: input.items.flatMap((line) => line.boxId == null ? [] : [line.boxId]) }, isAvailable: true },
        select: { id: true, totalPrice: true },
      });
      const itemPrices = new Map(items.map(({ id, price }) => [id, price]));
      const boxPrices = new Map(boxes.map(({ id, totalPrice }) => [id, totalPrice]));
      const lines = input.items.map(({ itemId, boxId, quantity }) => {
        const price = itemId != null ? itemPrices.get(itemId) : boxPrices.get(boxId!);
        if (!price) throw new NotFoundException('A subscription item or box is unavailable');
        return { itemId, boxId, quantity, price };
      });
      const price = lines.reduce((sum, line) => sum.plus(line.price.mul(line.quantity)), new Prisma.Decimal(0));
      const subscription = await tx.subscription.create({
        data: {
          userId,
          addressId: input.addressId,
          planType: input.planType,
          status: SubscriptionStatus.ACTIVE,
          startDate,
          nextBillingDate: startDate,
          price,
          items: { createMany: { data: lines } },
        },
        include: { items: true },
      });
      return subscription;
    });
    return subscription;
  }

  async list(userId: number, pagination: PaginationDto) {
    const where = { userId };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.subscription.findMany({ where, include: { items: true }, orderBy: { id: 'desc' }, skip: pagination.skip, take: pagination.limit }),
      this.prisma.subscription.count({ where }),
    ]);
    return { data, total, page: pagination.page, limit: pagination.limit };
  }

  async listAll({ page, limit, skip, search, status, planType, userId }: AdminListSubscriptionsDto) {
  const where: Prisma.SubscriptionWhereInput = {
    status,
    planType,
    userId,
    user: search
      ? { OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ] }
      : undefined,
  };
  const [data, total] = await this.prisma.$transaction([
    this.prisma.subscription.findMany({
      where, skip, take: limit, orderBy: { id: 'desc' },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        items: { include: { item: { select: { id: true, name: true } }, box: { select: { id: true, name: true } } } },
      },
    }),
    this.prisma.subscription.count({ where }),
  ]);
  return { data, total, page, limit };
}

  async get(userId: number, id: number) {
    const row = await this.prisma.subscription.findFirst({ where: { userId, id }, include: { items: true } });
    if (!row) throw new NotFoundException('Subscription not found');
    return row;
  }

  async changeStatus(userId: number, id: number, status: SubscriptionStatus) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.subscription.findFirst({ where: { userId, id }, include: { items: true } });
      if (!current) throw new NotFoundException('Subscription not found');
      if (current.status === status) return current;
      if (current.status === SubscriptionStatus.CANCELLED) throw new ConflictException('Subscription is cancelled');

      const now = new Date();
      const billingDate = status === SubscriptionStatus.ACTIVE && current.nextBillingDate < now
        ? nextBillingDate(now, current.planType)
        : current.nextBillingDate;
        const result = await tx.subscription.updateMany({
         where: { id, userId, status: current.status },
        data: {
         status,
           nextBillingDate: billingDate,
         ...(status === SubscriptionStatus.CANCELLED ? { cancelledAt: now, endDate: now } : {}),
       },
        });
      if (!result.count) throw new ConflictException('Subscription changed concurrently');
      return tx.subscription.findUniqueOrThrow({ where: { id }, include: { items: true } });
    });
  }
}
