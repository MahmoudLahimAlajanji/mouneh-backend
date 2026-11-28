import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Role } from '../generated/prisma/client';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { CreateGrandmaOfMonthDto, GrandmaOfMonthQueryDto, UpdateGrandmaOfMonthDto } from './dto/grandma-of-month.dto';
import { GrandmaOfMonthService } from './grandma-of-month.service';

@Controller('grandma-of-month')
export class GrandmaOfMonthController {
  constructor(private readonly grandmas: GrandmaOfMonthService) {}

  @Get()
  @Public()
  list(@Query() query: GrandmaOfMonthQueryDto) { return this.grandmas.list(query); }

  @Post()
  @Roles(Role.ADMIN)
  create(@Body() dto: CreateGrandmaOfMonthDto) { return this.grandmas.create(dto); }

  @Patch(':id')
  @Roles(Role.ADMIN)
  update(@Param('id', ParseIdPipe) id: number, @Body() dto: UpdateGrandmaOfMonthDto) { return this.grandmas.update(id, dto); }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Role.ADMIN)
  remove(@Param('id', ParseIdPipe) id: number) { return this.grandmas.remove(id); }
}
