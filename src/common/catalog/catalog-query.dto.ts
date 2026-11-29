import { Season } from '../../generated/prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { PaginationDto } from '../dto/pagination.dto';
import { ApiPropertyOptional } from '@nestjs/swagger';

const directions = ['asc', 'desc'] as const;

export class CatalogQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(Season)
  @ApiPropertyOptional({ enum: Season, example: Season.SUMMER, description: 'Filter by season.' })
  season?: Season;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  @ApiPropertyOptional({ type: Number, example: 1, description: 'Filter by category id.' })
  categoryId?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  @ApiPropertyOptional({ type: Number, example: 3, description: 'Filter by grandma (user) id.' })
  grandMotherId?: number;

  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsOptional()
  @IsString()
  @Length(1, 100)

  @IsIn(directions)
  @ApiPropertyOptional({ enum: [...directions], default: 'asc', example: 'asc', description: 'Sort direction.' })
  sortOrder: typeof directions[number] = 'asc';
}
