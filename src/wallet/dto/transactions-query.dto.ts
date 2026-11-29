import { IsEnum, IsOptional } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { TransactionType } from '../../generated/prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class TransactionsQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(TransactionType)
  @ApiPropertyOptional({ enum: TransactionType, example: TransactionType.DEPOSIT })
  type?: TransactionType;
}