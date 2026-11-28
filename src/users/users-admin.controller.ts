import { Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { CurrentUser, type AuthIdentity } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { Role } from '../generated/prisma/client';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UsersService } from './users.service';

@Controller('users')
@Roles(Role.ADMIN)
export class UsersAdminController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() query: ListUsersQueryDto) {
    return this.users.findAll(query);
  }

  @Patch(':id/ban')
  ban(@CurrentUser() admin: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.users.setActive(admin.userId, id, false);
  }

  @Patch(':id/unban')
  unban(@CurrentUser() admin: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.users.setActive(admin.userId, id, true);
  }
}