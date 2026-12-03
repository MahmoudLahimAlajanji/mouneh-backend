import { PlanType } from '../../generated/prisma/client';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsInt, IsISO8601, IsOptional, Max, Min, ValidateNested } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SubscriptionLineDto {
  @IsInt() @Min(1) @Max(2147483647)
  @ApiProperty({ example: 5, description: 'Meal item id (category Meals).' })
  itemId!: number;

  @IsInt() @Min(1) @Max(10000)
  @ApiProperty({ example: 1, minimum: 1, maximum: 10000 })
  quantity!: number;
}

export class SubscriptionDayDto {
  @IsISO8601({ strict: true })
  @ApiProperty({ example: '2026-12-10', description: 'ISO 8601 date of the delivery day.' })
  date!: string;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => SubscriptionLineDto)
  @ApiProperty({ type: () => [SubscriptionLineDto], minItems: 1, maxItems: 20 })
  items!: SubscriptionLineDto[];
}

export class CreateSubscriptionDto {
  @IsEnum(PlanType)
  @ApiProperty({ enum: PlanType, example: PlanType.WEEKLY })
  planType!: PlanType;

  @IsOptional() @IsInt() @Min(1) @Max(2147483647)
  @ApiPropertyOptional({ example: 1 })
  addressId?: number;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(31) @ValidateNested({ each: true }) @Type(() => SubscriptionDayDto)
  @ApiProperty({ type: () => [SubscriptionDayDto], minItems: 1, maxItems: 31 })
  days!: SubscriptionDayDto[];
}

export class UpdateSubscriptionDayDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(20) @ValidateNested({ each: true }) @Type(() => SubscriptionLineDto)
  @ApiProperty({ type: () => [SubscriptionLineDto], minItems: 1, maxItems: 20 })
  items!: SubscriptionLineDto[];
}