import { Body, Controller, ForbiddenException, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { OrderType, Role } from '../generated/prisma/client';
import { AuthIdentity, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import {
  CreateOrderDto,
  DeliverOrderDto,
  ListOrdersDto,
  RecordCardPaymentDto,
  UpdateOrderStatusDto,
} from './dto/CreateOrderDto.dto';
import { OrdersService } from './orders.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Orders')
@ApiBearerAuth()
@Controller('orders')
@Roles(Role.CUSTOMER, Role.ADMIN)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  @ApiOperation({ summary: 'List my orders (all orders for admins)', description: 'Allowed roles: CUSTOMER, ADMIN.' })
  @ApiResponse({ status: 200, description: 'Paginated list of orders.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  list(@CurrentUser() user: AuthIdentity, @Query() query: ListOrdersDto) {
    return this.orders.list(user, query);
  }
  
@Get('incoming')
@Roles(Role.GRANDMA)
@ApiOperation({ summary: 'List incoming orders for the authenticated grandma', description: 'Allowed roles: GRANDMA.' })
@ApiResponse({ status: 200, description: 'Paginated list of incoming orders.' })
@ApiResponse({ status: 400, description: 'Validation failed.' })
@ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
@ApiResponse({ status: 403, description: 'Role not allowed.' })
incoming(@CurrentUser() user: AuthIdentity, @Query() query: ListOrdersDto) {
  return this.orders.incoming(user.userId, query);
}

@Get('incoming/:id')
@Roles(Role.GRANDMA)
@ApiOperation({ summary: 'Get one incoming order for the authenticated grandma', description: 'Allowed roles: GRANDMA.' })
@ApiResponse({ status: 200, description: 'The incoming order.' })
@ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
@ApiResponse({ status: 403, description: 'Role not allowed.' })
@ApiResponse({ status: 404, description: 'Resource not found.' })
incomingOne(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
  return this.orders.incomingOne(user.userId, id);
}

  @Get(':id')
  @ApiOperation({ summary: 'Get an order by id', description: 'Allowed roles: CUSTOMER, ADMIN.' })
  @ApiResponse({ status: 200, description: 'The order.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  get(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.orders.get(user, id);
  }

@Post()
@Roles(Role.CUSTOMER)
@ApiOperation({ summary: 'Create an order', description: 'Allowed roles: CUSTOMER.' })
@ApiResponse({ status: 201, description: 'Order created.' })
@ApiResponse({ status: 400, description: 'Validation failed.' })
@ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
@ApiResponse({ status: 403, description: 'Role not allowed.' })
create(@CurrentUser() user: AuthIdentity, @Body() dto: CreateOrderDto) {
  if (dto.orderType === OrderType.SUBSCRIPTION) {
    throw new ForbiddenException('Subscription orders are created automatically at billing time.');
  }
  return this.orders.create(user.userId, dto);
}

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Update the status of an order', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 200, description: 'Order status updated.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  status(@Param('id', ParseIdPipe) id: number, @Body() dto: UpdateOrderStatusDto) {
    return this.orders.changeStatus(id, dto);
  }

  @Patch(':id/payment')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Record a card payment for an order', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 200, description: 'Payment recorded.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  payment(@Param('id', ParseIdPipe) id: number, @Body() dto: RecordCardPaymentDto) {
    return this.orders.recordCardPayment(id, dto.providerRef);
  }

  @Patch(':id/deliver')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Mark an order as delivered', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 200, description: 'Order delivered.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  deliver(@Param('id', ParseIdPipe) id: number, @Body() dto: DeliverOrderDto) {
    return this.orders.deliver(id, dto);
  }

  @Patch(':id/cancel')
  @ApiOperation({ summary: 'Cancel an order', description: 'Allowed roles: CUSTOMER, ADMIN.' })
  @ApiResponse({ status: 200, description: 'Order cancelled.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  cancel(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.orders.cancel(user, id);
  }
}
