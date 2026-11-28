import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { Trimmed } from '../../common/catalog/fields';

export class CreateVoiceMessageDto {

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  grandmaId?: number;

  @Trimmed()
  @IsString()
  @Length(1, 120)
  title!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  durationSec!: number;
}
