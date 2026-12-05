import { Transform } from 'class-transformer';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { PaginationDto } from '../../common/dto/pagination.dto';
import { Role } from '../../generated/prisma/client';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class ListUsersQueryDto extends PaginationDto {
  @IsOptional()
  @IsEnum(Role)
  @ApiPropertyOptional({ enum: Role, example: Role.CUSTOMER, description: 'Filter by role.' })
  role?: Role;

  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  @ApiPropertyOptional({ type: Boolean, example: true, description: 'Filter by active (not banned) status.' })
  isActive?: boolean;
}