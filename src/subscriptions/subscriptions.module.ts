import { Module } from '@nestjs/common';
import { OrdersModule } from '../orders/orders.module';
import { SubscriptionBillingService } from './subscription-billing.service';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminSubscriptionsController } from './admin-subscriptions.controller';

@Module({
  imports: [OrdersModule,NotificationsModule],
  controllers: [SubscriptionsController,AdminSubscriptionsController],
  providers: [SubscriptionsService, SubscriptionBillingService],
})
export class SubscriptionsModule {}