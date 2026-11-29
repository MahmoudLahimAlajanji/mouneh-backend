import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @ApiPropertyOptional({ example: 'Fatima Al-Hassan', maxLength: 100 })
  fullName?: string;

  @IsOptional()
  @Matches(/^\+?\d{7,15}$/, { message: 'phone must contain 7-15 digits, optionally starting with +' })
  @ApiPropertyOptional({ example: '+963944123456', description: '7-15 digits, optional leading +.' })
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  @ApiPropertyOptional({ example: 'Cooking with love since 1985', maxLength: 100 })
  caption?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  @ApiPropertyOptional({ example: 'I learned to make pickles from my grandmother in Damascus.', maxLength: 2000 })
  bio?: string;
}