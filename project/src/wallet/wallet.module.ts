import { Module } from '@nestjs/common';
import { WalletController } from './wallet.controller';
import { WalletService } from './wallet.service';

@Module({
  controllers: [WalletController],
  providers: [WalletService],
  exports: [WalletService], // موديول الطلبات سيحتاجه لاحقاً (دفع بالمحفظة، العمولة)
})
export class WalletModule {}