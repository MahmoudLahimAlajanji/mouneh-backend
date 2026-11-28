import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { SpecialOrdersController } from './special-orders.controller';
import { SpecialOrdersService } from './special-orders.service';

@Module({ imports: [NotificationsModule], controllers: [SpecialOrdersController], providers: [SpecialOrdersService] })
export class SpecialOrdersModule {}
