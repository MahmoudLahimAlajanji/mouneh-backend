import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { Trimmed } from '../../common/catalog/fields';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateVoiceMessageDto {

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  @ApiPropertyOptional({ example: 3, description: 'Admin only: the grandma this message belongs to.' })
  grandmaId?: number;

  @Trimmed()
  @IsString()
  @Length(1, 120)
  @ApiProperty({ example: 'A message from Um Ahmad', maxLength: 120 })
  title!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  @ApiProperty({ example: 45, description: 'Audio duration in seconds.' })
  durationSec!: number;
}
