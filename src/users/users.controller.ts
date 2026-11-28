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

type AuthUser = { userId: number; role: Role };

@Controller('users/me')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  getMe(@CurrentUser() user: AuthUser) {
    return this.usersService.getMe(user.userId);
  }

  @Patch('profile')
  updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateProfile(user.userId, dto);
  }

 @Post('profile/avatar')
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file', imageUploadOptions), UploadCleanupInterceptor)
  uploadAvatar(@CurrentUser() user: AuthUser, @UploadedFile(new ImageUploadPipe()) file: UploadFile) {
    return this.usersService.uploadAvatar(user.userId, file);
  }

  // ---------- صور الجدّة ----------

  @Get('profile/photos')
  @Roles(Role.GRANDMA)
  listPhotos(@CurrentUser() user: AuthUser) {
    return this.usersService.listPhotos(user.userId);
  }

  @Post('profile/photos')
  @Roles(Role.GRANDMA)
  @UseInterceptors(FileInterceptor('file', imageUploadOptions), UploadCleanupInterceptor)
  addPhoto(@CurrentUser() user: AuthUser, @UploadedFile(new ImageUploadPipe()) file: UploadFile) {
    return this.usersService.addPhoto(user.userId, file);
  }

  @Delete('profile/photos/:id')
  @Roles(Role.GRANDMA)
  @HttpCode(204)
  removePhoto(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.usersService.removePhoto(user.userId, id);
  }
  // ---------- عناوين التوصيل ----------

  @Get('addresses')
  listAddresses(@CurrentUser() user: AuthUser) {
    return this.usersService.listAddresses(user.userId);
  }

  @Get('addresses/:id')
  getAddress(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.usersService.getAddress(user.userId, id);
  }

  @Post('addresses')
  createAddress(@CurrentUser() user: AuthUser, @Body() dto: CreateAddressDto) {
    return this.usersService.createAddress(user.userId, dto);
  }

  @Patch('addresses/:id')
  updateAddress(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseIdPipe) id: number,
    @Body() dto: UpdateAddressDto,
  ) {
    return this.usersService.updateAddress(user.userId, id, dto);
  }

  @Delete('addresses/:id')
  @HttpCode(204)
  deleteAddress(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.usersService.deleteAddress(user.userId, id);
  }
}