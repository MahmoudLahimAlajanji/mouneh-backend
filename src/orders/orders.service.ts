import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConfigService } from '@nestjs/config';
import {
  DeliveryMethod,
  DeliveryStatus,
  ItemSize, // SIZE
  OrderStatus,
  OrderType,
  PaymentMethod,
  PaymentStatus,
  Prisma,
  Role,
  SpecialOrderStatus,
  TransactionType,
} from '../generated/prisma/client';
import type { Cache } from 'cache-manager';
import { createHash } from 'node:crypto';
import {  boxesKey, invalidateCatalog } from '../common/catalog/cache';
import { AuthIdentity } from '../common/decorators/current-user.decorator';
import { NotificationsGateway } from '../notifications/notifications.gateway';
import { PrismaService } from '../prisma/prisma.service';
import { CreateOrderDto, DeliverOrderDto, ListOrdersDto, UpdateOrderStatusDto } from './dto/CreateOrderDto.dto';
import {
  countInventory,
  MAX_DATABASE_INT,
  priceLine,
  PricedLine,
  sumMoney,
  isCancellableBefore,
  isWithinPaidCancelWindow,
  SIZE_MULTIPLIER, // SIZE
} from './orders.accounting';

type LineSource = { itemId?: number; boxId?: number; quantity: number; unitPrice?: Prisma.Decimal; size?: ItemSize }; // SIZE
type InventoryLine = Pick<PricedLine, 'boxId' | 'quantity' | 'components'>;

const maxOrderTotal = '99999999.99'; 
const maxWalletMoney = '9999999999.99'; 
const MAX_OPEN_UNPAID_ORDERS = 10;
const CART_DISCOUNT_FACTOR = new Prisma.Decimal('0.90'); 

const orderSelect = {
  id: true,
  userId: true,
  addressId: true,
  subscriptionId: true,
  specialOrderRequestId: true,
  orderType: true,
  status: true,
  total: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  items: {
    orderBy: { id: 'asc' },
    select: { id: true, itemId: true, boxId: true, itemName: true, unitPrice: true, quantity: true, total: true, size: true }, // SIZE
  },
  giftOption: true,
  payment: true,
  delivery: true,
} satisfies Prisma.OrderSelect;

const orderWithUserSelect = {
  ...orderSelect,
    items: {
    orderBy: { id: 'asc' },
    select: {
      ...orderSelect.items.select,
      item: { select: { category: { select: { type: true } } } },
      box: {
        select: {
          boxItems: {
            orderBy: { itemId: 'asc' },
            select: { quantity: true, item: { select: { name: true, category: { select: { type: true } } } } },
          },
        },
      },
    },
  },
  user: { select: { id: true, fullName: true, email: true, phone: true } },
} satisfies Prisma.OrderSelect;

type DetailLine = {
  itemId: number | null; boxId: number | null; itemName: string;
  item: { category: { type: string } } | null;
  box: { boxItems: { quantity: number; item: { name: string; category: { type: string } } }[] } | null;
};

function withNames<T extends { items: DetailLine[] }>(order: T) {
  return {
    ...order,
    items: order.items.map(({ itemId: _itemId, boxId, itemName, item, box, ...line }) => ({
      ...line,
      type: boxId ? 'BOX' : 'ITEM',
      name: itemName,
      categoryName: item?.category.type ?? null,
      boxItems: box?.boxItems.map(({ item: { name, category }, quantity }) => ({
        name, quantity, categoryName: category.type,
      })) ?? null,
    })),
  };
}


const nextStatus = {
  [OrderStatus.PAID]: OrderStatus.PENDING,
  [OrderStatus.PREPARING]: OrderStatus.PAID,
  [OrderStatus.SHIPPED]: OrderStatus.PREPARING,
};

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsGateway,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

   list(identity: AuthIdentity, query: ListOrdersDto) {
    const where: Prisma.OrderWhereInput = { status: query.status };
    if (identity.role === Role.ADMIN) {
      where.userId = query.userId;
      if (query.search) {
        where.user = {
          OR: [
            { fullName: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
          ],
        };
      }
    } else {
      where.userId = identity.userId;
    }
    return this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        skip: query.skip,
        take: query.limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: orderWithUserSelect,
      }),
      this.prisma.order.count({ where }),
    ]).then(([data, total]) => ({ data: data.map(withNames), total, page: query.page, limit: query.limit }));
  }

  async get(identity: AuthIdentity, id: number) {
    const order = await this.prisma.order.findFirst({
      where: { id, ...(identity.role === Role.ADMIN ? {} : { userId: identity.userId }) },
      select: orderWithUserSelect,
    });
    if (!order) throw new NotFoundException('Order not found.');
    return withNames(order);
  }
  async create(userId: number, dto: CreateOrderDto) {
    this.checkCreateInput(dto);
    const key = dto.idempotencyKey?.toLowerCase();
    const fingerprint = key ? this.fingerprint(dto) : undefined;

    try {
      const result = await this.transact(async (tx) => {
        if (key && fingerprint) {
          const prior = await this.findRetry(tx, userId, key, fingerprint);
          if (prior) return { order: prior, created: false };
        }

        if (dto.paymentMethod !== PaymentMethod.WALLET) {
          const open = await tx.order.count({
            where: { userId, status: OrderStatus.PENDING, payment: { is: { status: PaymentStatus.PENDING } } },
          });
          if (open >= MAX_OPEN_UNPAID_ORDERS) {
            throw new ConflictException('Too many unpaid orders. Pay or cancel an existing order first.');
          }
        }

        const customer = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { email: true, fullName: true, phone: true },
        });
        const sources = await this.resolveSources(tx, userId, dto);
        
        const lines = await this.priceSources(tx, sources, true);
        const delivery = await this.resolveDelivery(tx, userId, customer, dto, lines);

        await this.assertInternationalAllowed(tx, delivery.method, lines);

        const total = sumMoney(lines.map((line) => line.total)).plus(delivery.shippingCost);
        if (total.gt(maxOrderTotal)) throw new BadRequestException('The order total exceeds the supported amount.');
        await this.changeInventory(tx, lines, 'reserve');

        const isWallet = dto.paymentMethod === PaymentMethod.WALLET;
        const order = await tx.order.create({
          data: {
            userId,
            addressId: dto.addressId ?? undefined,
            subscriptionId: dto.subscriptionId ?? undefined,
            specialOrderRequestId: dto.specialOrderRequestId ?? undefined,
            orderType: dto.orderType,
            status: isWallet ? OrderStatus.PAID : OrderStatus.PENDING,
            notes: dto.notes?.trim(),
            total,
            idempotencyKey: key,
            requestHash: fingerprint,
            items: { create: lines.map(({ components: _c, ...line }) => line) },
            giftOption: dto.giftOption ? {
              create: {
                ...dto.giftOption,
                recipientName: dto.giftOption.recipientName.trim(),
                deliverOn: dto.giftOption.deliverOn ? new Date(dto.giftOption.deliverOn) : undefined,
              },
            } : undefined,
            payment: {
              create: {
                method: dto.paymentMethod,
                amount: total,
                currency: 'USD',
                ...(isWallet ? { status: PaymentStatus.PAID, paidAt: new Date() } : {}),
              },
            },
            delivery: { create: delivery },
          },
          select: orderSelect,
        });
        if (dto.specialOrderRequestId) {
          await tx.specialOrderRequest.update({
            where: { id: dto.specialOrderRequestId }, data: { status: SpecialOrderStatus.IN_PROGRESS },
          });
        }

        if (isWallet) {
          await this.holdWallet(tx, userId, order.id, total);
        }

        return { order, created: true };
      });

      if (result.created) {
        await this.invalidateBoxCounters(result.order.items);
        this.notifications.notify(userId, 'order.created', { orderId: result.order.id, status: result.order.status });
        if (dto.paymentMethod !== PaymentMethod.CARD) void this.notifyMakers(result.order.id);
      }
      return result.order;
    } catch (error) {
      if (key && fingerprint && this.isPrismaError(error, 'P2002')) {
        const prior = await this.findRetry(this.prisma, userId, key, fingerprint);
        if (prior) return prior;
      }
      throw error;
    }
  }

  async changeStatus(id: number, dto: UpdateOrderStatusDto) {
    if (dto.status !== OrderStatus.SHIPPED && (dto.carrier || dto.trackingNumber)) {
      throw new BadRequestException('Carrier and tracking data can be set when shipping.');
    }
    const result = await this.transact(async (tx) => {
      const current = await tx.order.findUniqueOrThrow({ where: { id }, include: { delivery: true, payment: true } });
      if (current.status === dto.status) {
        if ((dto.carrier && dto.carrier.trim() !== current.delivery?.carrier)
          || (dto.trackingNumber && dto.trackingNumber.trim() !== current.delivery?.trackingNumber)) {
          throw new ConflictException('The order has already shipped with different shipment details.');
        }
        return { order: await tx.order.findUniqueOrThrow({ where: { id }, select: orderSelect }), changed: false };
      }
      if (current.status !== nextStatus[dto.status] || !current.delivery || !current.payment) {
        throw new ConflictException('The order cannot move to that status.');
      }
      if (current.payment.method === PaymentMethod.CARD && current.payment.status !== PaymentStatus.PAID) {
      throw new ConflictException('A card payment must be verified before the order can progress.');
      }
      await this.claimStatus(tx, id, current.status, dto.status);
      if (dto.status === OrderStatus.PREPARING) {
        await tx.delivery.update({ where: { orderId: id }, data: { status: DeliveryStatus.PACKED } });
      }
      if (dto.status === OrderStatus.SHIPPED) {
        await tx.delivery.update({ where: { orderId: id }, data: {
          status: DeliveryStatus.SHIPPED,
          carrier: dto.carrier?.trim(),
          trackingNumber: dto.trackingNumber?.trim(),
          shippedAt: new Date(),
        } });
      }
      return { order: await tx.order.findUniqueOrThrow({ where: { id }, select: orderSelect }), changed: true };
    });
    if (result.changed) this.notifyStatus(result.order);
    return result.order;
  }

  async recordCardPayment(id: number, providerRef: string) {
    const result = await this.transact(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({ where: { id }, include: { payment: true } });
      if (order.payment?.method !== PaymentMethod.CARD) {
        throw new ConflictException('The order does not use a card payment.');
      }
      if (order.payment.status === PaymentStatus.PAID && order.payment.providerRef === providerRef) {
        return { userId: order.userId, payment: order.payment, changed: false };
      }
      if (order.status === OrderStatus.CANCELLED || order.payment.status !== PaymentStatus.PENDING) {
        throw new ConflictException('The card payment cannot be verified for this order.');
      }
      const payment = await tx.payment.update({ where: { orderId: id }, data: {
        status: PaymentStatus.PAID, providerRef, paidAt: new Date(),
      } });
      return { userId: order.userId, payment, changed: true };
    });
    if (result.changed) {
      this.notifications.notify(result.userId, 'order.payment-verified', { orderId: id, status: result.payment.status });
      void this.notifyMakers(id);
    }
    return result.payment;
  }

  async deliver(id: number, dto: DeliverOrderDto) {
    const result = await this.transact(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({
        where: { id }, include: { delivery: true, payment: true, items: true },
      });
      if (order.status === OrderStatus.DELIVERED) {
        return { order: await tx.order.findUniqueOrThrow({ where: { id }, select: orderSelect }), changed: false };
      }
      if (order.status !== OrderStatus.SHIPPED || order.delivery?.status !== DeliveryStatus.SHIPPED || !order.payment) {
        throw new ConflictException('Only an in-transit order can be delivered.');
      }
      if (order.payment.method === PaymentMethod.CASH_ON_DELIVERY && !dto?.paymentReceived) {
        throw new ConflictException('Confirm collection of the cash payment before delivery.');
      }
      if (order.payment.method === PaymentMethod.CARD && order.payment.status !== PaymentStatus.PAID) {
        throw new ConflictException('The card payment must be verified before delivery.');
      }
      if (!order.payment.amount.equals(order.total) || [PaymentStatus.REFUNDED, PaymentStatus.FAILED]
        .some((status) => status === order.payment?.status)) {
        throw new ConflictException('The payment cannot be settled.');
      }

      await this.claimStatus(tx, id, OrderStatus.SHIPPED, OrderStatus.DELIVERED);
      const deliveredAt = new Date();
      if (order.payment.method === PaymentMethod.WALLET) {
        const wallet = await this.clearHold(tx, order.userId, order.total, false);
        await tx.walletTransaction.create({ data: {
          walletId: wallet.id, orderId: id, type: TransactionType.PAYMENT, amount: order.total,
        } });
      }
      await tx.payment.update({ where: { orderId: id }, data: {
        status: PaymentStatus.PAID, paidAt: order.payment.paidAt ?? deliveredAt,
      } });
      if (order.specialOrderRequestId) {
        await tx.specialOrderRequest.update({
          where: { id: order.specialOrderRequestId }, data: { status: SpecialOrderStatus.COMPLETED },
        });
      }
      const lines = await this.rebuildLines(tx, order.items);
      await this.settle(tx, order.id, order.total, order.delivery!.shippingCost, lines);
      await tx.delivery.update({ where: { orderId: id }, data: { status: DeliveryStatus.DELIVERED, deliveredAt } });
      return { order: await tx.order.findUniqueOrThrow({ where: { id }, select: orderSelect }), changed: true };
    });
    if (result.changed) this.notifyStatus(result.order);
    return result.order;
  }

  async createSubscriptionOrder(
    tx: Prisma.TransactionClient,
    sub: { id: number; userId: number; addressId: number | null },
    day: { id: number; heldAmount: Prisma.Decimal; items: { itemId: number; quantity: number; price: Prisma.Decimal }[] },
  ) {
    const customer = await tx.user.findUniqueOrThrow({
      where: { id: sub.userId }, select: { email: true, fullName: true, phone: true },
    });
    const lines = await this.priceSources(
      tx,
      day.items.map((i) => ({ itemId: i.itemId, quantity: i.quantity, unitPrice: i.price })),
      true,
      CART_DISCOUNT_FACTOR,
    );
    const total = sumMoney(lines.map((l) => l.total));
    if (!total.equals(day.heldAmount)) {
      throw new ConflictException('The held amount does not match the day total.');
    }
    if (!sub.addressId) throw new ConflictException('The subscription address is missing.');
    const resolved = await this.resolveDelivery(tx, sub.userId, customer, { addressId: sub.addressId }, lines);
    await this.assertInternationalAllowed(tx, resolved.method, lines);
    const delivery = { ...resolved, shippingCost: new Prisma.Decimal(0) }; 
    await this.changeInventory(tx, lines, 'reserve');
    return tx.order.create({
      data: {
        userId: sub.userId,
        addressId: sub.addressId ?? undefined,
        subscriptionId: sub.id,
        orderType: OrderType.SUBSCRIPTION,
        status: OrderStatus.PAID,
        total,
        idempotencyKey: `sub-${sub.id}-day-${day.id}`, 
        requestHash: 'subscription-day',
        items: { create: lines.map(({ components: _c, ...line }) => line) },
        payment: {
          create: {
            method: PaymentMethod.WALLET, amount: total, currency: 'USD',
            status: PaymentStatus.PAID, paidAt: new Date(),
          },
        },
        delivery: { create: delivery },
      },
      select: { id: true },
    });
  }


    async cancel(identity: AuthIdentity, id: number, system = false) {
    const result = await this.transact(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, ...(identity.role === Role.ADMIN ? {} : { userId: identity.userId }) },
        include: {
          items: true, payment: true, delivery: true,
          giftOption: { select: { deliverOn: true } },
          specialOrderRequest: { select: { eventDate: true } },
        },
       });
      if (!order) throw new NotFoundException('Order not found.');
      if (order.status === OrderStatus.CANCELLED) {
        return { order: await tx.order.findUniqueOrThrow({ where: { id }, select: orderSelect }), changed: false };
      }
            const isAdmin = identity.role === Role.ADMIN;
      const eventDate = order.specialOrderRequest?.eventDate ?? order.giftOption?.deliverOn ?? null;
      const beforeCutoff = isCancellableBefore(eventDate);
      if (!isAdmin && !system && eventDate && !beforeCutoff) {
        throw new ConflictException('Event and gift orders can only be cancelled up to 3 days before the date.');
      }
      const withinPaidWindow = order.orderType === OrderType.NORMAL && !eventDate
        && order.status === OrderStatus.PAID && order.payment?.status === PaymentStatus.PAID
        && isWithinPaidCancelWindow(order.createdAt);
      const canCancel = order.status === OrderStatus.PENDING
        || withinPaidWindow
        || ((isAdmin || (Boolean(eventDate) && beforeCutoff))
          && (order.status === OrderStatus.PAID || order.status === OrderStatus.PREPARING));
      if (!canCancel || !order.payment || !order.delivery) {
        throw new ConflictException('The order cannot be cancelled at its current status.');
      }
      await this.claimStatus(tx, id, order.status, OrderStatus.CANCELLED);
      if (order.specialOrderRequestId) {
        await tx.specialOrderRequest.update({
          where: { id: order.specialOrderRequestId }, data: { status: SpecialOrderStatus.CANCELLED },
        });
      }
      const lines = await this.rebuildLines(tx, order.items);
      await this.changeInventory(tx, lines, 'release');
      const isWallet = order.payment.method === PaymentMethod.WALLET;
      const wasPaid = order.payment.status === PaymentStatus.PAID;
      if (isWallet) {
        const wallet = await this.clearHold(tx, order.userId, order.total, true);
        await tx.walletTransaction.create({ data: {
          walletId: wallet.id, orderId: id, type: TransactionType.REFUND, amount: order.total,
        } });
      } else if (wasPaid) {
        const walletId = await this.creditWallet(tx, order.userId, order.total);
        await tx.walletTransaction.create({ data: {
          walletId, orderId: id, type: TransactionType.REFUND, amount: order.total, note: 'Refund to wallet',
        } });
      }
      await tx.payment.update({ where: { orderId: id }, data: {
        status: isWallet || wasPaid ? PaymentStatus.REFUNDED : PaymentStatus.FAILED,
      } });
      await tx.delivery.update({ where: { orderId: id }, data: { status: DeliveryStatus.PENDING } });
      return { order: await tx.order.findUniqueOrThrow({ where: { id }, select: orderSelect }), changed: true };
    });
    if (result.changed) {
      await this.invalidateBoxCounters(result.order.items);
      this.notifyStatus(result.order);
    }
    return result.order;
  }

    
  async expireUnpaidOrders(cardTtlMinutes = 30, codTtlHours = 48): Promise<number> {
    const cardCutoff = new Date(Date.now() - cardTtlMinutes * 60_000);
    const codCutoff = new Date(Date.now() - codTtlHours * 3_600_000);
    const stale = await this.prisma.order.findMany({
      where: {
        status: OrderStatus.PENDING,
        OR: [
          {
            createdAt: { lt: cardCutoff },
            payment: { is: { method: PaymentMethod.CARD, status: PaymentStatus.PENDING } },
          },
          {
            createdAt: { lt: codCutoff },
            payment: { is: { method: PaymentMethod.CASH_ON_DELIVERY, status: PaymentStatus.PENDING } },
          },
        ],
      },
      select: { id: true, userId: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
    for (const order of stale) {
      try {
        await this.cancel({ userId: order.userId, role: Role.CUSTOMER, sessionId: 0 }, order.id, true);
      } catch {
      }
    }
    return stale.length;
  }

  private checkCreateInput(dto: CreateOrderDto): void {
    const isCatalogOrder = dto.orderType === OrderType.NORMAL;
    if (isCatalogOrder !== Boolean(dto.items?.length)) {
      throw new BadRequestException('Only regular and gift orders use an explicit items list.');
    }
    if (dto.giftOption && dto.orderType !== OrderType.NORMAL) {
      throw new BadRequestException('Gift options are only supported for normal orders.');
    }
    if (dto.giftOption?.deliverOn) {
      const deliverOn = new Date(dto.giftOption.deliverOn);
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      if (!Number.isFinite(deliverOn.getTime())) {
        throw new BadRequestException('Gift delivery date must be a valid calendar date.');
      }
      if (deliverOn < today) throw new BadRequestException('Gift delivery date cannot be in the past.');
    }
    if ((dto.orderType === OrderType.SUBSCRIPTION) !== Boolean(dto.subscriptionId)) {
      throw new BadRequestException('Only subscription orders require a subscriptionId.');
    }
    if ((dto.orderType === OrderType.SPECIAL) !== Boolean(dto.specialOrderRequestId)) {
      throw new BadRequestException('Only special orders require a specialOrderRequestId.');
    }
    if (dto.addressId && (dto.delivery?.shipToCountry || dto.delivery?.shipToCity || dto.delivery?.shipToAddress)) {
      throw new BadRequestException('Choose a saved address or submit the delivery address directly.');
    }
    if (dto.delivery?.pickup
      && (dto.addressId || dto.delivery.shipToCountry || dto.delivery.shipToCity || dto.delivery.shipToAddress)) {
      throw new BadRequestException('Pickup orders cannot include a delivery address.');
    }

    const keys = new Set<string>();
    for (const line of dto.items ?? []) {
      if (Boolean(line.itemId) === Boolean(line.boxId)) {
        throw new BadRequestException('An order line must reference exactly one item or box.');
      }
      // SIZE: الحجم للمنتجات فقط، ونفس المنتج بحجمين مختلفين = سطرين منفصلين
      if (line.boxId && line.size) throw new BadRequestException('Size applies to items only, not boxes.');
      const key = line.itemId ? `item:${line.itemId}:${line.size ?? ItemSize.SMALL}` : `box:${line.boxId}`;
      if (keys.has(key)) throw new BadRequestException('Combine duplicate quantities into a single order line.');
      keys.add(key);
    }
  }

  private fingerprint(dto: CreateOrderDto): string {
    const items = (dto.items ?? []).map((line) => ({
      itemId: line.itemId ?? null, boxId: line.boxId ?? null, quantity: line.quantity,
      size: line.itemId ? (line.size ?? ItemSize.SMALL) : null, // SIZE
    })).sort((first, second) => JSON.stringify(first).localeCompare(JSON.stringify(second)));
    const gift = dto.giftOption;
    const delivery = dto.delivery;
    const payload = {
      orderType: dto.orderType,
      paymentMethod: dto.paymentMethod,
      addressId: dto.addressId ?? null,
      subscriptionId: dto.subscriptionId ?? null,
      specialOrderRequestId: dto.specialOrderRequestId ?? null,
      notes: dto.notes?.trim() ?? null,
      items,
      gift: gift ? {
        recipientName: gift.recipientName.trim(),
        recipientPhone: gift.recipientPhone ?? null,
        cardMessage: gift.cardMessage,
        packagingType: gift.packagingType,
        deliverOn: gift.deliverOn ? new Date(gift.deliverOn).toISOString() : null,
      } : null,
      delivery: delivery ? {
        shipToName: delivery.shipToName?.trim() ?? null,
        shipToPhone: delivery.shipToPhone ?? null,
        shipToCountry: delivery.shipToCountry?.toUpperCase() ?? null,
        shipToCity: delivery.shipToCity?.trim() ?? null,
        shipToAddress: delivery.shipToAddress?.trim() ?? null,
        pickup: delivery.pickup ?? false,
        isColdChain: delivery.isColdChain ?? false,
        includesWrittenRecipe: delivery.includesWrittenRecipe ?? false,
      } : null,
    };
    return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
  }

  private async findRetry(
    tx: Prisma.TransactionClient,
    userId: number,
    idempotencyKey: string,
    fingerprint: string,
  ) {
    const prior = await tx.order.findUnique({
      where: { userId_idempotencyKey: { userId, idempotencyKey } },
      select: { ...orderSelect, requestHash: true },
    });
    if (!prior) return null;
    if (prior.requestHash !== fingerprint) {
      throw new ConflictException('This idempotency key was already used with a different request.');
    }
    const { requestHash: _requestHash, ...order } = prior;
    return order;
  }

  private async resolveSources(tx: Prisma.TransactionClient, userId: number, dto: CreateOrderDto): Promise<LineSource[]> {
    if (dto.specialOrderRequestId) {
      const request = await tx.specialOrderRequest.findFirst({
        where: { id: dto.specialOrderRequestId, userId },
        include: { order: { select: { id: true } }, items: { orderBy: { id: 'asc' } } },
      });
      if (!request) throw new NotFoundException('Special order request not found.');
      if (request.status !== SpecialOrderStatus.ACCEPTED || request.order) {
        throw new ConflictException('The special order request must be accepted and unused.');
      }
      const today = new Date();
      today.setUTCHours(0, 0, 0, 0);
      if (request.eventDate < today) throw new ConflictException('The event date has already passed.');
      return request.items.map((item) => ({
        itemId: item.itemId ?? undefined,
        boxId: item.boxId ?? undefined,
        quantity: item.quantity,
        unitPrice: item.unitPrice,
      }));
    }
    if (dto.subscriptionId) {
      throw new ConflictException('Subscription days are paid from the wallet when the subscription is confirmed.');
    }
    return (dto.items ?? []).map((line) => ({
      itemId: line.itemId ?? undefined, boxId: line.boxId ?? undefined, quantity: line.quantity, size: line.size, // SIZE
    }));
  }

  private async priceSources(
    tx: Prisma.TransactionClient, sources: LineSource[], strict = true, discount?: Prisma.Decimal,
  ): Promise<PricedLine[]> {
    const itemIds = sources.flatMap((source) => source.itemId ? [source.itemId] : []);
    const boxIds = sources.flatMap((source) => source.boxId ? [source.boxId] : []);
    const items = await tx.item.findMany({ where: { id: { in: itemIds } } });
    const boxes = await tx.box.findMany({ where: { id: { in: boxIds } } });
    const boxItems = await tx.boxItem.findMany({
      where: { boxId: { in: boxIds } }, include: { item: true }, orderBy: { itemId: 'asc' },
    });
    const makerIds = [...new Set([...items, ...boxItems.map((row) => row.item)].map((item) => item.grandMotherId))];
    if (strict) {
      const activeMakers = await tx.user.findMany({
        where: { id: { in: makerIds }, role: Role.GRANDMA, isActive: true }, select: { id: true },
      });
      if (activeMakers.length !== makerIds.length) {
        throw new ConflictException('A requested product is not currently supplied by an active maker.');
      }
    }

    const unit = (price: Prisma.Decimal) => discount
      ? price.times(discount).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
      : price;

    return sources.map((source) => {
      const { quantity } = source;
      if (source.itemId) {
        const item = items.find((entry) => entry.id === source.itemId);
        if (!item) throw new NotFoundException('Item not found.');
        // SIZE: سعر الكتالوج × معامل الحجم. السعر المخزّن (unitPrice) مضروب مسبقًا فلا يُضرب مرة ثانية
        const size = source.size ?? ItemSize.SMALL;
        const base = source.unitPrice
          ?? item.price.times(SIZE_MULTIPLIER[size]).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
        return priceLine({ itemId: item.id, itemName: item.name, unitPrice: unit(base), quantity, size }, [{
          itemId: item.id, grandMotherId: item.grandMotherId, quantity,
          isColdChain: false, weight: item.price.times(quantity),
        }]);
      }

      const box = boxes.find((entry) => entry.id === source.boxId);
      if (!box) throw new NotFoundException('Box not found.');
      const components = boxItems.filter((row) => row.boxId === box.id);
      if ((strict && !box.isAvailable) || !components.length) throw new ConflictException('Box is not available for ordering.');
      return priceLine({ boxId: box.id, itemName: box.name, unitPrice: unit(source.unitPrice ?? box.totalPrice), quantity },
        components.map(({ item, quantity: packedQuantity }) => ({
          itemId: item.id, grandMotherId: item.grandMotherId,
          quantity: packedQuantity * quantity, isColdChain: false,
          weight: item.price.times(packedQuantity).times(quantity),
        })));
    });
  }

  private async assertInternationalAllowed(tx: Prisma.TransactionClient, method: DeliveryMethod, lines: PricedLine[]) {
    if (method !== DeliveryMethod.INTERNATIONAL) return;
    const components = lines.flatMap((line) => line.components);
    const itemIds = [...new Set(components.map((c) => c.itemId))];
    const blocked = await tx.item.count({ where: { id: { in: itemIds }, isShippable: false } });
    if (blocked) throw new ConflictException('One or more items cannot be shipped internationally. See GET /api/items/shippable.');
    if (new Set(components.map((c) => c.grandMotherId)).size > 1) {
      throw new ConflictException('International orders must contain products from a single grandma.');
    }
  }

  private async resolveDelivery(
    tx: Prisma.TransactionClient,
    userId: number,
    customer: { fullName: string; phone: string | null },
    dto: Pick<CreateOrderDto, 'addressId' | 'delivery' | 'giftOption'>,
    lines: PricedLine[],
  ) {
    const address = dto.addressId ? await tx.address.findFirst({ where: { id: dto.addressId, userId } }) : null;
    if (dto.addressId && !address) throw new NotFoundException('Address not found.');
    const destination = dto.delivery;
    const shipToName = destination?.shipToName?.trim() ?? dto.giftOption?.recipientName.trim() ?? customer.fullName;
    const shipToPhone = destination?.shipToPhone ?? dto.giftOption?.recipientPhone ?? customer.phone;
    if (destination?.pickup) {
      if (!shipToPhone) throw new BadRequestException('Pickup requires a contact phone.');
      return {
        method: DeliveryMethod.PICKUP,
        shippingCost: new Prisma.Decimal(0),
        isColdChain: destination.isColdChain ?? false,
        includesWrittenRecipe: false,
        shipToName,
        shipToPhone,
      };
    }
    const shipToCountry = (address?.country ?? destination?.shipToCountry)?.trim().toUpperCase();
    if (shipToCountry && !/^[A-Z]{2}$/.test(shipToCountry)) {
      throw new BadRequestException('The saved address country must be a 2-letter ISO code. Update the address first.');
    }
    const shipToCity = address?.city ?? destination?.shipToCity?.trim();
    const shipToAddress = address?.addressLine ?? destination?.shipToAddress?.trim();
    if (!shipToPhone || !shipToCountry || !shipToCity || !shipToAddress) {
      throw new BadRequestException('Delivery requires a recipient phone, country, city and street address.');
    }

    const international = shipToCountry !== this.config.get<string>('LOCAL_COUNTRY_CODE', 'SY');
    const shippingKey = international ? 'INTERNATIONAL_SHIPPING_COST' : 'LOCAL_SHIPPING_COST';
    return {
      method: international ? DeliveryMethod.INTERNATIONAL : DeliveryMethod.LOCAL,
      shippingCost: new Prisma.Decimal(this.config.get<string>(shippingKey, '0')),
      isColdChain: Boolean(destination?.isColdChain) || lines.some((line) => line.components.some((c) => c.isColdChain)),
      includesWrittenRecipe: Boolean(destination?.includesWrittenRecipe) || international,
      shipToName,
      shipToPhone,
      shipToCountry,
      shipToCity,
      shipToAddress,
    };
  }

  private async changeInventory(tx: Prisma.TransactionClient, lines: InventoryLine[], direction: 'reserve' | 'release') {
    const boxCounts = new Map<number, number>();
    const itemCounts = new Map<number, number>();
    for (const line of lines) {
      if (line.boxId) countInventory(boxCounts, line.boxId, line.quantity);
      for (const component of line.components) countInventory(itemCounts, component.itemId, component.quantity);
    }

    for (const [id, quantity] of [...boxCounts].sort(([first], [second]) => first - second)) {
      const reserve = direction === 'reserve';
      const result = await tx.box.updateMany({
        where: reserve ? { id, isAvailable: true, counter: { lte: MAX_DATABASE_INT - quantity } }
          : { id, counter: { gte: quantity } },
        data: { counter: { increment: reserve ? quantity : -quantity } },
      });
      if (!result.count) throw new ConflictException('The requested box quantity is unavailable.');
    }
    for (const [id, quantity] of [...itemCounts].sort(([first], [second]) => first - second)) {
      const reserve = direction === 'reserve';
      const result = await tx.item.updateMany({
        where: reserve ? { id, stockQuantity: { gte: quantity } } : { id, stockQuantity: { lte: MAX_DATABASE_INT - quantity } },
        data: { stockQuantity: { increment: reserve ? -quantity : quantity } },
      });
      if (!result.count && (reserve || await tx.item.findUnique({ where: { id }, select: { id: true } }))) {
        throw new ConflictException(reserve ? 'Insufficient stock for one or more items.' : 'The stock return exceeds the limit.');
      }
    }
  }

  private async holdWallet(tx: Prisma.TransactionClient, userId: number, orderId: number, amount: Prisma.Decimal) {
    const result = await tx.wallet.updateMany({
      where: { userId, balance: { gte: amount }, heldBalance: { lte: new Prisma.Decimal(maxWalletMoney).minus(amount) } },
      data: { balance: { decrement: amount }, heldBalance: { increment: amount } },
    });
    if (!result.count) throw new ConflictException('Insufficient or unavailable wallet funds.');
    const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId }, select: { id: true } });
    await tx.walletTransaction.create({ data: {
      walletId: wallet.id, orderId, type: TransactionType.HOLD, amount,
    } });
  }

  private async clearHold(tx: Prisma.TransactionClient, userId: number, total: Prisma.Decimal, refund: boolean) {
    const result = await tx.wallet.updateMany({
      where: { userId, heldBalance: { gte: total },
        balance: refund ? { lte: new Prisma.Decimal(maxWalletMoney).minus(total) } : undefined },
      data: { heldBalance: { decrement: total }, balance: refund ? { increment: total } : undefined },
    });
    if (!result.count) throw new ConflictException('The wallet hold cannot be settled.');
    return tx.wallet.findUniqueOrThrow({ where: { userId }, select: { id: true } });
  }

  private async settle(
    tx: Prisma.TransactionClient, orderId: number, total: Prisma.Decimal, shipping: Prisma.Decimal, lines: PricedLine[],
  ) {
    const payouts = new Map<number, Prisma.Decimal>();
    for (const line of lines) {
      for (const component of line.components) {
        payouts.set(
          component.grandMotherId,
          (payouts.get(component.grandMotherId) ?? new Prisma.Decimal(0)).plus(component.payout),
        );
      }
    }
    const commission = sumMoney(lines.map((line) => line.platformFee));
    const platformAmount = commission.plus(shipping);
    if (!sumMoney([...payouts.values()]).plus(platformAmount).equals(total)) {
      throw new ConflictException('The payout snapshot does not reconcile with the order total.');
    }

    for (const [grandMotherId, payout] of [...payouts].sort(([first], [second]) => first - second)) {
      if (payout.isZero()) continue;
      const walletId = await this.creditWallet(tx, grandMotherId, payout);
      await tx.walletTransaction.create({ data: {
        walletId, orderId, type: TransactionType.RELEASE, amount: payout,
      } });
    }

    if (platformAmount.isZero()) return;
    const adminEmail = this.config.get<string>('ADMIN_EMAIL');
    const admin = adminEmail ? await tx.user.findFirst({
      where: { email: adminEmail, role: Role.ADMIN, isActive: true }, select: { id: true },
    }) : null;
    if (!admin) throw new ServiceUnavailableException('The platform settlement wallet is unavailable.');
    const walletId = await this.creditWallet(tx, admin.id, platformAmount);
    if (commission.gt(0)) {
      await tx.walletTransaction.create({ data: {
        walletId, orderId, type: TransactionType.DEPOSIT, amount: commission,
      } });
    }
    if (shipping.gt(0)) {
      await tx.walletTransaction.create({ data: {
        walletId, orderId, type: TransactionType.DEPOSIT, amount: shipping, note: 'Delivery charge allocation',
      } });
    }
  }

  private async creditWallet(tx: Prisma.TransactionClient, userId: number, amount: Prisma.Decimal) {
    await tx.wallet.upsert({ where: { userId }, create: { userId }, update: {} });
    const result = await tx.wallet.updateMany({
      where: { userId, balance: { lte: new Prisma.Decimal(maxWalletMoney).minus(amount) } },
      data: { balance: { increment: amount } },
    });
    if (!result.count) throw new ServiceUnavailableException('A settlement wallet is unavailable.');
    const wallet = await tx.wallet.findUniqueOrThrow({ where: { userId }, select: { id: true } });
    return wallet.id;
  }

  private async claimStatus(tx: Prisma.TransactionClient, id: number, current: OrderStatus, next: OrderStatus) {
    const changed = await tx.order.updateMany({ where: { id, status: current }, data: { status: next } });
    if (!changed.count) throw new ConflictException('The order status changed. Refresh and retry.');
  }

    async notifyMakers(orderId: number): Promise<void> {
    try {
      const rows = await this.prisma.orderItem.findMany({
        where: { orderId },
        select: {
          item: { select: { grandMotherId: true } },
          box: { select: { boxItems: { select: { item: { select: { grandMotherId: true } } } } } },
        },
      });
      const makerIds = new Set<number>();
      for (const row of rows) {
        if (row.item) makerIds.add(row.item.grandMotherId);
        row.box?.boxItems.forEach((entry) => makerIds.add(entry.item.grandMotherId));
      }
      for (const makerId of makerIds) {
        this.notifications.notify(makerId, 'order.incoming', { orderId, message: `وصلك طلب جديد رقم #${orderId}` });
      }
    } catch {
    }
  }

  private notifyStatus(order: { id: number; userId: number; status: OrderStatus; delivery: { status: DeliveryStatus } | null }) {
    this.notifications.notify(order.userId, 'order.status-changed', {
      orderId: order.id, status: order.status, deliveryStatus: order.delivery?.status,
    });
  }

  private async invalidateBoxCounters(items: { boxId: number | null }[]): Promise<void> {
    if (items.some((item) => item.boxId !== null)) await invalidateCatalog(this.cache, [boxesKey]);
  }

  private async transact<T>(operation: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.prisma.$transaction(operation, {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 10_000,
          timeout: 30_000,
        });
      } catch (error) {
        if (!this.isPrismaError(error, 'P2034')) throw error;
        if (attempt >= 2) throw new ConflictException('Concurrent order changes could not be reconciled. Retry the request.');
        await new Promise((resolve) => setTimeout(resolve, 12 * (attempt + 1)));
      }
    }
  }

  private isPrismaError(error: unknown, code: string): error is Prisma.PrismaClientKnownRequestError {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
  }

  private rebuildLines(
    tx: Prisma.TransactionClient,
    items: { itemId: number | null; boxId: number | null; quantity: number; unitPrice: Prisma.Decimal }[],
  ) {
    return this.priceSources(tx, items.map((i) => ({
      itemId: i.itemId ?? undefined, boxId: i.boxId ?? undefined, quantity: i.quantity, unitPrice: i.unitPrice,
    })), false);
  }

  async incomingOne(grandmaId: number, id: number) {
    const { data } = await this.incoming(grandmaId, { skip: 0, limit: 1, page: 1 } as ListOrdersDto, id);
    if (!data.length) throw new NotFoundException('Order not found.');
    return data[0];
  }

  async incoming(grandmaId: number, query: ListOrdersDto, orderId?: number) {
    const mine: Prisma.OrderItemWhereInput = {
      OR: [
        { item: { grandMotherId: grandmaId } },
        { box: { boxItems: { some: { item: { grandMotherId: grandmaId } } } } },
      ],
    };
    const where: Prisma.OrderWhereInput = {
      id: orderId,
      OR: [
        { items: { some: mine } },
        { walletTransactions: { some: { type: TransactionType.RELEASE, wallet: { userId: grandmaId } } } },
      ],
      status: query.status ?? { not: OrderStatus.CANCELLED },
      // لا تظهر للجدّة طلبات البطاقة غير المدفوعة
      payment: { is: { OR: [{ status: PaymentStatus.PAID }, { method: PaymentMethod.CASH_ON_DELIVERY }] } },
    };
    const [orders, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where, skip: query.skip, take: query.limit, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: {
          id: true, status: true, orderType: true, notes: true, createdAt: true,
          giftOption: { select: { recipientName: true, cardMessage: true, packagingType: true, deliverOn: true } },
          delivery: { select: { method: true, isColdChain: true, includesWrittenRecipe: true } },
          items: {
            orderBy: { id: 'asc' },
            select: {
              id: true, itemId: true, boxId: true, itemName: true, unitPrice: true, quantity: true, total: true,
              item: { select: { grandMotherId: true } },
              box: { select: { boxItems: { select: { quantity: true, item: { select: { id: true, name: true, grandMotherId: true } } } } } },
            },
          },
        },
      }),
      this.prisma.order.count({ where }),
    ]);
    const data = await Promise.all(orders.map(async (order) => {
      const lines = await this.rebuildLines(this.prisma, order.items);
      const own = lines.flatMap((l) => l.components.filter((c) => c.grandMotherId === grandmaId));
      const earnings = order.status === OrderStatus.DELIVERED
        ? sumMoney((await this.prisma.walletTransaction.findMany({
          where: { orderId: order.id, type: TransactionType.RELEASE, wallet: { userId: grandmaId } },
          select: { amount: true },
        })).map((row) => row.amount))
        : sumMoney(own.map((c) => new Prisma.Decimal(c.payout)));
      const items = order.items.flatMap((line) => {
        const base = {
          id: line.id, name: line.itemName, quantity: line.quantity,
          price: line.unitPrice, unitPrice: line.unitPrice, total: line.total,
        };
        if (line.item) return line.item.grandMotherId === grandmaId ? [{ ...base, type: 'ITEM' }] : [];
        const components = (line.box?.boxItems ?? [])
          .filter((b) => b.item.grandMotherId === grandmaId)
          .map((b) => ({ itemId: b.item.id, name: b.item.name, quantity: b.quantity * line.quantity }));
        return components.length ? [{ ...base, type: 'BOX', components }] : [];
      });
      return {
        id: order.id, status: order.status, orderType: order.orderType, notes: order.notes, createdAt: order.createdAt,
        giftOption: order.giftOption, delivery: order.delivery,
        settled: order.status === OrderStatus.DELIVERED,
        earnings: earnings.toFixed(2),
        items,
      };
    }));
    return { data, total, page: query.page, limit: query.limit };
  }
}