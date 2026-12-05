import { Module } from '@nestjs/common';
import { SubscriptionBillingService } from './subscription-billing.service';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AdminSubscriptionsController } from './admin-subscriptions.controller';
import { OrdersModule } from '../orders/orders.module';

@Module({
  imports: [NotificationsModule,OrdersModule],
  controllers: [SubscriptionsController, AdminSubscriptionsController],
  providers: [SubscriptionsService, SubscriptionBillingService],
})
export class SubscriptionsModule {}