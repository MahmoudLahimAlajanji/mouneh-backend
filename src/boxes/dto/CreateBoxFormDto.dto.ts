import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from "@nestjs/swagger";
import { CreateBoxDto } from "./CreateBoxDto.dto";
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsInt, IsObject, IsOptional, Min, ValidateNested } from "class-validator";
import { plainToInstance, Transform, Type } from "class-transformer";
import { BoxItemDto } from "./BoxItemDto.dto";

function parseJsonArray(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  try {
    const parsed: unknown = JSON.parse(value);
    return Array.isArray(parsed) ? plainToInstance(BoxItemDto, parsed) : parsed;
  } catch {
    return value; 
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

  @Type(() => Number)
   @IsInt()
    @Min(1)
  @ApiProperty({ example: 1 })
  voiceMessageId!: number;
}

export class UpdateBoxFormDto extends PartialType(CreateBoxFormDto, { skipNullProperties: false }) {}