import { IsBoolean, IsIn, IsString, Length, ValidateIf } from 'class-validator';
import { CatalogQueryDto } from '../../common/catalog/catalog-query.dto';
import { Trimmed } from '../../common/catalog/fields';
import { PartialType } from '@nestjs/mapped-types';

const categorySort = ['type', 'isRechargeable'] as const;

export class CategoryQueryDto extends CatalogQueryDto {
  @IsIn(categorySort)
  sortBy: typeof categorySort[number] = 'type';
}

export class CreateCategoryDto {
  @Trimmed()
  @IsString()
  @Length(1, 80)
  type!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isRechargeable?: boolean;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto, { skipNullProperties: false }) {}
