import { AuthUserDto } from '../../auth/dto/auth-response.dto';
import { ApiProperty } from '@nestjs/swagger';

export class ProfileResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 1 })
  userId!: number;

  @ApiProperty({ type: String, nullable: true, example: 'Cooking with love since 1985' })
  caption!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'I learned to make pickles from my grandmother.' })
  bio!: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'https://res.cloudinary.com/demo/image/upload/v1/mouneh/images/avatar.jpg' })
  avatarUrl!: string | null;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-11-27T12:00:00.000Z' })
  createdAt!: Date;
}

export class UserProfileResponseDto extends AuthUserDto {
  @ApiProperty({ type: () => ProfileResponseDto, nullable: true })
  profile!: ProfileResponseDto | null;
}

export class AddressResponseDto {
  @ApiProperty({ example: 1 })
  id!: number;

  @ApiProperty({ example: 1 })
  userId!: number;

  @ApiProperty({ example: 'Home' })
  label!: string;

  @ApiProperty({ example: 'SY' })
  country!: string;

  @ApiProperty({ example: 'Damascus' })
  city!: string;

  @ApiProperty({ example: 'Mazzeh, Street 12, Building 5' })
  addressLine!: string;

  @ApiProperty({ example: true })
  isDefault!: boolean;

  @ApiProperty({ type: String, format: 'date-time', example: '2026-11-27T12:00:00.000Z' })
  createdAt!: Date;
}
