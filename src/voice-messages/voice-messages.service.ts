import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '../generated/prisma/client';
import { randomBytes } from 'node:crypto';
import type { AuthIdentity } from '../common/decorators/current-user.decorator';
import { uploadUrl, type UploadFile } from '../common/uploads';
import { PrismaService } from '../prisma/prisma.service';
import { CreateVoiceMessageDto } from './dto/voice-message.dto';

@Injectable()
export class VoiceMessagesService {
  constructor(private readonly prisma: PrismaService) {}

  async create(user: AuthIdentity, dto: CreateVoiceMessageDto, file: UploadFile) {
  const grandmaId = user.role === Role.GRANDMA ? user.userId : dto.grandmaId;
  if (user.role === Role.GRANDMA && dto.grandmaId != null && dto.grandmaId !== user.userId) {
    throw new ForbiddenException('Makers can upload messages only in their own name');
  }
  if (grandmaId != null) {
    const grandma = await this.prisma.user.findFirst({
      where: { id: grandmaId, role: Role.GRANDMA, isActive: true }, select: { id: true },
    });
    if (!grandma) throw new NotFoundException('Active maker not found');
  }
  const message = await this.prisma.voiceMessage.create({
    data: {
      grandmaId,
      title: dto.title,
      durationSec: dto.durationSec,
      audioUrl: uploadUrl(file, 'voices'),
      qrToken: randomBytes(24).toString('base64url'),
    },
  });
  return { ...message, qrUrl: `/api/voice-messages/qr/${message.qrToken}` };
}

 scan(token: string) {
  if (!/^[a-zA-Z0-9_-]{32}$/.test(token)) throw new NotFoundException('Voice message not found');
  return this.prisma.voiceMessage.update({
    where: { qrToken: token },
    data: { scanCount: { increment: 1 } },
    select: {
      id: true, grandmaId: true, title: true, audioUrl: true, durationSec: true, scanCount: true, createdAt: true,
      boxes: { select: { id: true, name: true } },
    },
  });
}
  list(user: AuthIdentity) {
    return this.prisma.voiceMessage.findMany({
      where: user.role === Role.ADMIN ? {} : { grandmaId: user.userId },
      orderBy: { id: 'desc' },
      select: {
        id: true, grandmaId: true, title: true, audioUrl: true, durationSec: true,
        qrToken: true, scanCount: true, createdAt: true,
        boxes: { select: { id: true, name: true } },
      },
    });
  }
}
