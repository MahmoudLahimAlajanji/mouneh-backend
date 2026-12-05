import { Controller, Get } from '@nestjs/common';
import { Role } from '../generated/prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminStatsService } from './admin-stats.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Admin Stats')
@ApiBearerAuth()
@Controller('admin/stats')
@Roles(Role.ADMIN)
export class AdminStatsController {
  constructor(private readonly stats: AdminStatsService) {}

  @Get()
  @ApiOperation({ summary: 'Get platform statistics for the admin dashboard', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 200, description: 'Aggregated platform statistics.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  get() { return this.stats.stats(); }
}