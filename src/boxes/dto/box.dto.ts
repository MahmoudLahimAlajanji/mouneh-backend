import { Season } from '../../generated/prisma/client';
import { plainToInstance, Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsEnum, IsIn, IsInt, IsObject, IsOptional, IsString,
  Length, Matches, Max, Min, ValidateIf, ValidateNested,
} from 'class-validator';
import { CatalogQueryDto } from '../../common/catalog/catalog-query.dto';
import { DecimalString, moneyPattern, Trimmed } from '../../common/catalog/fields';
import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from '@nestjs/swagger';
import { cloudinaryImagePattern } from '../../common/uploads';

const boxSort = ['name', 'totalPrice', 'season', 'counter'] as const;

export class BoxQueryDto extends CatalogQueryDto {
  @IsIn(boxSort)
  @ApiPropertyOptional({ enum: [...boxSort], default: 'name', example: 'name' })
  sortBy: typeof boxSort[number] = 'name';
}

export class BoxItemDto {
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  @ApiProperty({ example: 5 })
  itemId!: number;

  @IsInt()
  @Min(1)
  @Max(2_000_000_000)
  @ApiProperty({ example: 2, minimum: 1 })
  quantity!: number;
}

export class CreateBoxDto {
  @Trimmed()
  @IsString()
  @Length(1, 120)
  @ApiProperty({ example: 'Winter Mouneh Box', maxLength: 120 })
  name!: string;

  @Trimmed()
  @IsString()
  @Length(1, 4000)
  @ApiProperty({ example: 'A selection of pickles, jams and dried herbs for the winter.', maxLength: 4000 })
  description!: string;

  @DecimalString()
  @IsString()
  @Matches(moneyPattern)
  @ApiProperty({ type: String, example: '45.00', description: 'Decimal string with up to 2 decimals.' })
  totalPrice!: string;

  @IsEnum(Season)
  @ApiProperty({ enum: Season, example: Season.WINTER })
  season!: Season;

  @IsString()
  @Matches(cloudinaryImagePattern)
  @ApiProperty({ example: 'https://res.cloudinary.com/demo/image/upload/v1/mouneh/images/x.jpg', description: 'URL returned by POST /api/boxes/image.' })
  imageUrl!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  @ApiPropertyOptional({ example: true })
  isAvailable?: boolean;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique((item: BoxItemDto | null) => item?.itemId)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => BoxItemDto)
  @ApiProperty({ type: () => [BoxItemDto], minItems: 1, maxItems: 100, description: 'Items must be unique (by itemId).' })
  items!: BoxItemDto[];

  @IsInt()
@Min(1)
@ApiProperty({ example: 1, description: 'Id of a voice message from POST /api/voice-messages.' })
voiceMessageId!: number;
}

export class UpdateBoxDto extends PartialType(CreateBoxDto, { skipNullProperties: false }) {}


function parseJsonArray(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? plainToInstance(BoxItemDto, parsed) : parsed;
  } catch {
    return value; // يفشل التحقق برسالة 400 عادية
  }
}

export class CreateBoxFormDto extends OmitType(
  CreateBoxDto,
  ['imageUrl', 'isAvailable', 'items', 'voiceMessageId'] as const,
) {
  @IsOptional()
  @Transform(({ value }) => (value === undefined ? undefined : value === true || value === 'true'))
  @IsBoolean()
  @ApiPropertyOptional({ example: true })
  isAvailable?: boolean;

  @Transform(({ value }) => parseJsonArray(value))
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ArrayUnique((item: BoxItemDto | null) => item?.itemId)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @ApiProperty({ type: String, example: '[{"itemId":5,"quantity":2}]', description: 'JSON array as a string.' })
  items!: BoxItemDto[];

  @Type(() => Number) @IsInt() @Min(1)
  @ApiProperty({ example: 1 })
  voiceMessageId!: number;
}

export class UpdateBoxFormDto extends PartialType(CreateBoxFormDto, { skipNullProperties: false }) {}