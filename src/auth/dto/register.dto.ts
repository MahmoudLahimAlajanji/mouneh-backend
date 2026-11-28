import { OmitType } from '@nestjs/mapped-types';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, Length, Matches } from 'class-validator';
import { Role } from '../../generated/prisma/client';
import { LoginDto } from './login.dto';

// ADMIN is rejected on purpose: the admin account is created by prisma/seed.ts only.
const SIGNUP_ROLES = [Role.CUSTOMER, Role.GRANDMA] as const;

export class RegisterDto extends OmitType(LoginDto, ['password'] as const) {
  declare email: string;

  @IsString()
  @Length(8, 72)
  password!: string;

  @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @Length(2, 120)
  fullName!: string;

  @IsOptional()
  @Matches(/^\+?\d[\d ()-]{5,21}\d$/)
  phone?: string;

  @IsIn([...SIGNUP_ROLES])
  role!: (typeof SIGNUP_ROLES)[number];
}