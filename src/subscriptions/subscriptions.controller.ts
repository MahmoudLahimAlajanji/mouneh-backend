import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Role, SubscriptionStatus } from '../generated/prisma/client';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { AuthIdentity, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CreateSubscriptionDto } from './dto/create-subscription.dto';
import { SubscriptionsService } from './subscriptions.service';
import { SubscriptionBillingService } from './subscription-billing.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@Roles(Role.CUSTOMER)
@ApiTags('Subscriptions')
@ApiBearerAuth()
@Controller('subscriptions')
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService,
  private readonly billing: SubscriptionBillingService,
  ) {}

  @Post('billing/run')
  @Roles(Role.ADMIN)
 @ApiOperation({ summary: 'Run the subscription billing job now', description: 'Allowed roles: ADMIN.' })
 @ApiResponse({ status: 201, description: 'Billing run finished.' })
 @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
 @ApiResponse({ status: 403, description: 'Role not allowed.' })
 async runBilling() { await this.billing.run(); return { ok: true }; }

  @Post()
  @ApiOperation({ summary: 'Create a subscription', description: 'Allowed roles: CUSTOMER.' })
  @ApiResponse({ status: 201, description: 'Subscription created.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  create(@CurrentUser() user: AuthIdentity, @Body() input: CreateSubscriptionDto) {
    return this.subscriptions.create(user.userId, input);
  }

  @Get()
  @ApiOperation({ summary: 'List my subscriptions', description: 'Allowed roles: CUSTOMER.' })
  @ApiResponse({ status: 200, description: 'Paginated list of subscriptions.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  list(@CurrentUser() user: AuthIdentity, @Query() query: PaginationDto) {
    return this.subscriptions.list(user.userId, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get a subscription by id', description: 'Allowed roles: CUSTOMER.' })
  @ApiResponse({ status: 200, description: 'The subscription.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  get(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.subscriptions.get(user.userId, id);
  }

  @Patch(':id/pause')
  @ApiOperation({ summary: 'Pause a subscription', description: 'Allowed roles: CUSTOMER.' })
  @ApiResponse({ status: 200, description: 'Subscription paused.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  pause(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.subscriptions.changeStatus(user.userId, id, SubscriptionStatus.PAUSED);
  }

  @Patch(':id/resume')
  @ApiOperation({ summary: 'Resume a subscription', description: 'Allowed roles: CUSTOMER.' })
  @ApiResponse({ status: 200, description: 'Subscription resumed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  resume(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.subscriptions.changeStatus(user.userId, id, SubscriptionStatus.ACTIVE);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel a subscription', description: 'Allowed roles: CUSTOMER.' })
  @ApiResponse({ status: 200, description: 'Subscription cancelled.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  cancel(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.subscriptions.changeStatus(user.userId, id, SubscriptionStatus.CANCELLED);
  }
}
