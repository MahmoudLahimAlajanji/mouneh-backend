import {
  Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '../generated/prisma/client';
import { CurrentUser, type AuthIdentity } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { ImageUploadPipe, imageUploadOptions, type UploadFile } from '../common/uploads';
import { CreateItemDto, ItemQueryDto, UpdateItemDto } from './dto/item.dto';
import { ItemsService } from './items.service';

@Controller('items')
export class ItemsController {
  constructor(private readonly items: ItemsService) {}

  @Get()
  @Public()
  list(@Query() query: ItemQueryDto) { return this.items.list(query); }

  @Get(':id')
  @Public()
  get(@Param('id', ParseIdPipe) id: number) { return this.items.get(id); }

  @Post('image')
  @Roles(Role.GRANDMA)
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  image(@UploadedFile(new ImageUploadPipe()) file: UploadFile) { return this.items.image(file); }

  @Post()
  @Roles(Role.GRANDMA)
  create(@CurrentUser() user: AuthIdentity, @Body() dto: CreateItemDto) {
    return this.items.create(user.userId, dto);
  }

  @Patch(':id')
  @Roles(Role.GRANDMA)
  update(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number, @Body() dto: UpdateItemDto) {
    return this.items.update(user.userId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Role.GRANDMA)
  remove(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
    return this.items.remove(user.userId, id);
  }
}
