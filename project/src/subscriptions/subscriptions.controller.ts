import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Role } from '../generated/prisma/client';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { AuthIdentity, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CreateSubscriptionDto, UpdateSubscriptionDayDto } from './dto/create-subscription.dto';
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

  @Post(':id/confirm')
  @ApiOperation({ summary: 'Confirm a subscription and pay the first payment from the wallet', description: 'Allowed roles: CUSTOMER. Applies the one-time 10% discount + plan fee.' })
  @ApiResponse({ status: 201, description: 'Subscription confirmed and wallet charged.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  @ApiResponse({ status: 409, description: 'Insufficient wallet balance or subscription not pending.' })
  confirm(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.subscriptions.confirm(user.userId, id);
  }

  @Post(':id/days/:dayId/preview')
  @HttpCode(200)
  @ApiOperation({ summary: 'Preview the price difference of changing a day', description: 'Allowed roles: CUSTOMER. Nothing is saved.' })
  @ApiResponse({ status: 200, description: 'Difference, action (CHARGE / REFUND / NONE) and wallet sufficiency.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  @ApiResponse({ status: 409, description: 'Less than 24 hours remain.' })
  previewDay(
    @CurrentUser() user: AuthIdentity,
    @Param('id', ParseIdPipe) id: number,
    @Param('dayId', ParseIdPipe) dayId: number,
    @Body() input: UpdateSubscriptionDayDto,
  ) {
    return this.subscriptions.previewDay(user.userId, id, dayId, input);
  }

  @Patch(':id/days/:dayId')
  @ApiOperation({ summary: 'Save a day change and settle the difference with the wallet', description: 'Allowed roles: CUSTOMER. Up to 24 hours before the day.' })
  @ApiResponse({ status: 200, description: 'Day updated.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  @ApiResponse({ status: 409, description: 'Insufficient wallet balance or less than 24 hours remain.' })
  updateDay(
    @CurrentUser() user: AuthIdentity,
    @Param('id', ParseIdPipe) id: number,
    @Param('dayId', ParseIdPipe) dayId: number,
    @Body() input: UpdateSubscriptionDayDto,
  ) {
    return this.subscriptions.updateDay(user.userId, id, dayId, input);
  }

  @Patch(':id/days/:dayId/cancel')
  @ApiOperation({ summary: 'Cancel one day and refund its reserved amount', description: 'Allowed roles: CUSTOMER. Up to 24 hours before the day.' })
  @ApiResponse({ status: 200, description: 'Day cancelled.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  @ApiResponse({ status: 409, description: 'Less than 24 hours remain.' })
  cancelDay(
    @CurrentUser() user: AuthIdentity,
    @Param('id', ParseIdPipe) id: number,
    @Param('dayId', ParseIdPipe) dayId: number,
  ) {
    return this.subscriptions.cancelDay(user.userId, id, dayId);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel a subscription', description: 'Allowed roles: CUSTOMER. Refunds every day that is still 24h+ away.' })
  @ApiResponse({ status: 200, description: 'Subscription cancelled.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  cancel(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.subscriptions.cancel(user.userId, id);
  }
}