import { IsJWT, MaxLength } from 'class-validator';

export class RefreshDto {
  @IsJWT()
  @MaxLength(2048)
  refreshToken!: string;
}