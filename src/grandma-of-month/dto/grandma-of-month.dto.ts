import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min } from 'class-validator';
import { CatalogQueryDto } from '../../common/catalog/catalog-query.dto';
import { Trimmed } from '../../common/catalog/fields';
import { localImagePattern } from '../../common/uploads';
import { PartialType } from '@nestjs/mapped-types';

const profileSort = ['month', 'year', 'story'] as const;

export class GrandmaOfMonthQueryDto extends CatalogQueryDto {
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(12)
  month?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(9999)
  year?: number;

  @IsIn(profileSort)
  sortBy: typeof profileSort[number] = 'month';
}

export class CreateGrandmaOfMonthDto {
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  grandmaId!: number;

  @IsOptional()
  @IsString()
  @Matches(localImagePattern)
  avatarUrl?: string | null;

  @Trimmed()
  @IsString()
  @Length(1, 5000)
  story!: string;
  
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  bestBoxId?: number | null;  


  @IsInt()
  @Min(1)
  @Max(12)
  month!: number;

  @IsInt()
  @Min(1)
  @Max(9999)
  year!: number;
}

export class UpdateGrandmaOfMonthDto extends PartialType(CreateGrandmaOfMonthDto, { skipNullProperties: false }) {}
