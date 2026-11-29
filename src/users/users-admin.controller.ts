import { Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { CurrentUser, type AuthIdentity } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { Role } from '../generated/prisma/client';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UsersService } from './users.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Users (Admin)')
@ApiBearerAuth()
@Controller('users')
@Roles(Role.ADMIN)
export class UsersAdminController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'List users (paginated, filterable by role and status)', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 200, description: 'Paginated list of users.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  list(@Query() query: ListUsersQueryDto) {
    return this.users.findAll(query);
  }

  @Patch(':id/ban')
  @ApiOperation({ summary: 'Ban (deactivate) a user', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 200, description: 'User banned.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  ban(@CurrentUser() admin: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.users.setActive(admin.userId, id, false);
  }

  @Patch(':id/unban')
  @ApiOperation({ summary: 'Unban (reactivate) a user', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 200, description: 'User unbanned.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  unban(@CurrentUser() admin: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.users.setActive(admin.userId, id, true);
  }
}