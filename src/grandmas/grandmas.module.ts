import { Module } from '@nestjs/common';
import { GrandmasController } from './grandmas.controller';
import { GrandmasService } from './grandmas.service';

@Module({ controllers: [GrandmasController], providers: [GrandmasService] })
export class GrandmasModule {}