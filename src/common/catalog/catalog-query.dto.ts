import { Season } from '../../generated/prisma/client';
import { Transform, Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, Length, Max, Min } from 'class-validator';
import { PaginationDto } from '../dto/pagination.dto';

const directions = ['asc', 'desc'] as const;

export class CatalogQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(Season)
  season?: Season;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  categoryId?: number;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(2_147_483_647)
  grandMotherId?: number;

  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsOptional()
  @IsString()
  @Length(1, 100)

  @IsIn(directions)
  sortOrder: typeof directions[number] = 'asc';
}
