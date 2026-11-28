import { Body, Controller, Get, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '../generated/prisma/client';
import { CurrentUser, type AuthIdentity } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UploadCleanupInterceptor, type UploadFile, VoiceUploadPipe, voiceUploadOptions } from '../common/uploads';
import { CreateVoiceMessageDto } from './dto/voice-message.dto';
import { VoiceMessagesService } from './voice-messages.service';

@Controller('voice-messages')
export class VoiceMessagesController {
  constructor(private readonly voices: VoiceMessagesService) {}

  @Get('qr/:token')
  @Public()
  scan(@Param('token') token: string) { return this.voices.scan(token); }

    @Get()
  @Roles(Role.GRANDMA, Role.ADMIN)
  list(@CurrentUser() user: AuthIdentity) { return this.voices.list(user); }

  
  @Post()
  @Roles(Role.GRANDMA, Role.ADMIN)
  @UseInterceptors(FileInterceptor('file', voiceUploadOptions), UploadCleanupInterceptor)
  create(@CurrentUser() user: AuthIdentity, @Body() dto: CreateVoiceMessageDto, @UploadedFile(new VoiceUploadPipe()) file: UploadFile) {
    return this.voices.create(user, dto, file);
  }
}
