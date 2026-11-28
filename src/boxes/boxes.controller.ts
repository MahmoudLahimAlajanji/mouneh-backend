import {
  Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '../generated/prisma/client';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { ImageUploadPipe, imageUploadOptions, type UploadFile } from '../common/uploads';
import { BoxesService } from './boxes.service';
import { BoxQueryDto, CreateBoxDto, UpdateBoxDto } from './dto/box.dto';

@Controller('boxes')
export class BoxesController {
  constructor(private readonly boxes: BoxesService) {}

  @Get()
  @Public()
  list(@Query() query: BoxQueryDto) { return this.boxes.list(query); }

  @Get(':id')
  @Public()
  get(@Param('id', ParseIdPipe) id: number) { return this.boxes.get(id); }

  @Post('image')
  @Roles(Role.ADMIN)
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  image(@UploadedFile(new ImageUploadPipe()) file: UploadFile) { return this.boxes.image(file); }

  @Post()
  @Roles(Role.ADMIN)
  create(@Body() dto: CreateBoxDto) { return this.boxes.create(dto); }

  @Patch(':id')
  @Roles(Role.ADMIN)
  update(@Param('id', ParseIdPipe) id: number, @Body() dto: UpdateBoxDto) {
    return this.boxes.update(id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Role.ADMIN)
  remove(@Param('id', ParseIdPipe) id: number) { return this.boxes.remove(id); }
}
