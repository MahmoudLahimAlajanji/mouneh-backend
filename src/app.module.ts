import { BullModule } from '@nestjs/bullmq';
import { CacheModule } from '@nestjs/cache-manager';
import { Logger, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { createKeyv } from '@keyv/redis';
import { AuthModule } from './auth/auth.module';
import { BoxesModule } from './boxes/boxes.module';
import { CategoriesModule } from './categories/categories.module';
import { PrismaExceptionFilter } from './common/filters/prisma-exception.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { environmentSchema } from './config';
import { GrandmaOfMonthModule } from './grandma-of-month/grandma-of-month.module';
import { ItemsModule } from './items/items.module';
import { NotificationsModule } from './notifications/notifications.module';
import { OrdersModule } from './orders/orders.module';
import { PrismaModule } from './prisma/prisma.module';
import { SpecialOrdersModule } from './special-orders/special-orders.module';
import { SubscriptionsModule } from './subscriptions/subscriptions.module';
import { UsersModule } from './users/users.module';
import { VoiceMessagesModule } from './voice-messages/voice-messages.module';
import { WalletModule } from './wallet/wallet.module';
import { GrandmasModule } from './grandmas/grandmas.module';
import { AdminStatsModule } from './admin-stats/admin-stats.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validationSchema: environmentSchema}),
    PrismaModule,
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    CacheModule.registerAsync({
      isGlobal: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const store = createKeyv(config.getOrThrow<string>('REDIS_URL'), { namespace: 'namliyeh' });
        store.on('error', () => Logger.warn('Redis cache operation failed', 'Cache'));
        return { stores: [store], ttl: 60_000 };
      },
    }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const url = new URL(config.getOrThrow<string>('REDIS_URL'));
        return {
          connection: {
            host: url.hostname.replace(/^\[|\]$/g, ''),
            port: Number(url.port || 6379),
            db: Number(url.pathname.slice(1) || 0),
            username: url.username ? decodeURIComponent(url.username) : undefined,
            password: url.password ? decodeURIComponent(url.password) : undefined,
            tls: url.protocol === 'rediss:' ? {} : undefined,
            maxRetriesPerRequest: null,
          },
        };
      },
    }),
    AuthModule, UsersModule, CategoriesModule, ItemsModule, BoxesModule, GrandmaOfMonthModule,
    VoiceMessagesModule, WalletModule, OrdersModule, SubscriptionsModule, SpecialOrdersModule,
    NotificationsModule,AdminStatsModule,GrandmasModule
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_FILTER, useClass: PrismaExceptionFilter },
  ],
})
export class AppModule {}
