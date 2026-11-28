import { Module } from '@nestjs/common';
import { GrandmaOfMonthController } from './grandma-of-month.controller';
import { GrandmaOfMonthService } from './grandma-of-month.service';

@Module({ controllers: [GrandmaOfMonthController], providers: [GrandmaOfMonthService] })
export class GrandmaOfMonthModule {}
