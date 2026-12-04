import { ApiPropertyOptional } from "@nestjs/swagger";
import { Transform } from "class-transformer";
import { IsBoolean, IsISO31661Alpha2, IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class ShippingDestinationDto {
  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  @ApiPropertyOptional({ example: 'Fatima Al-Hassan', maxLength: 120 })
  shipToName?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[+0-9][0-9 ()-]{6,23}$/)
  @ApiPropertyOptional({ example: '+963944123456' })
  shipToPhone?: string;

  @IsOptional()
  @Transform(({ value }: { value: unknown }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsISO31661Alpha2()
  @ApiPropertyOptional({ example: 'SY', description: 'ISO 3166-1 alpha-2 country code.' })
  shipToCountry?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(120)
  @ApiPropertyOptional({ example: 'Damascus', maxLength: 120 })
  shipToCity?: string;

  @IsOptional()
  @IsString()
  @Matches(/\S/)
  @MaxLength(500)
  @ApiPropertyOptional({ example: 'Mazzeh, Street 12, Building 5', maxLength: 500 })
  shipToAddress?: string;

  @IsOptional()
   @IsBoolean()
@ApiPropertyOptional({ example: false })
pickup?: boolean;

@IsOptional()
 @IsBoolean()
@ApiPropertyOptional({ example: false })
isColdChain?: boolean;

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ example: true })
  includesWrittenRecipe?: boolean;
}
