import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role, SpecialOrderStatus } from '../generated/prisma/client';
import { AuthIdentity } from '../common/decorators/current-user.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { PrismaService } from '../prisma/prisma.service';
import { isCancellableBefore, PLATFORM_FEE_RATE, SPECIAL_ORDER_DISCOUNT } from '../orders/orders.accounting';
import {
  CreateSpecialOrderDto,
  QuoteLineDto,
  SpecialOrderDecisionDto,
  SpecialOrderReplyDto,
} from './dto/special-order.dto';

const MAX_MONEY = '99999999.99';

@Injectable()
export class SpecialOrdersService {
  constructor(private readonly prisma: PrismaService, private readonly notifications: NotificationsGateway) {}

  async create(userId: number, input: CreateSpecialOrderDto) {
    const eventDate = new Date(input.eventDate);
    if (!Number.isFinite(eventDate.getTime()) || eventDate <= new Date()) {
      throw new BadRequestException('The event date must be in the future');
    }
    if (input.items.some((l) => (l.itemId == null) === (l.boxId == null))) {
      throw new BadRequestException('Each line needs exactly one item or box');
    }

    const request = await this.prisma.$transaction(async (tx) => {
      const items = await tx.item.findMany({
        where: { id: { in: input.items.flatMap((l) => (l.itemId ? [l.itemId] : [])) }, grandMother: { isActive: true } },
      });
      const boxes = await tx.box.findMany({
        where: { id: { in: input.items.flatMap((l) => (l.boxId ? [l.boxId] : [])) }, isAvailable: true },
      });
      const lines = input.items.map((line) => {
        const found = line.itemId ? items.find((i) => i.id === line.itemId) : boxes.find((b) => b.id === line.boxId);
        if (!found) throw new NotFoundException('Item or box not found');
        const unitPrice = 'totalPrice' in found ? found.totalPrice : found.price;
        const total = unitPrice.times(line.quantity);
        if (total.gt(MAX_MONEY)) throw new BadRequestException('A line total exceeds the supported amount.');
        return {
          itemId: line.itemId, boxId: line.boxId, itemName: found.name, unitPrice, quantity: line.quantity, total,
          platformFee: total.times(PLATFORM_FEE_RATE).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
        };
      });
      const price = lines.reduce((sum, l) => sum.plus(l.total), new Prisma.Decimal(0));
      if (price.gt(MAX_MONEY)) throw new BadRequestException('The request total exceeds the supported amount.');
      return tx.specialOrderRequest.create({
        data: { userId, price, eventDate, items: { create: lines } },
        include: { items: true },
      });
    });

    
    void this.notifyAdmins('special-order.requested', {
      id: request.id,
      userId,
      eventDate: request.eventDate,
      message: `طلب خاص جديد (أعراس/فعاليات) رقم #${request.id}`,
    }).catch(() => undefined);

    return request;
  }

  private async notifyAdmins(event: string, data: Record<string, unknown>): Promise<void> {
    const admins = await this.prisma.user.findMany({ where: { role: Role.ADMIN, isActive: true }, select: { id: true } });
    for (const { id } of admins) this.notifications.notify(id, event, data);
  }

  async list(user: AuthIdentity, query: PaginationDto) {
    const where = user.role === Role.ADMIN ? {} : { userId: user.userId };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.specialOrderRequest.findMany({
        where, include: { items: true }, orderBy: { id: 'desc' }, skip: query.skip, take: query.limit,
      }),
      this.prisma.specialOrderRequest.count({ where }),
    ]);
    return { data, total, page: query.page, limit: query.limit };
  }

 setStatus(id: number, { status, lines }: SpecialOrderDecisionDto) {
  if (lines && status !== SpecialOrderStatus.QUOTED) {
    throw new BadRequestException('Prices can only be set when quoting.');
  }
  if (status === SpecialOrderStatus.QUOTED && !lines?.length) {
    throw new BadRequestException('A quote must set a price for every line.');
  }
  const from = status === SpecialOrderStatus.QUOTED
    ? [SpecialOrderStatus.REQUESTED]
    : [SpecialOrderStatus.REQUESTED, SpecialOrderStatus.QUOTED];
  return this.transition(id, undefined, status, from, lines);
}


async reply(userId: number, id: number, { status }: SpecialOrderReplyDto) {
  if (status === SpecialOrderStatus.CANCELLED) {
    const found = await this.prisma.specialOrderRequest.findFirst({
      where: { id, userId }, select: { status: true, eventDate: true },
    });
    if (found?.status === SpecialOrderStatus.ACCEPTED && !isCancellableBefore(found.eventDate)) {
      throw new ConflictException('An accepted request can only be cancelled up to 3 days before the event.');
    }
  }
  const from = status === SpecialOrderStatus.ACCEPTED
    ? [SpecialOrderStatus.QUOTED]
    : [SpecialOrderStatus.REQUESTED, SpecialOrderStatus.QUOTED, SpecialOrderStatus.ACCEPTED];
  return this.transition(id, userId, status, from);
}

  private async applyQuote(tx: Prisma.TransactionClient, requestId: number, quote: QuoteLineDto[]) {
    const lines = await tx.specialOrderItem.findMany({ where: { specialOrderId: requestId } });
        const prices = new Map(quote.map((line) => [
      line.id,
      new Prisma.Decimal(line.unitPrice).times(SPECIAL_ORDER_DISCOUNT).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
    ]));
        if (prices.size !== quote.length || quote.length !== lines.length
      || quote.some((line) => !lines.some((row) => row.id === line.id))) {
      throw new BadRequestException('Quote must price every line of this request exactly once.');
     }
    let price = new Prisma.Decimal(0);
    for (const line of lines) {
      const unitPrice = prices.get(line.id) ?? line.unitPrice;
      const total = unitPrice.times(line.quantity);
      if (total.gt(MAX_MONEY)) throw new BadRequestException('A line total exceeds the supported amount.');
      const platformFee = total.times(PLATFORM_FEE_RATE).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      await tx.specialOrderItem.update({ where: { id: line.id }, data: { unitPrice, total, platformFee } });
      price = price.plus(total);
    }
    if (price.gt(MAX_MONEY)) throw new BadRequestException('The request total exceeds the supported amount.');
    await tx.specialOrderRequest.update({ where: { id: requestId }, data: { price } });
    return price;
  }

  private async transition(
    id: number,
    userId: number | undefined,
    status: SpecialOrderStatus,
    from: SpecialOrderStatus[],
    quote?: QuoteLineDto[],
  ) {
    const { row, changed } = await this.prisma.$transaction(async (tx) => {
      const found = await tx.specialOrderRequest.findFirst({
        where: { id, ...(userId ? { userId } : {}) }, include: { order: { select: { id: true } } },
      });
      if (!found) throw new NotFoundException('Special order not found');
      const { order, ...row } = found;
      if (row.status === status) return { row, changed: false };
      if (!from.includes(row.status) || order) throw new ConflictException('The request cannot move to that status');
      const updated = await tx.specialOrderRequest.updateMany({ where: { id, status: row.status }, data: { status } });
      if (!updated.count) throw new ConflictException('The request changed concurrently');
      const price = quote?.length ? await this.applyQuote(tx, id, quote) : row.price;
      return { row: { ...row, status, price }, changed: true };
    });
    if (changed && !userId) this.notifications.notify(row.userId, 'special-order.status', { id, status });
    return row;
  }
}