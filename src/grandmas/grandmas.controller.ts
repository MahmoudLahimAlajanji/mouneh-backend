import { Controller, Get, Param, Query } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { PaginationDto } from '../common/dto/pagination.dto';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { GrandmasService } from './grandmas.service';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Grandmas')
@Controller('grandmas')
export class GrandmasController {
  constructor(private readonly grandmas: GrandmasService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'List grandmas (paginated)', description: 'Public - no token required.' })
  @ApiResponse({ status: 200, description: 'Paginated list of grandmas.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  list(@Query() query: PaginationDto) { return this.grandmas.list(query); }

    @Get('popular')
  @Public()
  popular(@Query() query: PaginationDto) { return this.grandmas.popular(query); }
  
  @Get('shippable')
  @Public()
 shippable() { return this.grandmas.shippable(); }

  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Get a grandma by id', description: 'Public - no token required.' })
  @ApiResponse({ status: 200, description: 'The grandma profile.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  get(@Param('id', ParseIdPipe) id: number) { return this.grandmas.get(id); }
}