import { PlanType } from '../../generated/prisma/client';
import { Type } from 'class-transformer';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsInt, IsISO8601, IsOptional, Max, Min, ValidateNested } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SubscriptionLineDto {
  @IsOptional() @IsInt() @Min(1) @Max(2147483647)
  @ApiPropertyOptional({ example: 5, description: 'Send either itemId or boxId.' })
  itemId?: number;

  @IsOptional() @IsInt() @Min(1) @Max(2147483647)
  @ApiPropertyOptional({ example: 2, description: 'Send either itemId or boxId.' })
  boxId?: number;

  @IsInt() @Min(1) @Max(10000)
  @ApiProperty({ example: 1, minimum: 1, maximum: 10000 })
  quantity!: number;
}

export class CreateSubscriptionDto {
  @IsEnum(PlanType)
  @ApiProperty({ enum: PlanType, example: PlanType.MONTHLY })
  planType!: PlanType;

  @IsOptional() @IsInt() @Min(1) @Max(2147483647)
  @ApiPropertyOptional({ example: 1 })
  addressId?: number;

  @IsOptional() @IsISO8601({ strict: true })
  @ApiPropertyOptional({ example: '2026-12-01', description: 'ISO 8601 date.' })
  startDate?: string;

  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(100) @ValidateNested({ each: true }) @Type(() => SubscriptionLineDto)
  @ApiProperty({ type: () => [SubscriptionLineDto], minItems: 1, maxItems: 100 })
  items!: SubscriptionLineDto[];
}
