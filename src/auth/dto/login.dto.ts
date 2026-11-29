import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @IsEmail()
  @MaxLength(254)
  @ApiProperty({ example: 'customer@example.com', maxLength: 254 })
  email!: string;

  @IsString()
  @Length(1, 72)
  @ApiProperty({ example: 'P@ssw0rd123', minLength: 1, maxLength: 72, format: 'password' })
  password!: string;
}

