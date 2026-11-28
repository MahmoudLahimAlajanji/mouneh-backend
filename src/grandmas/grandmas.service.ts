import { Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '../generated/prisma/client';
import { PaginationDto } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class GrandmasService {
  constructor(private readonly prisma: PrismaService) {}

  list(query: PaginationDto) {
    const where = { role: Role.GRANDMA, isActive: true };
    return this.prisma.$transaction([
      this.prisma.user.findMany({
        where, skip: query.skip, take: query.limit, orderBy: { id: 'asc' },
        select: {
          id: true, fullName: true,
          profile: { select: { caption: true, avatarUrl: true } },
          _count: { select: { items: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]).then(([data, total]) => ({ data, total, page: query.page, limit: query.limit }));
  }

  async get(id: number) {
    const grandma = await this.prisma.user.findFirst({
      where: { id, role: Role.GRANDMA, isActive: true },
      select: {
        id: true, fullName: true,
        profile: {
          select: {
            caption: true, bio: true, avatarUrl: true,
            photos: { select: { id: true, avatarUrl: true }, orderBy: { id: 'asc' } },
          },
        },
        items: {
          orderBy: { id: 'asc' },
          select: { id: true, name: true, image: true, price: true, season: true, story: true, recipe: true },
        },
      },
    });
    if (!grandma) throw new NotFoundException('Grandma not found.');
    return grandma;
  }
}