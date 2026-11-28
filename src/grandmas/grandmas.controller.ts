import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { GrandmasService } from './grandmas.service';

@Controller('grandmas')
export class GrandmasController {
  constructor(private readonly grandmas: GrandmasService) {}

  @Get()
  @Public()
  list(@Query() query: PaginationDto) { return this.grandmas.list(query); }

  @Get(':id')
  @Public()
  get(@Param('id', ParseIdPipe) id: number) { return this.grandmas.get(id); }
}