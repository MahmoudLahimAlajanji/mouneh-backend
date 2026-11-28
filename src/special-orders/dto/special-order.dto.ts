import { SpecialOrderStatus } from '../../generated/prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, IsArray, IsIn, IsInt, IsISO8601, IsOptional, IsString, Matches, Max, Min, ValidateNested,
} from 'class-validator';
import { DecimalString, moneyPattern } from '../../common/catalog/fields';

export class SpecialOrderLineDto {
  @IsOptional() @IsInt() @Min(1) @Max(2147483647)
  itemId?: number;

  @IsOptional() @IsInt() @Min(1) @Max(2147483647)
  boxId?: number;

  @IsInt() @Min(1) @Max(100000)
  quantity!: number;
}

export class CreateSpecialOrderDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => SpecialOrderLineDto)
  items!: SpecialOrderLineDto[];

  @IsISO8601({ strict: true })
  eventDate!: string;
}

const adminDecisions = [SpecialOrderStatus.QUOTED, SpecialOrderStatus.REJECTED];
const customerReplies = [SpecialOrderStatus.ACCEPTED, SpecialOrderStatus.CANCELLED];

export class QuoteLineDto {
  @IsInt() @Min(1) @Max(2147483647)
  id!: number;

  @DecimalString() @IsString() @Matches(moneyPattern)
  unitPrice!: string;
}

export class SpecialOrderDecisionDto {
  @IsIn(adminDecisions)
  status!: typeof SpecialOrderStatus.QUOTED | typeof SpecialOrderStatus.REJECTED;

  @IsOptional() @IsArray() @ArrayMinSize(1) @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => QuoteLineDto)
  lines?: QuoteLineDto[];
}

export class SpecialOrderReplyDto {
  @IsIn(customerReplies)
  status!: typeof SpecialOrderStatus.ACCEPTED | typeof SpecialOrderStatus.CANCELLED;
}