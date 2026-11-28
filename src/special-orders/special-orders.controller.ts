import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Role } from '../generated/prisma/client';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { AuthIdentity, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CreateSpecialOrderDto, SpecialOrderDecisionDto ,SpecialOrderReplyDto} from './dto/special-order.dto';
import { SpecialOrdersService } from './special-orders.service';

@Controller('special-orders')
export class SpecialOrdersController {
  constructor(private readonly specialOrders: SpecialOrdersService) {}

  @Post()
  @Roles(Role.CUSTOMER)
  create(@CurrentUser() user: AuthIdentity, @Body() input: CreateSpecialOrderDto) {
    return this.specialOrders.create(user.userId, input);
  }

  @Get()
  @Roles(Role.CUSTOMER, Role.ADMIN)
  list(@CurrentUser() user: AuthIdentity, @Query() query: PaginationDto) {
    return this.specialOrders.list(user, query);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  setStatus(@Param('id', ParseIdPipe) id: number, @Body() input: SpecialOrderDecisionDto) {
    return this.specialOrders.setStatus(id, input);
  }
    @Patch(':id/reply')
  @Roles(Role.CUSTOMER)
  reply(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number, @Body() input: SpecialOrderReplyDto) {
    return this.specialOrders.reply(user.userId, id, input);
  }
}
