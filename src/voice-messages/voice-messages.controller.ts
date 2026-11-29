import { Body, Controller, Get, Param, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Role } from '../generated/prisma/client';
import { CurrentUser, type AuthIdentity } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { UploadCleanupInterceptor, type UploadFile, VoiceUploadPipe, voiceUploadOptions } from '../common/uploads';
import { CreateVoiceMessageDto } from './dto/voice-message.dto';
import { VoiceMessagesService } from './voice-messages.service';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';

@ApiTags('Voice Messages')
@Controller('voice-messages')
export class VoiceMessagesController {
  constructor(private readonly voices: VoiceMessagesService) {}

  @Get('qr/:token')
  @Public()
  @ApiOperation({ summary: 'Resolve a voice message from a QR token', description: 'Public - no token required.' })
  @ApiResponse({ status: 200, description: 'The voice message.' })
  @ApiResponse({ status: 404, description: 'Resource not found.' })
  scan(@Param('token') token: string) { return this.voices.scan(token); }

    @Get()
  @Roles(Role.GRANDMA, Role.ADMIN)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List voice messages', description: 'Allowed roles: GRANDMA, ADMIN.' })
  @ApiResponse({ status: 200, description: 'Voice messages of the grandma (all for admins).' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  list(@CurrentUser() user: AuthIdentity) { return this.voices.list(user); }

  
  @Post()
  @Roles(Role.GRANDMA, Role.ADMIN)
  @UseInterceptors(FileInterceptor('file', voiceUploadOptions), UploadCleanupInterceptor)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Upload a voice message', description: 'Allowed roles: GRANDMA, ADMIN.' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['file', 'title', 'durationSec'],
      properties: {
        file: { type: 'string', format: 'binary', description: 'Audio file (mp3, mpeg, wav, ogg, mp4 or m4a), max 10 MB.' },
        title: { type: 'string', example: 'A message from Um Ahmad', maxLength: 120 },
        durationSec: { type: 'integer', example: 45, description: 'Audio duration in seconds.' },
        grandmaId: { type: 'integer', example: 3, description: 'Admin only: the grandma this message belongs to.' },
      },
    },
  })
  @ApiResponse({ status: 201, description: 'Voice message created.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 401, description: 'Missing or invalid access token.' })
  @ApiResponse({ status: 403, description: 'Role not allowed.' })
  create(@CurrentUser() user: AuthIdentity, @Body() dto: CreateVoiceMessageDto, @UploadedFile(new VoiceUploadPipe()) file: UploadFile) {
    return this.voices.create(user, dto, file);
  }
}
