import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '../generated/prisma/client';
import type { Cache } from 'cache-manager';
import { catalogCache, grandmaOfMonthKey, invalidateCatalog } from '../common/catalog/cache';
import { requireUploadedImage } from '../common/uploads';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGrandmaOfMonthDto, GrandmaOfMonthQueryDto, UpdateGrandmaOfMonthDto } from './dto/grandma-of-month.dto';

const publicProfile = {
  grandma: { select: { id: true, fullName: true } },
  bestBox: { select: { id: true, name: true, imageUrl: true, season: true, totalPrice: true, isAvailable: true } },
} satisfies Prisma.GrandmaOfMonthInclude;

@Injectable()
export class GrandmaOfMonthService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  list(query: GrandmaOfMonthQueryDto) {
    const { page, limit, skip, categoryId, season, grandMotherId, search, sortBy, sortOrder } = query;
    const now = new Date();
    const month = query.month ?? now.getUTCMonth() + 1;
    const year = query.year ?? now.getUTCFullYear();
    const where: Prisma.GrandmaOfMonthWhereInput = {
      month,
      year,
      grandmaId: grandMotherId,
      grandma: {
        role: Role.GRANDMA,
        isActive: true,
        fullName: search ? { contains: search, mode: 'insensitive' } : undefined,
      },
      OR: season ? [
        { bestBox: { is: { season, isAvailable: true } } },
        { grandma: { items: { some: { season, categoryId } } } },
      ] : undefined,
    };
    return catalogCache(this.cache, grandmaOfMonthKey, { ...query, month, year }, async () => {
      const [profiles, total] = await this.prisma.$transaction([
        this.prisma.grandmaOfMonth.findMany({
          where,
          skip,
          take: limit,
          orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }],
          include: publicProfile,
        }),
        this.prisma.grandmaOfMonth.count({ where }),
      ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
      const data = profiles.map((profile) => {
        const box = profile.bestBox;
        return {
          ...profile,
          bestBoxId: box?.isAvailable ? box.id : null,
          bestBox: box?.isAvailable ? { ...box, totalPrice: box.totalPrice.toString() } : null,
        };
      });
      return { data, total, page, limit };
    });
  }

  private async requireGrandma(tx: Prisma.TransactionClient, id: number) {
    const grandma = await tx.user.findUnique({ where: { id, role: Role.GRANDMA, isActive: true }, select: { id: true } });
    if (!grandma) throw new NotFoundException('Active maker not found');
  }

  async create(dto: CreateGrandmaOfMonthDto) {
    if (dto.avatarUrl != null) await requireUploadedImage(dto.avatarUrl);
    const result = await this.prisma.$transaction(async (tx) => {
      await this.requireGrandma(tx, dto.grandmaId);
      return tx.grandmaOfMonth.create({ data: dto, include: publicProfile });
    });
    await invalidateCatalog(this.cache, [grandmaOfMonthKey]);
    return result;
  }

  async update(id: number, dto: UpdateGrandmaOfMonthDto) {
    if (dto.avatarUrl != null) await requireUploadedImage(dto.avatarUrl);
    const result = await this.prisma.$transaction(async (tx) => {
      if (dto.grandmaId !== undefined) await this.requireGrandma(tx, dto.grandmaId);
      return tx.grandmaOfMonth.update({ where: { id }, data: dto, include: publicProfile });
    });
    await invalidateCatalog(this.cache, [grandmaOfMonthKey]);
    return result;
  }

  async remove(id: number): Promise<void> {
    await this.prisma.grandmaOfMonth.delete({ where: { id } });
    await invalidateCatalog(this.cache, [grandmaOfMonthKey]);
  }
  
}