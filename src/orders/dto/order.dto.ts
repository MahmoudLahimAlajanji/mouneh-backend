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
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class OrderLineDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INT)
  @ApiPropertyOptional({ example: 5, description: 'Send either itemId or boxId.' })
  itemId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INT)
  @ApiPropertyOptional({ example: 2, description: 'Send either itemId or boxId.' })
  boxId?: number;

  @IsInt()
  @Min(1)
  @Max(10000)
  @ApiProperty({ example: 2, minimum: 1, maximum: 10000 })
  quantity!: number;
}

export class GiftOptionDto {
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  @ApiProperty({ example: 'Lina Haddad', maxLength: 120 })
  recipientName!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[+0-9][0-9 ()-]{6,23}$/)
  @ApiPropertyOptional({ example: '+963944765432' })
  recipientPhone?: string;

  @IsString()
  @MaxLength(600)
  @ApiProperty({ example: 'Happy birthday!', maxLength: 600 })
  cardMessage!: string;

  @IsEnum(PackagingType)
  @ApiProperty({ enum: PackagingType, example: PackagingType.GIFT_BOX })
  packagingType!: PackagingType;

  @IsOptional()
  @IsDateString({ strict: true })
  @ApiPropertyOptional({ example: '2026-12-24', description: 'ISO date.' })
  deliverOn?: string;
}

export class ShippingDestinationDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  @ApiPropertyOptional({ example: 'Fatima Al-Hassan', maxLength: 120 })
  shipToName?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[+0-9][0-9 ()-]{6,23}$/)
  @ApiPropertyOptional({ example: '+963944123456' })
  shipToPhone?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsISO31661Alpha2()
  @ApiPropertyOptional({ example: 'SY', description: 'ISO 3166-1 alpha-2 country code.' })
  shipToCountry?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  @ApiPropertyOptional({ example: 'Damascus', maxLength: 120 })
  shipToCity?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  @ApiPropertyOptional({ example: 'Mazzeh, Street 12, Building 5', maxLength: 500 })
  shipToAddress?: string;

  @IsOptional()
   @IsBoolean()
@ApiPropertyOptional({ example: false })
pickup?: boolean;

@IsOptional()
 @IsBoolean()
@ApiPropertyOptional({ example: false })
isColdChain?: boolean;

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ example: true })
  includesWrittenRecipe?: boolean;
}

export class CreateOrderDto {
  @IsEnum(OrderType)
  @ApiProperty({ enum: OrderType, example: OrderType.NORMAL, description: 'SUBSCRIPTION orders are created automatically and are rejected here.' })
  orderType!: OrderType;

  @IsEnum(PaymentMethod)
  @ApiProperty({ enum: PaymentMethod, example: PaymentMethod.WALLET })
  paymentMethod!: PaymentMethod;

  @IsOptional()
  @IsUUID('4')
  @ApiPropertyOptional({ example: '3b241101-e2bb-4255-8caf-4136c566a962', description: 'UUID v4 to make retries safe.' })
  idempotencyKey?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INT)
  @ApiPropertyOptional({ example: 1 })
  addressId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INT)
  @ApiPropertyOptional({ example: 1 })
  subscriptionId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_DATABASE_INT)
  @ApiPropertyOptional({ example: 1 })
  specialOrderRequestId?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  @ApiPropertyOptional({ example: 'Please call before delivery.', maxLength: 1000 })
  notes?: string;

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  @ApiPropertyOptional({ type: () => [OrderLineDto], minItems: 1, maxItems: 50 })
  items?: OrderLineDto[];

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => GiftOptionDto)
  @ApiPropertyOptional({ type: () => GiftOptionDto })
  giftOption?: GiftOptionDto;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => ShippingDestinationDto)
  @ApiPropertyOptional({ type: () => ShippingDestinationDto })
  delivery?: ShippingDestinationDto;
}

export class ListOrdersDto extends PaginationDto {
  @IsOptional()
  @IsEnum(OrderStatus)
  @ApiPropertyOptional({ enum: OrderStatus, example: OrderStatus.PENDING })
  status?: OrderStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ example: 5, description: 'ADMIN only: filter by customer id.' })
  userId?: number;
}

const intermediateStatuses = [OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.SHIPPED] as const;

export class UpdateOrderStatusDto {
  @IsIn(intermediateStatuses)
  @ApiProperty({ enum: [...intermediateStatuses], example: OrderStatus.PREPARING })
  status!: (typeof intermediateStatuses)[number];

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  @ApiPropertyOptional({ example: 'DHL', maxLength: 120 })
  carrier?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  @ApiPropertyOptional({ example: 'TRK123456789', maxLength: 120 })
  trackingNumber?: string;
}

export class DeliverOrderDto {
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ example: true, description: 'Mark cash-on-delivery payment as received.' })
  paymentReceived?: boolean;
}

export class RecordCardPaymentDto {
  @IsString()
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/)
  @MaxLength(180)
  @ApiProperty({ example: 'ch_3Nk2sT2eZvKYlo2C', maxLength: 180 })
  providerRef!: string;
}
