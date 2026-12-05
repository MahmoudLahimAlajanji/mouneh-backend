import { IsJWT, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RefreshDto {
  @IsJWT()
  @MaxLength(2048)
  @ApiProperty({ description: 'Refresh token returned by login/refresh.', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsInNpZCI6MX0.c2lnbmF0dXJl' })
  refreshToken!: string;
}