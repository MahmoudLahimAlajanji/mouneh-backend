import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';
import { CatalogQueryDto } from '../../common/catalog/catalog-query.dto';
import { Trimmed } from '../../common/catalog/fields';
import { localImagePattern } from '../../common/uploads';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';

const profileSort = ['month', 'year', 'story'] as const;

export class GrandmaOfMonthQueryDto extends CatalogQueryDto {
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  @ApiPropertyOptional({ example: 11, minimum: 1, maximum: 12 })
  month?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(9999)
  @ApiPropertyOptional({ example: 2026, minimum: 1, maximum: 9999 })
  year?: number;

  @IsIn(profileSort)
  @ApiPropertyOptional({ enum: [...profileSort], default: 'month', example: 'month' })
  sortBy: typeof profileSort[number] = 'month';
}

export class CreateGrandmaOfMonthDto {
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  @ApiProperty({ example: 3 })
  grandmaId!: number;

  @IsOptional()
  @IsString()
  @Matches(localImagePattern)
  @ApiPropertyOptional({ type: String, nullable: true, example: '/uploads/images/1732700000000-0123456789abcdef0123456789abcdef0123.jpg' })
  avatarUrl?: string | null;

  @Trimmed()
  @IsString()
  @Length(1, 5000)
  @ApiProperty({ example: 'Um Ahmad has been preparing mouneh for over 40 years.', maxLength: 5000 })
  story!: string;
  
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  @ApiPropertyOptional({ type: Number, nullable: true, example: 2 })
  bestBoxId?: number | null;  


  @IsInt()
  @Min(1)
  @Max(12)
  @ApiProperty({ example: 11, minimum: 1, maximum: 12 })
  month!: number;

  @IsInt()
  @Min(1)
  @Max(9999)
  @ApiProperty({ example: 2026, minimum: 1, maximum: 9999 })
  year!: number;
}

export class UpdateGrandmaOfMonthDto extends PartialType(CreateGrandmaOfMonthDto, { skipNullProperties: false }) {}
