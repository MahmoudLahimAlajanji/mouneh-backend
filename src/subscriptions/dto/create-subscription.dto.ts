import { PlanType } from '../../generated/prisma/client';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsInt, IsISO8601, IsOptional, Max, Min, ValidateNested } from 'class-validator';

export class SubscriptionLineDto {
  @IsOptional() @IsInt() @Min(1) @Max(2147483647)
  itemId?: number;

  @IsOptional() @IsInt() @Min(1) @Max(2147483647)
  boxId?: number;

  @IsInt() @Min(1) @Max(10000)
  quantity!: number;
}

export class CreateSubscriptionDto {
  @IsEnum(PlanType)
  planType!: PlanType;

  @IsOptional() @IsInt() @Min(1) @Max(2147483647)
  addressId?: number;

  @IsOptional() @IsISO8601({ strict: true })
  startDate?: string;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => SubscriptionLineDto)
  items!: SubscriptionLineDto[];
}
