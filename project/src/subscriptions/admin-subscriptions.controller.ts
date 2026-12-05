import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Role } from '../generated/prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminListSubscriptionsDto } from './dto/admin-list-subscriptions.dto';
import { SubscriptionsService } from './subscriptions.service';

@Roles(Role.ADMIN)
@ApiTags('AdminSubscriptions')
@ApiBearerAuth()
@Controller('admin/subscriptions')
export class AdminSubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  @ApiOperation({ summary: 'List all subscriptions', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 200, description: 'Paginated list of all subscriptions.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  list(@Query() query: AdminListSubscriptionsDto) {
    return this.subscriptions.listAll(query);
  }
}