import { AuthUserDto } from '../../auth/dto/auth-response.dto';

export class ProfileResponseDto {
  id!: number;

  userId!: number;

  caption!: string | null;

  bio!: string | null;

  avatarUrl!: string | null;

  createdAt!: Date;
}

export class UserProfileResponseDto extends AuthUserDto {
  profile!: ProfileResponseDto | null;
}

export class AddressResponseDto {
  id!: number;

  userId!: number;

  label!: string;

  country!: string;

  city!: string;

  addressLine!: string;

  isDefault!: boolean;

  createdAt!: Date;
}
