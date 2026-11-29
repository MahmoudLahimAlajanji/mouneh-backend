import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';
import { Role } from '../../generated/prisma/client';
import { LoginDto } from './login.dto';
import { ApiProperty, ApiPropertyOptional, OmitType } from '@nestjs/swagger';

// ADMIN is rejected on purpose: the admin account is created by prisma/seed.ts only.
const SIGNUP_ROLES = [Role.CUSTOMER, Role.GRANDMA] as const;

export class RegisterDto extends OmitType(LoginDto, ['password'] as const) {
  declare email: string;

  @IsString()
  @Length(8, 72)
  @ApiProperty({ example: 'P@ssw0rd123', minLength: 8, maxLength: 72, format: 'password' })
  password!: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 120)
  @ApiProperty({ example: 'Fatima Al-Hassan', minLength: 2, maxLength: 120 })
  fullName!: string;

  @IsOptional()
  @Matches(/^\+?\d[\d ()-]{5,21}\d$/)
  @ApiPropertyOptional({ example: '+963 944 123 456' })
  phone?: string;

  @IsIn([...SIGNUP_ROLES])
  @ApiProperty({ enum: [Role.CUSTOMER, Role.GRANDMA], example: Role.CUSTOMER, description: 'ADMIN accounts cannot be self-registered.' })
  role!: (typeof SIGNUP_ROLES)[number];
}