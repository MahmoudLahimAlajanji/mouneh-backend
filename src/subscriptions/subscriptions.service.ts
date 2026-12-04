import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common'; // [معدّل]
import { ConfigService } from '@nestjs/config'; 
import { PlanType, Prisma, Role, SubscriptionDayStatus, SubscriptionStatus, TransactionType } from '../generated/prisma/client'; // [معدّل]
import { PaginationDto } from '../common/dto/pagination.dto';
import { lockUser } from '../common/lock-user';
import { sumMoney } from '../orders/orders.accounting';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSubscriptionDto, SubscriptionLineDto, UpdateSubscriptionDayDto } from './dto/create-subscription.dto';
import { AdminListSubscriptionsDto } from './dto/admin-list-subscriptions.dto';

export const MEALS_CATEGORY_ID = 3;
export const LOCK_MS = 24 * 60 * 60 * 1000;
const DISCOUNT_FACTOR = new Prisma.Decimal('0.90'); 
const PLAN_FEES: Record<PlanType, Prisma.Decimal> = {
  [PlanType.WEEKLY]: new Prisma.Decimal('5.00'),
  [PlanType.MONTHLY]: new Prisma.Decimal('15.00'),
};

const detailInclude = {
  days: {
    orderBy: { date: 'asc' as const },
    include: {
      items: { orderBy: { id: 'asc' as const }, include: { item: { select: { id: true, name: true, image: true } } } },
    },
  },
} satisfies Prisma.SubscriptionInclude;

const utcDay = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
const isLocked = (date: Date, now: Date) => date.getTime() - now.getTime() < LOCK_MS;
const lineTotal = (lines: { price: Prisma.Decimal; quantity: number }[]) => sumMoney(lines.map((line) => line.price.mul(line.quantity)));
const money = (value: Prisma.Decimal) => value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
const discountedUnit = (price: Prisma.Decimal) => money(price.times(DISCOUNT_FACTOR));
const discountedTotal = (lines: { price: Prisma.Decimal; quantity: number }[]) =>
  sumMoney(lines.map((line) => discountedUnit(line.price).mul(line.quantity)));


export function planEndDate(start: Date, plan: PlanType): Date {
  const date = new Date(start);
  if (plan === PlanType.WEEKLY) {
    date.setUTCDate(date.getUTCDate() + 7);
    return date;
  }
  const day = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + 1);
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, lastDay));
  return date;
}

export function quote(days: { items: { price: Prisma.Decimal; quantity: number }[] }[], planType: PlanType) {
  const subtotal = sumMoney(days.map((day) => lineTotal(day.items)));
  const held = days.map((day) => discountedTotal(day.items));
  const mealsTotal = sumMoney(held);
  const fee = PLAN_FEES[planType];
  return { subtotal, discount: subtotal.minus(mealsTotal), mealsTotal, fee, total: mealsTotal.plus(fee), held };
}

@Injectable()
export class SubscriptionsService {
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {} 
  private async priceLines(tx: Prisma.TransactionClient, lines: SubscriptionLineDto[], kept?: Map<number, Prisma.Decimal>) {
    const ids = new Set<number>();
    for (const line of lines) {
      if (ids.has(line.itemId)) throw new BadRequestException('Combine duplicate meals into one line');
      ids.add(line.itemId);
    }
    const items = await tx.item.findMany({
      where: { id: { in: [...ids] }, categoryId: MEALS_CATEGORY_ID, grandMother: { isActive: true } },
      select: { id: true, price: true },
    });
    if (items.length !== ids.size) throw new BadRequestException('Only available items from the Meals category can be scheduled');
    const prices = new Map(items.map(({ id, price }) => [id, price]));
    return lines.map(({ itemId, quantity }) => ({ itemId, quantity, price: kept?.get(itemId) ?? prices.get(itemId)! }));
  }

  async create(userId: number, input: CreateSubscriptionDto) {
    const now = new Date();
    const seen = new Set<number>();
    const days = input.days.map((day) => {
      const parsed = new Date(day.date);
      if (!Number.isFinite(parsed.getTime())) throw new BadRequestException('Invalid day date');
      const date = utcDay(parsed);
      if (seen.has(date.getTime())) throw new BadRequestException('Each date can be scheduled only once');
      seen.add(date.getTime());
      if (isLocked(date, now)) throw new BadRequestException('Each day must be at least 24 hours in the future');
      return { date, items: day.items };
    }).sort((a, b) => a.date.getTime() - b.date.getTime());

    const startDate = days[0].date;
    if (days[days.length - 1].date >= planEndDate(startDate, input.planType)) {
      throw new BadRequestException('All days must fall inside the plan period');
    }

    return this.prisma.$transaction(async (tx) => {
      
    await this.checkAddress(tx, userId, input.addressId, days.map((day) => day.items.map((line) => line.itemId)));
      const priced: { date: Date; items: { itemId: number; quantity: number; price: Prisma.Decimal }[] }[] = [];
      for (const day of days) priced.push({ date: day.date, items: await this.priceLines(tx, day.items) });
      const q = quote(priced, input.planType);
      return tx.subscription.create({
        data: {
          userId,
          addressId: input.addressId,
          planType: input.planType,
          startDate,
          price: q.total,
          discount: q.discount,
          planFee: q.fee,
          days: { create: priced.map(({ date, items }) => ({ date, items: { createMany: { data: items } } })) },
        },
        include: detailInclude,
      });
    });
  }

  async confirm(userId: number, id: number) {
    return this.prisma.$transaction(async (tx) => {
      if (!await lockUser(tx, userId)) throw new NotFoundException('User not found');
      const current = await tx.subscription.findFirst({
        where: { id, userId },
        include: { days: { where: { status: SubscriptionDayStatus.SCHEDULED }, orderBy: { date: 'asc' }, include: { items: true } } },
      });
      if (!current) throw new NotFoundException('Subscription not found');
      if (current.status !== SubscriptionStatus.PENDING) throw new ConflictException('Subscription is already confirmed or closed');
      if (current.days.length === 0) throw new ConflictException('The schedule has no days');
      if (current.days.some((day) => isLocked(day.date, new Date()))) {
        throw new ConflictException('A scheduled day is less than 24 hours away; remove it or create a new schedule');
      }

       if (current.addressId == null) throw new ConflictException('The subscription has no address; create a new schedule with one.');
      await this.checkAddress(tx, userId, current.addressId, current.days.map((day) => day.items.map((line) => line.itemId)));
      const q = quote(current.days, current.planType);
      
      const wallet = await tx.wallet.upsert({ where: { userId }, create: { userId }, update: {}, select: { id: true } });
      const debited = await tx.wallet.updateMany({
        where: { id: wallet.id, balance: { gte: q.total } },
        data: { balance: { decrement: q.total }, heldBalance: { increment: q.mealsTotal } },
      });
      if (!debited.count) throw new ConflictException(`Insufficient wallet balance: ${q.total.toFixed(2)} required`);
      await tx.walletTransaction.createMany({ data: [
        { walletId: wallet.id, type: TransactionType.HOLD, amount: q.mealsTotal, note: `Subscription #${id} meals (10% first-subscription discount applied)` },
        { walletId: wallet.id, type: TransactionType.PAYMENT, amount: q.fee, note: `Subscription #${id} ${current.planType} plan fee` },
      ] });
      
      const admin = await tx.user.findFirst({
        where: { email: this.config.get<string>('ADMIN_EMAIL'), role: Role.ADMIN, isActive: true }, select: { id: true },
      });
      if (!admin) throw new ServiceUnavailableException('The platform settlement wallet is unavailable.');
      const adminWallet = await tx.wallet.upsert({
        where: { userId: admin.id },
        create: { userId: admin.id, balance: q.fee },
        update: { balance: { increment: q.fee } },
        select: { id: true },
      });
      await tx.walletTransaction.create({ data: {
        walletId: adminWallet.id, type: TransactionType.DEPOSIT, amount: q.fee, note: `Subscription #${id} plan fee`,
      } });
      for (const [index, day] of current.days.entries()) {
        await tx.subscriptionDay.update({ where: { id: day.id }, data: { heldAmount: q.held[index] } });
      }
      await tx.subscription.update({
        where: { id },
        data: { status: SubscriptionStatus.ACTIVE, price: q.total, discount: q.discount, planFee: q.fee },
      });
      return tx.subscription.findUniqueOrThrow({ where: { id }, include: detailInclude });
    });
  }

  private changeDay(userId: number, id: number, dayId: number, input: UpdateSubscriptionDayDto, save: boolean) {
    return this.prisma.$transaction(async (tx) => {
      if (!await lockUser(tx, userId)) throw new NotFoundException('User not found');

      const sub = await tx.subscription.findFirst({ where: { id, userId }, select: { status: true, planType: true, addressId: true } })
      if (!sub) throw new NotFoundException('Subscription not found');
      if (sub.status !== SubscriptionStatus.PENDING && sub.status !== SubscriptionStatus.ACTIVE) {
        throw new ConflictException('Subscription cannot be edited');
      }
      const day = await tx.subscriptionDay.findFirst({ where: { id: dayId, subscriptionId: id }, include: { items: true } });
      if (!day) throw new NotFoundException('Subscription day not found');
      if (day.status !== SubscriptionDayStatus.SCHEDULED) throw new ConflictException('This day is cancelled or settled');
      const confirmed = sub.status === SubscriptionStatus.ACTIVE;
      if (confirmed && isLocked(day.date, new Date())) {
        throw new ConflictException('Meals can be changed up to 24 hours before the scheduled day');
      }
     if (sub.addressId != null) await this.checkAddress(tx, userId, sub.addressId, [input.items.map((line) => line.itemId)]);
      const lines = await this.priceLines(tx, input.items, new Map(day.items.map(({ itemId, price }) => [itemId, price])));
      let effect = confirmed ? discountedTotal(lines).minus(discountedTotal(day.items)) : new Prisma.Decimal(0);
      if (effect.lt(0)) effect = Prisma.Decimal.max(effect, day.heldAmount.negated());
      const wallet = await tx.wallet.upsert({ where: { userId }, create: { userId }, update: {}, select: { id: true, balance: true } });
      const sufficient = !effect.gt(0) || wallet.balance.gte(effect);
      const message = sufficient ? null : `Insufficient wallet balance: ${effect.toFixed(2)} required, ${wallet.balance.toFixed(2)} available`;

      if (!save) {
        return {
          subscriptionId: id, dayId,
          difference: effect.toFixed(2),
          action: effect.gt(0) ? 'CHARGE' : effect.lt(0) ? 'REFUND' : 'NONE',
          walletBalance: wallet.balance.toFixed(2),
          sufficient, message,
        };
      }
      if (!sufficient) throw new ConflictException(message!);

      await tx.subscriptionDayItem.deleteMany({ where: { dayId } });
      await tx.subscriptionDayItem.createMany({ data: lines.map((line) => ({ ...line, dayId })) });
      if (confirmed && !effect.isZero()) {
        const amount = effect.abs();
        
        if (effect.gt(0)) {
          const ok = await tx.wallet.updateMany({
            where: { id: wallet.id, balance: { gte: amount } },
            data: { balance: { decrement: amount }, heldBalance: { increment: amount } },
          });
          if (!ok.count) throw new ConflictException('Insufficient wallet balance');
        } else {
          await tx.wallet.update({
            where: { id: wallet.id },
            data: { balance: { increment: amount }, heldBalance: { decrement: amount } },
          });
        }
        await tx.walletTransaction.create({ data: {
          walletId: wallet.id,
          type: effect.gt(0) ? TransactionType.HOLD : TransactionType.REFUND,
          amount,
          note: `Subscription #${id} day ${day.date.toISOString().slice(0, 10)} meals changed`,
        } });
        await tx.subscriptionDay.update({ where: { id: dayId }, data: { heldAmount: { increment: effect } } });
        await tx.subscription.update({ where: { id }, data: { price: { increment: effect } } });
      }
      if (!confirmed) {
        const all = await tx.subscriptionDay.findMany({
          where: { subscriptionId: id, status: SubscriptionDayStatus.SCHEDULED }, orderBy: { date: 'asc' }, include: { items: true },
        });
        const q = quote(all, sub.planType);
        await tx.subscription.update({ where: { id }, data: { price: q.total, discount: q.discount, planFee: q.fee } });
      }
      return tx.subscription.findUniqueOrThrow({ where: { id }, include: detailInclude });
    });
  }

  previewDay(userId: number, id: number, dayId: number, input: UpdateSubscriptionDayDto) {
    return this.changeDay(userId, id, dayId, input, false);
  }

  updateDay(userId: number, id: number, dayId: number, input: UpdateSubscriptionDayDto) {
    return this.changeDay(userId, id, dayId, input, true);
  }

  
  async cancelDay(userId: number, id: number, dayId: number) {
    return this.prisma.$transaction(async (tx) => {
      if (!await lockUser(tx, userId)) throw new NotFoundException('User not found');
      const sub = await tx.subscription.findFirst({ where: { id, userId }, select: { status: true } });
      if (!sub) throw new NotFoundException('Subscription not found');
      if (sub.status !== SubscriptionStatus.PENDING && sub.status !== SubscriptionStatus.ACTIVE) {
        throw new ConflictException('Subscription cannot be edited');
      }
      const day = await tx.subscriptionDay.findFirst({ where: { id: dayId, subscriptionId: id } });
      if (!day) throw new NotFoundException('Subscription day not found');
      if (day.status !== SubscriptionDayStatus.SCHEDULED) throw new ConflictException('This day is already cancelled or settled');
      const now = new Date();
      if (sub.status === SubscriptionStatus.ACTIVE && isLocked(day.date, now)) {
        throw new ConflictException('A day can be cancelled up to 24 hours before its date');
      }
      if (day.heldAmount.gt(0)) {
        const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId }, select: { id: true } });
        await tx.wallet.update({
          where: { id: wallet.id },
          data: { balance: { increment: day.heldAmount }, heldBalance: { decrement: day.heldAmount } },
        });
        await tx.walletTransaction.create({ data: {
          walletId: wallet.id, type: TransactionType.REFUND, amount: day.heldAmount,
          note: `Subscription #${id} day ${day.date.toISOString().slice(0, 10)} cancelled`,
        } });
      }
      await tx.subscriptionDay.update({ where: { id: dayId }, data: { status: SubscriptionDayStatus.CANCELLED, cancelledAt: now, heldAmount: 0 } });
      const left = await tx.subscriptionDay.count({ where: { subscriptionId: id, status: SubscriptionDayStatus.SCHEDULED } });
      if (!left) {
        await tx.subscription.updateMany({
          where: { id, status: SubscriptionStatus.ACTIVE }, data: { status: SubscriptionStatus.CANCELLED, cancelledAt: now, endDate: now },
        });
      }
      return tx.subscription.findUniqueOrThrow({ where: { id }, include: detailInclude });
    });
  }

  async list(userId: number, pagination: PaginationDto) {
    const where = { userId };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.subscription.findMany({ where, include: detailInclude, orderBy: { id: 'desc' }, skip: pagination.skip, take: pagination.limit }),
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
        days: { orderBy: { date: 'asc' }, include: { items: { include: { item: { select: { id: true, name: true } } } } } },
      },
    }),
    this.prisma.subscription.count({ where }),
  ]);
  return { data, total, page, limit };
}

  async get(userId: number, id: number) {
    const row = await this.prisma.subscription.findFirst({ where: { userId, id }, include: detailInclude });
    if (!row) throw new NotFoundException('Subscription not found');
    return row;
  }

  
  async cancel(userId: number, id: number) {
    return this.prisma.$transaction(async (tx) => {
      if (!await lockUser(tx, userId)) throw new NotFoundException('User not found');
      const current = await tx.subscription.findFirst({ where: { userId, id }, include: { days: true } });
      if (!current) throw new NotFoundException('Subscription not found');
      if (current.status === SubscriptionStatus.CANCELLED) return tx.subscription.findUniqueOrThrow({ where: { id }, include: detailInclude });
      if (current.status === SubscriptionStatus.EXPIRED) throw new ConflictException('Subscription is finished');

      const now = new Date();
      let refund = new Prisma.Decimal(0);
      for (const day of current.days) {
        if (day.status !== SubscriptionDayStatus.SCHEDULED) continue;
        if (current.status === SubscriptionStatus.ACTIVE && isLocked(day.date, now)) continue;
        refund = refund.plus(day.heldAmount);
        await tx.subscriptionDay.update({ where: { id: day.id }, data: { status: SubscriptionDayStatus.CANCELLED, cancelledAt: now, heldAmount: 0 } });
      }
      if (refund.gt(0)) {
        const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId }, select: { id: true } });
        await tx.wallet.update({ where: { id: wallet.id }, data: { balance: { increment: refund }, heldBalance: { decrement: refund } } });
        await tx.walletTransaction.create({ data: {
          walletId: wallet.id, type: TransactionType.REFUND, amount: refund, note: `Subscription #${id} cancelled`,
        } });
      }
      await tx.subscription.update({ where: { id }, data: { status: SubscriptionStatus.CANCELLED, cancelledAt: now, endDate: now } });
      return tx.subscription.findUniqueOrThrow({ where: { id }, include: detailInclude });
    });
  }

    
  private async checkAddress(tx: Prisma.TransactionClient, userId: number, addressId: number, days: number[][]) {
       const customer = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { phone: true } });
     if (!customer.phone) throw new BadRequestException('Add a phone number to your profile before subscribing.');
     
    const address = await tx.address.findFirst({ where: { id: addressId, userId }, select: { country: true } });
    if (!address) throw new NotFoundException('Address not found');
    const country = address.country.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(country)) {
      throw new BadRequestException('The address country must be a 2-letter ISO code. Update the address first.');
    }
    if (country === this.config.get<string>('LOCAL_COUNTRY_CODE', 'SY')) return;
    for (const itemIds of days) {
      const items = await tx.item.findMany({ where: { id: { in: itemIds } }, select: { isShippable: true, grandMotherId: true } });
      if (items.some((item) => !item.isShippable)) {
        throw new ConflictException('One or more meals cannot be shipped internationally. See GET /api/items/shippable.');
      }
      if (new Set(items.map((item) => item.grandMotherId)).size > 1) {
        throw new ConflictException('International orders must contain meals from a single grandma per day.');
      }
    }
  }

}