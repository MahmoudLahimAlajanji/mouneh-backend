import { IsOptional, IsString, MaxLength } from 'class-validator';
import { OmitType } from '@nestjs/swagger';
import { RegisterDto } from '../../auth/dto/register.dto';

export class CreateGrandmaDto extends OmitType(RegisterDto, ['role'] as const) {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  caption?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  bio?: string;
}
