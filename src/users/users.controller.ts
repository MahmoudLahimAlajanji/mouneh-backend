import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../generated/prisma/client';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';
import { imageUploadOptions, ImageUploadPipe, UploadCleanupInterceptor, UploadFile } from '../common/uploads';
import { ParseIdPipe } from '../common/pipes/parse-id.pipe';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { AddressResponseDto, UserProfileResponseDto } from './dto/users-response.dto';

type AuthUser = { userId: number; role: Role };

@ApiTags('Users (Me)')
@ApiBearerAuth()
@Controller('users/me')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @ApiOperation({ summary: 'Get my account and profile', description: 'Any authenticated user.' })
  @ApiResponse({ status: 200, description: 'The authenticated user with profile.', type: UserProfileResponseDto })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  getMe(@CurrentUser() user: AuthUser) {
    return this.usersService.getMe(user.userId);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update my profile', description: 'Any authenticated user.' })
  @ApiResponse({ status: 200, description: 'Updated account and profile.', type: UserProfileResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.userId, dto);
  }

 @Post('profile/avatar')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file', imageUploadOptions), UploadCleanupInterceptor)
  @ApiOperation({ summary: 'Upload my avatar image', description: 'Any authenticated user.' })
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
  @ApiResponse({ status: 200, description: 'The new avatar URL.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  uploadAvatar(@CurrentUser() user: AuthUser, @UploadedFile(new ImageUploadPipe()) file: UploadFile) {
    return this.usersService.uploadAvatar(user.userId, file);
  }

  // ---------- صور الجدّة ----------

  @Get('profile/photos')
  @Roles(Role.GRANDMA)
  @ApiOperation({ summary: 'List my gallery photos', description: 'Allowed roles: GRANDMA.' })
  @ApiResponse({ status: 200, description: 'Grandma gallery photos.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  listPhotos(@CurrentUser() user: AuthUser) {
    return this.usersService.listPhotos(user.userId);
  }

  @Post('profile/photos')
  @Roles(Role.GRANDMA)
  @UseInterceptors(FileInterceptor('file', imageUploadOptions), UploadCleanupInterceptor)
  @ApiOperation({ summary: 'Add a gallery photo', description: 'Allowed roles: GRANDMA.' })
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
  @ApiResponse({ status: 201, description: 'Photo added.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  addPhoto(@CurrentUser() user: AuthUser, @UploadedFile(new ImageUploadPipe()) file: UploadFile) {
    return this.usersService.addPhoto(user.userId, file);
  }

  @Delete('profile/photos/:id')
  @Roles(Role.GRANDMA)
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a gallery photo', description: 'Allowed roles: GRANDMA.' })
  @ApiResponse({ status: 204, description: 'Photo deleted.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  removePhoto(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.usersService.removePhoto(user.userId, id);
  }
  // ---------- عناوين التوصيل ----------

  @Get('addresses')
  @ApiOperation({ summary: 'List my delivery addresses', description: 'Any authenticated user.' })
  @ApiResponse({ status: 200, description: 'Delivery addresses.', type: [AddressResponseDto] })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  listAddresses(@CurrentUser() user: AuthUser) {
    return this.usersService.listAddresses(user.userId);
  }

  @Get('addresses/:id')
  @ApiOperation({ summary: 'Get a delivery address by id', description: 'Any authenticated user.' })
  @ApiResponse({ status: 200, description: 'The delivery address.', type: AddressResponseDto })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  getAddress(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.usersService.getAddress(user.userId, id);
  }

  @Post('addresses')
  @ApiOperation({ summary: 'Create a delivery address', description: 'Any authenticated user.' })
  @ApiResponse({ status: 201, description: 'Address created.', type: AddressResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  createAddress(@CurrentUser() user: AuthUser, @Body() dto: CreateAddressDto) {
    return this.usersService.createAddress(user.userId, dto);
  }

  @Patch('addresses/:id')
  @ApiOperation({ summary: 'Update a delivery address', description: 'Any authenticated user.' })
  @ApiResponse({ status: 200, description: 'Address updated.', type: AddressResponseDto })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  updateAddress(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.usersService.updateAddress(user.userId, id, dto);
  }

  @Delete('addresses/:id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Delete a delivery address', description: 'Any authenticated user.' })
  @ApiResponse({ status: 204, description: 'Address deleted.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  deleteAddress(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.usersService.deleteAddress(user.userId, id);
  }
}