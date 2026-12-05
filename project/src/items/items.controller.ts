import {
  Body, Controller, Delete, Get, HttpCode, Param, ParseIntPipe, Patch, Post, Query, UploadedFile, UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '../generated/prisma/client';
import { CurrentUser, type AuthIdentity } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { ImageUploadPipe, UploadCleanupInterceptor, imageUploadOptions, uploadUrl, type UploadFile } from '../common/uploads';
import { CreateItemDto,  ItemQueryDto, UpdateItemDto } from './dto/CreateItemDto.dto';
import { ItemsService } from './items.service';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CreateItemFormDto, UpdateItemFormDto } from './dto/CreateItemFormDto.dto';

@ApiTags('Items')
@Controller('items')
export class ItemsController {
  constructor(private readonly items: ItemsService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: 'List items (paginated, filterable, sortable)', description: 'Public - no token required.' })
  @ApiResponse({ status: 200, description: 'Paginated list of items.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  list(@Query() query: ItemQueryDto) { return this.items.list(query); }

  
  @Get('shippable')
  @Public()
  @ApiOperation({ summary: 'List internationally shippable items grouped by category', description: 'Public - no token required.' })
  @ApiResponse({ status: 200, description: 'Categories with their shippable items.' })
    shippable(@Query('grandMotherId', new ParseIntPipe({ optional: true })) grandMotherId?: number) {
    return this.items.shippable(grandMotherId);
  }
  
  @Get(':id')
  @Public()
  @ApiOperation({ summary: 'Get an item by id', description: 'Public - no token required.' })
  @ApiResponse({ status: 200, description: 'The item.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  get(@Param('id', ParseIdPipe) id: number) { return this.items.get(id); }

 @Post('image')
@Roles(Role.GRANDMA, Role.ADMIN)
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload an item image', description: 'Allowed roles: GRANDMA.' })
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
  @ApiResponse({ status: 201, description: 'Uploaded image URL to use when creating an item.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  image(@UploadedFile(new ImageUploadPipe()) file: UploadFile) { return this.items.image(file); }

  @Post()
  @Roles(Role.GRANDMA, Role.ADMIN)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions), UploadCleanupInterceptor)
  create(
    @CurrentUser() user: AuthIdentity,
    @Body() dto: CreateItemFormDto,
    @UploadedFile(new ImageUploadPipe()) file: UploadFile,
  ) {
    return this.items.create(user, { ...dto, image: uploadUrl(file, 'images') });
  }

  @Patch(':id')
  @Roles(Role.GRANDMA, Role.ADMIN)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', imageUploadOptions), UploadCleanupInterceptor)
  async update(
    @CurrentUser() user: AuthIdentity,
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: UpdateItemFormDto,
    @UploadedFile() file?: UploadFile,
  ) {
    const image = file ? uploadUrl(await new ImageUploadPipe().transform(file), 'images') : undefined;
    return this.items.update(user, id, { ...dto, ...(image ? { image } : {}) });
  }

 @Delete(':id')
@HttpCode(204)
@Roles(Role.GRANDMA, Role.ADMIN)
@ApiBearerAuth()
@ApiOperation({ summary: 'Delete an item', description: 'Allowed roles: GRANDMA, ADMIN.' })
@ApiResponse({ status: 204, description: 'Item deleted.' })
@ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
@ApiResponse({ status: 403, description: 'Role not allowed.' })
@ApiResponse({ status: 404, description: 'Resource not found.' })
remove(@CurrentUser() user: AuthIdentity, @Param('id', ParseIdPipe) id: number) {
  return this.items.remove(user , id);
}

  @Post('grandma/:grandmaId')
  @Roles(Role.ADMIN)
  createForGrandma(
    @CurrentUser() admin: AuthIdentity,
    @Param('grandmaId', ParseIdPipe) grandmaId: number,
    @Body() dto: CreateItemDto,
  ) {
    return this.items.createForGrandma(admin, grandmaId, dto);
  }

  @Patch('grandma/:grandmaId/:id')
  @Roles(Role.ADMIN)
  updateForGrandma(
    @CurrentUser() admin: AuthIdentity,
    @Param('grandmaId', ParseIdPipe) grandmaId: number,
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: UpdateItemDto,
  ) {
    return this.items.updateForGrandma(admin, grandmaId, id, dto);
  }

  @Delete('grandma/:grandmaId/:id')
  @HttpCode(204)
  @Roles(Role.ADMIN)
  removeForGrandma(
    @CurrentUser() admin: AuthIdentity,
    @Param('grandmaId', ParseIdPipe) grandmaId: number,
    @Param('id', ParseIdPipe) id: number,
  ) {
    return this.items.removeForGrandma(admin, grandmaId, id);
  }
}
