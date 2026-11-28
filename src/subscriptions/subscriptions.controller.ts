import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Role, SubscriptionStatus } from '../generated/prisma/client';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { AuthIdentity, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { SubscriptionsService } from './subscriptions.service';
import { SubscriptionBillingService } from './subscription-billing.service';

@Roles(Role.CUSTOMER)
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService,
  private readonly billing: SubscriptionBillingService,
  ) {}

  @Post('billing/run')
  @Roles(Role.ADMIN)
 async runBilling() { await this.billing.run(); return { ok: true }; }

  @Post()
  create(@CurrentUser() user: AuthIdentity, @Body() input: CreateSubscriptionDto) {
    return this.subscriptions.create(user.userId, input);
  }

  @Get()
  list(@CurrentUser() user: AuthIdentity, @Query() query: PaginationDto) {
    return this.subscriptions.list(user.userId, query);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.subscriptions.get(user.userId, id);
  }

  @Patch(':id/pause')
  pause(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.subscriptions.changeStatus(user.userId, id, SubscriptionStatus.PAUSED);
  }

  @Patch(':id/resume')
  resume(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.subscriptions.changeStatus(user.userId, id, SubscriptionStatus.ACTIVE);
  }

  @Patch(':id/cancel')
  cancel(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.subscriptions.changeStatus(user.userId, id, SubscriptionStatus.CANCELLED);
  }
}
