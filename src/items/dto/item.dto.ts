import { Size, Season } from '../../generated/prisma/client';
import { IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min, ValidateIf } from 'class-validator';
import { CatalogQueryDto } from '../../common/catalog/catalog-query.dto';
import { DecimalString, moneyPattern, Trimmed } from '../../common/catalog/fields';
import { localImagePattern } from '../../common/uploads';
import { PartialType } from '@nestjs/mapped-types';

const itemSort = ['name', 'price', 'season', 'stockQuantity'] as const;

export class ItemQueryDto extends CatalogQueryDto {
  @IsIn(itemSort)
  sortBy: typeof itemSort[number] = 'name';
}

export class CreateItemDto {
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  categoryId!: number;

  @Trimmed()
  @IsString()
  @Length(1, 120)
  name!: string;

  @Trimmed()
  @IsString()
  @Length(1, 4000)
  description!: string;

  @DecimalString()
  @IsString()
  @Matches(moneyPattern)
  price!: string;

  @IsString()
  @Matches(localImagePattern)
  image!: string;

  @IsEnum(Size)
  size!: Size;

  //@Season()
  @IsEnum(Season)
  season!: Season;

  @IsInt()
  @Min(0)
  @Max(2_000_000)
  stockQuantity!: number;

  @Trimmed()
  @IsOptional()
  @IsString()
  @Length(1, 5000)
  story?: string | null;

  @Trimmed()
  @IsOptional()
  @IsString()
  @Length(1, 5000)
  recipe?: string | null;
}

export class UpdateItemDto extends PartialType(CreateItemDto, { skipNullProperties: false }) {}
