import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class PaginationDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @ApiPropertyOptional({ description: 'Page number (starts at 1).', example: 1, default: 1, minimum: 1 })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @ApiPropertyOptional({ description: 'Items per page.', example: 10, default: 10, minimum: 1, maximum: 100 })
  limit: number = 10;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ description: 'Free-text search term.', example: 'jam' })
  @MaxLength(100)
  search?: string;
  
get skip(): number {
  return (this.page - 1) * this.limit;
}
}