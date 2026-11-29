import { IsBoolean, IsIn, IsString, Length, ValidateIf } from 'class-validator';
import { CatalogQueryDto } from '../../common/catalog/catalog-query.dto';
import { Trimmed } from '../../common/catalog/fields';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';

const categorySort = ['type', 'isRechargeable'] as const;

export class CategoryQueryDto extends CatalogQueryDto {
  @IsIn(categorySort)
  @ApiPropertyOptional({ enum: [...categorySort], default: 'type', example: 'type' })
  sortBy: typeof categorySort[number] = 'type';
}

export class CreateCategoryDto {
  @Trimmed()
  @IsString()
  @Length(1, 80)
  @ApiProperty({ example: 'Pickles', minLength: 1, maxLength: 80 })
  type!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  @ApiPropertyOptional({ example: false })
  isRechargeable?: boolean;
}

export class UpdateCategoryDto extends PartialType(CreateCategoryDto, { skipNullProperties: false }) {}
