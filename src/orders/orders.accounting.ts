import { BadRequestException } from '@nestjs/common';
import { ItemSize, Prisma } from '../generated/prisma/client';

export const SIZE_MULTIPLIER: Record<ItemSize, Prisma.Decimal> = {
  SMALL: new Prisma.Decimal('1'),
  LARGE: new Prisma.Decimal('1.2'),
  XLARGE: new Prisma.Decimal('1.4'),
};

export const MAX_DATABASE_INT = 2_147_483_647;
export const PLATFORM_FEE_RATE = '0.20'; 
export const SPECIAL_ORDER_DISCOUNT = new Prisma.Decimal('1');

export const EVENT_CANCEL_WINDOW_MS = 3 * 24 * 60 * 60 * 1000;
export const isCancellableBefore = (date: Date | null | undefined, now = new Date()): boolean =>
  !date || date.getTime() - now.getTime() >= EVENT_CANCEL_WINDOW_MS;


export const PAID_CANCEL_WINDOW_MS = 24 * 60 * 60 * 1000;
export const isWithinPaidCancelWindow = (createdAt: Date, now = new Date()): boolean =>
  now.getTime() - createdAt.getTime() < PAID_CANCEL_WINDOW_MS;


type CatalogComponent = {
  itemId: number;
  grandMotherId: number;
  quantity: number;
  isColdChain: boolean;
  weight: Prisma.Decimal;
};

export type OrderComponent = Omit<CatalogComponent, 'weight'> & { payout: string };

export type PricedLine = {
  itemId?: number;
  boxId?: number;
  size?: ItemSize;
  itemName: string;
  unitPrice: Prisma.Decimal;
  quantity: number;
  total: Prisma.Decimal;
  platformFee: Prisma.Decimal;
  components: OrderComponent[];
};

export function priceLine(
  line: Omit<PricedLine, 'total' | 'platformFee' | 'components'>,
  catalogComponents: CatalogComponent[],
): PricedLine {
  const total = line.unitPrice.times(line.quantity);
  const platformFee = total.times(PLATFORM_FEE_RATE).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  const makerAmount = total.minus(platformFee);
  const totalWeight = sumMoney(catalogComponents.map((component) => component.weight));
  const totalQuantity = catalogComponents.reduce((sum, component) => sum + component.quantity, 0);
  let cumulativeWeight = new Prisma.Decimal(0);
  let allocated = new Prisma.Decimal(0);

  const components = catalogComponents.map(({ weight, ...component }) => {
    cumulativeWeight = cumulativeWeight.plus(totalWeight.isZero() ? component.quantity : weight);
    const cumulativePayout = makerAmount.times(cumulativeWeight)
      .dividedBy(totalWeight.isZero() ? totalQuantity : totalWeight)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    const payout = cumulativePayout.minus(allocated).toFixed(2);
    allocated = cumulativePayout;
    return { ...component, payout };
  });

  return { ...line, total, platformFee, components };
}

export function sumMoney(amounts: Prisma.Decimal[]): Prisma.Decimal {
  return amounts.reduce((sum, amount) => sum.plus(amount), new Prisma.Decimal(0));
}

export function countInventory(counts: Map<number, number>, id: number, quantity: number): void {
  const next = quantity + (counts.get(id) ?? 0);
  if (!Number.isSafeInteger(next) || next < 1 || next > MAX_DATABASE_INT) {
    throw new BadRequestException('The requested quantity is outside the supported range.');
  }
  counts.set(id, next);
}
