import { Transform } from 'class-transformer';
import { IsBoolean, IsISO31661Alpha2, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';

export class CreateAddressDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  @ApiProperty({ example: 'Home', maxLength: 50 })
  label: string;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsISO31661Alpha2()
  @ApiProperty({ example: 'SY', description: 'ISO 3166-1 alpha-2 country code.' })
  country: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @ApiProperty({ example: 'Damascus', maxLength: 100 })
  city: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  @ApiProperty({ example: 'Mazzeh, Street 12, Building 5', maxLength: 255 })
  addressLine: string;

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({ example: true })
  isDefault?: boolean;
}

export class UpdateAddressDto extends PartialType(CreateAddressDto) {}