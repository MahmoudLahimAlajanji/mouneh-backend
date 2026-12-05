import {
  Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '../generated/prisma/client';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { ImageUploadPipe, UploadCleanupInterceptor, imageUploadOptions, uploadUrl, type UploadFile } from '../common/uploads';
import { BoxesService } from './boxes.service';
import { BoxQueryDto } from './dto/BoxItemDto.dto';
import { AuthIdentity, CurrentUser } from '../common/decorators/current-user.decorator';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CreateBoxFormDto, UpdateBoxFormDto } from './dto/CreateBoxFormDto.dto';

@ApiTags('Boxes')
@Controller('boxes')
export class BoxesController {
  constructor(private readonly boxes: BoxesService) {}

  @Get()
@Public()
list(@Query() query: BoxQueryDto) { return this.boxes.list(query); }

@Get('all')
@Roles(Role.ADMIN)
@ApiBearerAuth()
listAll(@Query() query: BoxQueryDto) { return this.boxes.list(query, true); }

@Get('mine')
@Roles(Role.GRANDMA)
@ApiBearerAuth()
mine(@CurrentUser() user: AuthIdentity) { return this.boxes.mine(user.userId); }

@Get('popular')
@Public()
popular(@Query() query: PaginationDto) { return this.boxes.popular(query); }

@Get(':id')
@Public()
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
@ApiConsumes('multipart/form-data')
@UseInterceptors(FileInterceptor('file', imageUploadOptions), UploadCleanupInterceptor)
create(
  @CurrentUser() user: AuthIdentity,
  @Body() dto: CreateBoxFormDto,
  @UploadedFile(new ImageUploadPipe()) file: UploadFile,
) {
  return this.boxes.create(user, { ...dto, imageUrl: uploadUrl(file, 'images') });
}

@Patch(':id')
@Roles(Role.ADMIN, Role.GRANDMA)
@ApiBearerAuth()
@ApiConsumes('multipart/form-data')
@UseInterceptors(FileInterceptor('file', imageUploadOptions), UploadCleanupInterceptor)
async update(
  @CurrentUser() user: AuthIdentity,
  @Param('id', ParseIdPipe) id: number,
  @Body() dto: UpdateBoxFormDto,
  @UploadedFile() file?: UploadFile,
) {
  const imageUrl = file ? uploadUrl(await new ImageUploadPipe().transform(file), 'images') : undefined;
  return this.boxes.update(user, id, { ...dto, ...(imageUrl ? { imageUrl } : {}) });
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
