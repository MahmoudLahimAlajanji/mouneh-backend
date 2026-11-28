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
} from './dto/order.dto';
import { OrdersService } from './orders.service';

@Controller('orders')
@Roles(Role.CUSTOMER, Role.ADMIN)
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  @Get()
  list(@CurrentUser() user: AuthIdentity, @Query() query: ListOrdersDto) {
    return this.orders.list(user, query);
  }
  
@Get('incoming')
@Roles(Role.GRANDMA)
incoming(@CurrentUser() user: AuthIdentity, @Query() query: ListOrdersDto) {
  return this.orders.incoming(user.userId, query);
}

@Get('incoming/:id')
@Roles(Role.GRANDMA)
incomingOne(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
  return this.orders.incomingOne(user.userId, id);
}

  @Get(':id')
  get(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.orders.get(user, id);
  }

@Post()
@Roles(Role.CUSTOMER)
create(@CurrentUser() user: AuthIdentity, @Body() dto: CreateOrderDto) {
  if (dto.orderType === OrderType.SUBSCRIPTION) {
    throw new ForbiddenException('Subscription orders are created automatically at billing time.');
  }
  return this.orders.create(user.userId, dto);
}

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  status(@Param('id', ParseIdPipe) id: number, @Body() dto: UpdateOrderStatusDto) {
    return this.orders.changeStatus(id, dto);
  }

  @Patch(':id/payment')
  @Roles(Role.ADMIN)
  payment(@Param('id', ParseIdPipe) id: number, @Body() dto: RecordCardPaymentDto) {
    return this.orders.recordCardPayment(id, dto.providerRef);
  }

  @Patch(':id/deliver')
  @Roles(Role.ADMIN)
  deliver(@Param('id', ParseIdPipe) id: number, @Body() dto: DeliverOrderDto) {
    return this.orders.deliver(id, dto);
  }

  @Patch(':id/cancel')
  cancel(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.orders.cancel(user, id);
  }
}
