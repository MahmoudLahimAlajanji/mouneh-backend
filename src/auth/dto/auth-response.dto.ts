import { Role } from '../../generated/prisma/client';

export class AuthUserDto {
  id!: number;

  email!: string;

  fullName!: string;

  phone!: string | null;

  role!: Role;

  isActive!: boolean;

  createdAt!: Date;

  updatedAt!: Date;
}

export class AuthTokensDto {
  accessToken!: string;

  refreshToken!: string;

  expiresIn!: number;
 
  refreshExpiresIn!: number;

  user!: AuthUserDto;
}
