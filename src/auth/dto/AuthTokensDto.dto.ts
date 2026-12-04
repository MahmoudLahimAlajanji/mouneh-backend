import { ApiProperty } from "@nestjs/swagger";
import { AuthUserDto } from "./AuthUserDto.dto";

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