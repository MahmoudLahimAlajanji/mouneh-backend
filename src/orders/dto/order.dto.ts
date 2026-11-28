import { OrderStatus, OrderType, PackagingType, PaymentMethod } from '../../generated/prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsIn,
  IsISO31661Alpha2,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { MAX_DATABASE_INT } from '../orders.accounting';

export class OrderLineDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INT)
  itemId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INT)
  boxId?: number;

  @IsInt()
  @Min(1)
  @Max(10000)
  quantity!: number;
}

export class GiftOptionDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  recipientName!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[+0-9][0-9 ()-]{6,23}$/)
  recipientPhone?: string;

  @IsString()
  @MaxLength(600)
  cardMessage!: string;

  @IsEnum(PackagingType)
  packagingType!: PackagingType;

  @IsOptional()
  @IsDateString({ strict: true })
  deliverOn?: string;
}

export class ShippingDestinationDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  shipToName?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[+0-9][0-9 ()-]{6,23}$/)
  shipToPhone?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsISO31661Alpha2()
  shipToCountry?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  shipToCity?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  shipToAddress?: string;

  @IsOptional()
   @IsBoolean()
pickup?: boolean;

@IsOptional()
 @IsBoolean()
isColdChain?: boolean;

  @IsOptional()
  @IsBoolean()
  includesWrittenRecipe?: boolean;
}

export class CreateOrderDto {
  @IsEnum(OrderType)
  orderType!: OrderType;

  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @IsOptional()
  @IsUUID('4')
  idempotencyKey?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INT)
  addressId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INT)
  subscriptionId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INT)
  specialOrderRequestId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  items?: OrderLineDto[];

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => GiftOptionDto)
  giftOption?: GiftOptionDto;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ShippingDestinationDto)
  delivery?: ShippingDestinationDto;
}

export class ListOrdersDto extends PaginationDto {
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}

const intermediateStatuses = [OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.SHIPPED] as const;

export class UpdateOrderStatusDto {
  @IsIn(intermediateStatuses)
  status!: (typeof intermediateStatuses)[number];

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  carrier?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  trackingNumber?: string;
}

export class DeliverOrderDto {
  @IsOptional()
  @IsBoolean()
  paymentReceived?: boolean;
}

export class RecordCardPaymentDto {
  @IsString()
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
  @MaxLength(180)
  providerRef!: string;
}
