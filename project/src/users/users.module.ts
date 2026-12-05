import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { UsersAdminController } from './users-admin.controller';

@Module({
  controllers: [UsersController,UsersAdminController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}