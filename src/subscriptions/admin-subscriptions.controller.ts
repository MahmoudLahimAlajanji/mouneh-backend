import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '../generated/prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { AdminListSubscriptionsDto } from './dto/admin-list-subscriptions.dto';
import { SubscriptionsService } from './subscriptions.service';

@Roles(Role.ADMIN)
@Controller('admin/subscriptions')
export class AdminSubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get()
  list(@Query() query: AdminListSubscriptionsDto) {
    return this.subscriptions.listAll(query);
  }
}