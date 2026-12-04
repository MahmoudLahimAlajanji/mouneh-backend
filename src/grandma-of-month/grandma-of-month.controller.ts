import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { Role } from '../generated/prisma/client';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { CreateGrandmaOfMonthDto, GrandmaOfMonthQueryDto, UpdateGrandmaOfMonthDto } from './dto/grandma-of-month.dto';
import { GrandmaOfMonthService } from './grandma-of-month.service';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Grandma of the Month')
@Controller('grandma-of-month')
export class GrandmaOfMonthController {
  constructor(private readonly grandmas: GrandmaOfMonthService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'List grandma-of-the-month profiles', description: 'Public - no token required.' })
  @ApiResponse({ status: 200, description: 'Paginated list of profiles.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  list(@Query() query: GrandmaOfMonthQueryDto) { return this.grandmas.list(query); }

  
  @Post()
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a grandma-of-the-month profile', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 201, description: 'Profile created.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  create(@Body() dto: CreateGrandmaOfMonthDto) { return this.grandmas.create(dto); }

  @Patch(':id')
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update a grandma-of-the-month profile', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 200, description: 'Profile updated.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  update(@Param('id', ParseIdPipe) id: number, @Body() dto: UpdateGrandmaOfMonthDto) { return this.grandmas.update(id, dto); }

  @Delete(':id')
  @HttpCode(204)
  @Roles(Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Delete a grandma-of-the-month profile', description: 'Allowed roles: ADMIN.' })
  @ApiResponse({ status: 204, description: 'Profile deleted.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  remove(@Param('id', ParseIdPipe) id: number) { return this.grandmas.remove(id); }
}
