import { PackagingType } from '../../generated/prisma/client';
import { IsDateString, IsEnum, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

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