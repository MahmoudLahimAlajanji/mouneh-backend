import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Role } from '../generated/prisma/client';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { AuthIdentity, CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CreateSpecialOrderDto, SpecialOrderDecisionDto ,SpecialOrderReplyDto} from './dto/special-order.dto';
import { SpecialOrdersService } from './special-orders.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Special Orders')
@ApiBearerAuth()
@Controller('special-orders')
export class SpecialOrdersController {
  constructor(private readonly specialOrders: SpecialOrdersService) {}

  @Post()
  @Roles(Role.CUSTOMER)
  @ApiOperation({ summary: 'Create a special order request', description: 'Allowed roles: CUSTOMER.' })
  @ApiResponse({ status: 201, description: 'Special order request created.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  create(@CurrentUser() user: AuthIdentity, @Body() input: CreateSpecialOrderDto) {
    return this.specialOrders.create(user.userId, input);
  }

  @Get()
  @Roles(Role.CUSTOMER, Role.ADMIN)
  @ApiOperation({ summary: 'List special order requests', description: 'Allowed roles: CUSTOMER, ADMIN.' })
  @ApiResponse({ status: 200, description: 'Paginated list of special order requests.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  list(@CurrentUser() user: AuthIdentity, @Query() query: PaginationDto) {
    return this.specialOrders.list(user, query);
  }

  @Patch(':id/status')
  @Roles(Role.ADMIN)
  @ApiOperation({ summary: 'Quote or reject a special order request', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 200, description: 'Special order status updated.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  setStatus(@Param('id', ParseIdPipe) id: number, @Body() input: SpecialOrderDecisionDto) {
    return this.specialOrders.setStatus(id, input);
  }
    @Patch(':id/reply')
  @Roles(Role.CUSTOMER)
  @ApiOperation({ summary: 'Accept or cancel a quoted special order request', description: 'Allowed roles: CUSTOMER.' })
  @ApiResponse({ status: 200, description: 'Special order status updated.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  reply(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number, @Body() input: SpecialOrderReplyDto) {
    return this.specialOrders.reply(user.userId, id, input);
  }
}
