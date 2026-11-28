import { Season } from '../../generated/prisma/client';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsObject, IsString,
  Length, Matches, Max, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import { CatalogQueryDto } from '../../common/catalog/catalog-query.dto';
import { DecimalString, moneyPattern, Trimmed } from '../../common/catalog/fields';
import { localImagePattern } from '../../common/uploads';
import { PartialType } from '@nestjs/mapped-types';

const boxSort = ['name', 'totalPrice', 'season', 'counter'] as const;

export class BoxQueryDto extends CatalogQueryDto {
  @IsIn(boxSort)
  sortBy: typeof boxSort[number] = 'name';
}

export class BoxItemDto {
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  itemId!: number;

  @IsInt()
  @Min(1)
  @Max(2_000_000_000)
  quantity!: number;
}

export class CreateBoxDto {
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
  totalPrice!: string;

  @IsEnum(Season)
  season!: Season;

  @IsString()
  @Matches(localImagePattern)
  imageUrl!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isAvailable?: boolean;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique((item: BoxItemDto | null) => item?.itemId)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => BoxItemDto)
  items!: BoxItemDto[];

  @IsInt()
@Min(1)
voiceMessageId!: number;
}

export class UpdateBoxDto extends PartialType(CreateBoxDto, { skipNullProperties: false }) {}
