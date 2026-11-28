import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../generated/prisma/client';
import { DepositDto } from './dto/deposit.dto';
import { TransactionsQueryDto } from './dto/transactions-query.dto';
import { WalletService } from './wallet.service';

type AuthUser = { userId: number; role: Role };

@Controller('wallet')
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  // أي مستخدم مسجّل (زبون / جدّة / مدير): عرض المحفظة
  @Get()
  getMine(@CurrentUser() user: AuthUser) {
    return this.walletService.getMine(user.userId);
  }

  @Get('transactions')
  transactions(@CurrentUser() user: AuthUser, @Query() query: TransactionsQueryDto) {
    return this.walletService.transactions(user.userId, query);
  }

  // الشحن للزبون فقط — محفظة الجدّة للعرض فقط
  @Post('deposit')
  @Roles(Role.CUSTOMER)
  deposit(@CurrentUser() user: AuthUser, @Body() dto: DepositDto) {
    return this.walletService.deposit(user.userId, dto);
  }
}