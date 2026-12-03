import { Size, Season } from '../../generated/prisma/client';
import { IsBoolean, IsEnum, IsIn, IsInt, IsOptional, IsString, Length, Matches, Max, Min, ValidateIf } from 'class-validator';
import { CatalogQueryDto } from '../../common/catalog/catalog-query.dto';
import { DecimalString, moneyPattern, Trimmed } from '../../common/catalog/fields';
import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import { cloudinaryImagePattern } from '../../common/uploads';
//Change Me tommorow :-)
const itemSort = ['name', 'price', 'season', 'stockQuantity'] as const;

export class ItemQueryDto extends CatalogQueryDto {
  @IsIn(itemSort)
  @ApiPropertyOptional({ enum: [...itemSort], default: 'name', example: 'name' })
  sortBy: typeof itemSort[number] = 'name';

  
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? undefined : value === true || value === 'true'))
  @IsBoolean()
  @ApiPropertyOptional({ example: true, description: 'Filter by international shipping eligibility.' })
  isShippable?: boolean;
  
}

export class CreateItemDto {

    @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  @ApiPropertyOptional({ example: 3, description: 'ADMIN only: id of the grandma who owns the item.' })
  grandMotherId?: number;

  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  @ApiProperty({ example: 1 })
  categoryId!: number;

  @Trimmed()
  @IsString()
  @Length(1, 120)
  @ApiProperty({ example: 'Strawberry Jam', maxLength: 120 })
  name!: string;

  @Trimmed()
  @IsString()
  @Length(1, 4000)
  @ApiProperty({ example: 'Homemade strawberry jam made with sun-ripened fruit.', maxLength: 4000 })
  description!: string;

  @DecimalString()
  @IsString()
  @Matches(moneyPattern)
  @ApiProperty({ type: String, example: '12.50', description: 'Decimal string with up to 2 decimals.' })
  price!: string;

  @IsString()
  @Matches(cloudinaryImagePattern)
  @ApiProperty({ example: 'https://res.cloudinary.com/demo/image/upload/v1/mouneh/images/x.jpg', description: 'URL returned by POST /api/items/image.' })
  image!: string;

  @IsEnum(Size)
  @ApiProperty({ enum: Size, example: Size.MEDIUM })
  size!: Size;

  //@Season()
  @IsEnum(Season)
  @ApiProperty({ enum: Season, example: Season.SUMMER })
  season!: Season;

  @IsInt()
  @Min(0)
  @Max(2_000_000)
  @ApiProperty({ example: 50, minimum: 0, maximum: 2000000 })
  stockQuantity!: number;

  @Trimmed()
  @IsOptional()
  @IsString()
  @Length(1, 5000)
  @ApiPropertyOptional({ type: String, nullable: true, example: 'A family recipe passed down for three generations.' })
  story?: string | null;

  @Trimmed()
  @IsOptional()
  @IsString()
  @Length(1, 5000)
  @ApiPropertyOptional({ type: String, nullable: true, example: 'Boil strawberries with sugar and lemon for 30 minutes.' })
  recipe?: string | null;
  
    @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ example: false })
  isRechargeable?: boolean;

  
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ example: false, description: 'ADMIN only: item can be shipped internationally.' })
  isShippable?: boolean;
}
export class UpdateItemDto extends PartialType(OmitType(CreateItemDto, ['grandMotherId'] as const), { skipNullProperties: false }) {}


export class CreateItemFormDto extends OmitType(
  CreateItemDto,
    ['image', 'grandMotherId', 'categoryId', 'stockQuantity', 'isRechargeable', 'isShippable'] as const,
) {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(2_147_483_647)
  @ApiPropertyOptional({ example: 3, description: 'ADMIN only: id of the grandma who owns the item.' })
  grandMotherId?: number;

  @Type(() => Number) @IsInt() @Min(1) @Max(2_147_483_647)
  @ApiProperty({ example: 1 })
  categoryId!: number;

  @Type(() => Number) @IsInt() @Min(0) @Max(2_000_000)
  @ApiProperty({ example: 50 })
  stockQuantity!: number;

  @IsOptional()
  @Transform(({ value }) => (value === undefined ? undefined : value === true || value === 'true'))
  @IsBoolean()
  @ApiPropertyOptional({ example: false })
  isRechargeable?: boolean;

  
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? undefined : value === true || value === 'true'))
  @IsBoolean()
  @ApiPropertyOptional({ example: false, description: 'ADMIN only: item can be shipped internationally.' })
  isShippable?: boolean;
}


export class UpdateItemFormDto extends PartialType(OmitType(CreateItemFormDto, ['grandMotherId'] as const), { skipNullProperties: false }) {}
