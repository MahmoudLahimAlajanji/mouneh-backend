import { SpecialOrderStatus } from '../../generated/prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsISO8601, IsOptional, IsString, Matches, Max, Min, ValidateNested,
} from 'class-validator';
import { DecimalString, moneyPattern } from '../../common/catalog/fields';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class SpecialOrderLineDto {
  @IsOptional() @IsInt() @Min(1) @Max(2147483647)
  @ApiPropertyOptional({ example: 5, description: 'Send either itemId or boxId.' })
  itemId?: number;

  @IsOptional() @IsInt() @Min(1) @Max(2147483647)
  @ApiPropertyOptional({ example: 2, description: 'Send either itemId or boxId.' })
  boxId?: number;

  @IsInt() @Min(1) @Max(100000)
  @ApiProperty({ example: 20, minimum: 1, maximum: 100000 })
  quantity!: number;
}

export class CreateSpecialOrderDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => SpecialOrderLineDto)
  @ApiProperty({ type: () => [SpecialOrderLineDto], minItems: 1, maxItems: 50 })
  items!: SpecialOrderLineDto[];

  @IsISO8601({ strict: true })
  @ApiProperty({ example: '2026-12-31T18:00:00.000Z', description: 'ISO 8601 date of the event.' })
  eventDate!: string;
}

const adminDecisions = [SpecialOrderStatus.QUOTED, SpecialOrderStatus.REJECTED];
const customerReplies = [SpecialOrderStatus.ACCEPTED, SpecialOrderStatus.CANCELLED];

export class QuoteLineDto {
  @IsInt() @Min(1) @Max(2147483647)
  @ApiProperty({ example: 1, description: 'Special order line id.' })
  id!: number;

  @DecimalString() @IsString() @Matches(moneyPattern)
  @ApiProperty({ type: String, example: '8.50', description: 'Decimal string with up to 2 decimals.' })
  unitPrice!: string;
}

export class SpecialOrderDecisionDto {
  @IsIn(adminDecisions)
  @ApiProperty({ enum: adminDecisions, example: SpecialOrderStatus.QUOTED })
  status!: typeof SpecialOrderStatus.QUOTED | typeof SpecialOrderStatus.REJECTED;

  @IsOptional() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => QuoteLineDto)
  @ApiPropertyOptional({ type: () => [QuoteLineDto], description: 'Unit prices per line (used when status is QUOTED).' })
  lines?: QuoteLineDto[];
}

export class SpecialOrderReplyDto {
  @IsIn(customerReplies)
  @ApiProperty({ enum: customerReplies, example: SpecialOrderStatus.ACCEPTED })
  status!: typeof SpecialOrderStatus.ACCEPTED | typeof SpecialOrderStatus.CANCELLED;
}