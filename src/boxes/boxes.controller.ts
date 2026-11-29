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
import { AuthIdentity, CurrentUser } from '../common/decorators/current-user.decorator';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Boxes')
@Controller('boxes')
export class BoxesController {
  constructor(private readonly boxes: BoxesService) {}

 @Get('mine')
@Roles(Role.GRANDMA)
@ApiBearerAuth()
@ApiOperation({ summary: 'List the boxes of the authenticated grandma', description: 'Allowed roles: GRANDMA.' })
@ApiResponse({ status: 200, description: 'Boxes owned by the current grandma.' })
@ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
@ApiResponse({ status: 403, description: 'Role not allowed.' })
mine(@CurrentUser() user: AuthIdentity) { return this.boxes.mine(user.userId); }

@Get(':id')
@Public()
@ApiOperation({ summary: 'Get a box by id', description: 'Public - no token required.' })
@ApiResponse({ status: 200, description: 'The box with its items.' })
@ApiResponse({ status: 404, description: 'Resource not found.' })
get(@Param('id', ParseIdPipe) id: number) { return this.boxes.get(id); }

@Post('image')
@Roles(Role.ADMIN, Role.GRANDMA)
@UseInterceptors(FileInterceptor('file', imageUploadOptions))
@ApiBearerAuth()
@ApiOperation({ summary: 'Upload a box image', description: 'Allowed roles: ADMIN, GRANDMA.' })
@ApiConsumes('multipart/form-data')
@ApiBody({
  schema: {
    type: 'object',
    required: ['file'],
    properties: {
      file: { type: 'string', format: 'binary', description: 'Image file (jpg, jpeg, png or webp), max 2 MB.' },
    },
  },
})
@ApiResponse({ status: 201, description: 'Uploaded image URL to use when creating a box.' })
@ApiResponse({ status: 400, description: 'Validation failed.' })
@ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
@ApiResponse({ status: 403, description: 'Role not allowed.' })
image(@UploadedFile(new ImageUploadPipe()) file: UploadFile) { return this.boxes.image(file); }

@Post()
@Roles(Role.ADMIN, Role.GRANDMA)
@ApiBearerAuth()
@ApiOperation({ summary: 'Create a box', description: 'Allowed roles: ADMIN, GRANDMA.' })
@ApiResponse({ status: 201, description: 'Box created.' })
@ApiResponse({ status: 400, description: 'Validation failed.' })
@ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
@ApiResponse({ status: 403, description: 'Role not allowed.' })
create(@CurrentUser() user: AuthIdentity, @Body() dto: CreateBoxDto) { return this.boxes.create(user, dto); }

@Patch(':id')
@Roles(Role.ADMIN, Role.GRANDMA)
@ApiBearerAuth()
@ApiOperation({ summary: 'Update a box', description: 'Allowed roles: ADMIN, GRANDMA.' })
@ApiResponse({ status: 200, description: 'Box updated.' })
@ApiResponse({ status: 400, description: 'Validation failed.' })
@ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
@ApiResponse({ status: 403, description: 'Role not allowed.' })
@ApiResponse({ status: 404, description: 'Resource not found.' })
update(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number, @Body() dto: UpdateBoxDto) {
  return this.boxes.update(user, id, dto);
}

@Delete(':id')
@HttpCode(204)
@Roles(Role.ADMIN, Role.GRANDMA)
@ApiBearerAuth()
@ApiOperation({ summary: 'Delete a box', description: 'Allowed roles: ADMIN, GRANDMA.' })
@ApiResponse({ status: 204, description: 'Box deleted.' })
@ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
@ApiResponse({ status: 403, description: 'Role not allowed.' })
@ApiResponse({ status: 404, description: 'Resource not found.' })
remove(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) { return this.boxes.remove(user, id); }
}
