import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../generated/prisma/client';
import { DepositDto } from './dto/deposit.dto';
import { TransactionsQueryDto } from './dto/transactions-query.dto';
import { WalletService } from './wallet.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

type AuthUser = { userId: number; role: Role };

@ApiTags('Wallet')
@ApiBearerAuth()
@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  // أي مستخدم مسجّل (زبون / جدّة / مدير): عرض المحفظة
  @Get()
  @ApiOperation({ summary: 'Get my wallet', description: 'Any authenticated user.' })
  @ApiResponse({ status: 200, description: 'The wallet and its balance.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  getMine(@CurrentUser() user: AuthUser) {
    return this.walletService.getMine(user.userId);
  }

  @Get('transactions')
  @ApiOperation({ summary: 'List my wallet transactions', description: 'Any authenticated user.' })
  @ApiResponse({ status: 200, description: 'Paginated list of transactions.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  transactions(@CurrentUser() user: AuthUser, @Query() query: TransactionsQueryDto) {
    return this.walletService.transactions(user.userId, query);
  }

  // الشحن للزبون فقط — محفظة الجدّة للعرض فقط
  @Post('deposit')
  @Roles(Role.CUSTOMER)
  @ApiOperation({ summary: 'Deposit money into my wallet', description: 'Allowed roles: CUSTOMER.' })
  @ApiResponse({ status: 201, description: 'Deposit recorded.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  deposit(@CurrentUser() user: AuthUser, @Body() dto: DepositDto) {
    return this.walletService.deposit(user.userId, dto);
  }
}