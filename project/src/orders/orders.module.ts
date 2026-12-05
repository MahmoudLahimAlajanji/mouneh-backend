import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { OrdersController } from './orders.controller';
import { OrdersService } from './orders.service';
import { OrdersExpiryService } from './orders-expiry.service';
@Module({
  imports: [NotificationsModule],
  controllers: [OrdersController],
  providers: [OrdersService,OrdersExpiryService],
  exports: [OrdersService],
})
export class OrdersModule {}
