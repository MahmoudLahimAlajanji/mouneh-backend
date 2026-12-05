import { ApiProperty, ApiPropertyOptional, PartialType } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { BoxItemDto } from "./BoxItemDto.dto";
import { ArrayUnique, IsInt, IsObject,  ArrayMaxSize, Min, ArrayMinSize, IsArray, IsBoolean, ValidateIf, Matches, IsString, IsEnum, Length } from "class-validator";
import { ValidateNested } from "class-validator";
import { cloudinaryImagePattern } from "../../common/uploads";
import { Season } from "../../generated/prisma/browser";
import { DecimalString, moneyPattern, Trimmed } from "../../common/catalog/fields";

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
