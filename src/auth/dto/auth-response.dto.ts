import { Role } from '../../generated/prisma/client';
import { ApiProperty } from '@nestjs/swagger';

export class AuthUserDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 'customer@example.com' })
  email!: string;

  @ApiProperty({ example: 'Fatima Al-Hassan' })
  fullName!: string;

  @ApiProperty({ type: String, nullable: true, example: '+963944123456' })
  phone!: string | null;

  @ApiProperty({ enum: Role, example: Role.CUSTOMER })
  role!: Role;

  @ApiProperty({ example: true })
  isActive!: boolean;

  @ApiProperty({ type: String, format: 'date-time', example: '2 026-11-27T12:00:00.000Z' })
  createdAt!: Date;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-11-27T12:00:00.000Z' })
  updatedAt!: Date;
}

export class AuthTokensDto {
  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsInNpZCI6MX0.c2lnbmF0dXJl' })
  accessToken!: string;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsInNpZCI6MX0.c2lnbmF0dXJl' })
  refreshToken!: string;

  @ApiProperty({ description: 'Access token lifetime.', example: 900 })
  expiresIn!: number;
 
  @ApiProperty({ description: 'Refresh token lifetime.', example: 2592000 })
  refreshExpiresIn!: number;

  @ApiProperty({ type: () => AuthUserDto })
  user!: AuthUserDto;
}
