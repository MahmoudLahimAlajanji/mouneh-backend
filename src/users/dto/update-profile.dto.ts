import { IsNotEmpty, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  fullName?: string;

  @IsOptional()
  @Matches(/^\+?\d{7,15}$/, { message: 'phone must contain 7-15 digits, optionally starting with +' })
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  caption?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string;
}