import { ApiProperty, ApiPropertyOptional, OmitType, PartialType } from "@nestjs/swagger";
import { Transform, Type } from "class-transformer";
import { IsBoolean, IsInt, IsOptional, Max, Min } from "class-validator";
import { CreateItemDto } from "./CreateItemDto.dto";

export class CreateItemFormDto extends OmitType(
  CreateItemDto,
    ['image', 'grandMotherId', 'categoryId', 'stockQuantity', 'isRechargeable', 'isShippable'] as const,
) {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(2_147_483_647)
  @ApiPropertyOptional({ example: 3, description: 'ADMIN only: id of the grandma who owns the item.' })
  grandMotherId?: number;

  @Type(() => Number) @IsInt() @Min(1) @Max(2_147_483_647)
  @ApiPropertyOptional({ example: 1 })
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
