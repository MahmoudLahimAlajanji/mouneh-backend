import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma, Role } from '../generated/prisma/client';
import type { Cache } from 'cache-manager';
import { boxesKey, catalogKeys, grandmaOfMonthKey, invalidateCatalog } from '../common/catalog/cache';
import { requireUploadedImage, uploadUrl, type UploadFile } from '../common/uploads';
import { PrismaService } from '../prisma/prisma.service';
import { CreateItemDto, ItemQueryDto, UpdateItemDto } from './dto/item.dto';
import { AuthIdentity } from '../common/decorators/current-user.decorator';

@Injectable()
export class ItemsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  async list(query: ItemQueryDto) {
    const { page, limit, skip, categoryId, season, grandMotherId, search, sortBy, sortOrder } = query;
    const where: Prisma.ItemWhereInput = {
      categoryId, season, grandMotherId,
      name: search ? { contains: search, mode: 'insensitive' } : undefined,
    };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.item.findMany({ where, skip, take: limit, orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }] }),
      this.prisma.item.count({ where }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    return { data, total, page, limit };
  }

  get(id: number) { return this.prisma.item.findUniqueOrThrow({ where: { id } }); }

  image(file: UploadFile) { return { image: uploadUrl(file, 'images') }; }

  async create(userId: number, dto: CreateItemDto) {
    await requireUploadedImage(dto.image);
    const item = await this.prisma.item.create({ data: { ...dto, grandMotherId: userId } });
    await invalidateCatalog(this.cache, catalogKeys);
    return item;
  }

  async update(userId: number, id: number, dto: UpdateItemDto) {
    if (dto.image !== undefined) await requireUploadedImage(dto.image);
    const item = await this.prisma.item.update({ where: { id, grandMotherId: userId }, data: dto });
    await invalidateCatalog(this.cache, catalogKeys);
    return item;
  }

  async remove(user: AuthIdentity, id: number): Promise<void> {
  const isAdmin = user.role === Role.ADMIN;
  try {
    await this.prisma.$transaction(async (tx) => {
      const item = await tx.item.findFirst({
        where: { id, ...(isAdmin ? {} : { grandMotherId: user.userId }) }, select: { id: true },
      });
      if (!item) throw new NotFoundException('Item not found.');
      const open = await tx.orderItem.count({
        where: {
          order: { status: { in: [OrderStatus.PENDING, OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.SHIPPED] } },
          OR: [{ itemId: id }, { box: { boxItems: { some: { itemId: id } } } }],
        },
      });
      if (open) throw new ConflictException('Item is part of open orders.');
      if (isAdmin) {
        await tx.boxItem.deleteMany({ where: { itemId: id } });
        await tx.box.updateMany({ where: { boxItems: { none: {} } }, data: { isAvailable: false } });
      }
      await tx.item.delete({ where: { id } });
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw new ConflictException('Item is used by a box, order, subscription or special order. Set stockQuantity to 0 instead of deleting it.');
    }
    throw error;
  }
  await invalidateCatalog(this.cache, [...catalogKeys, boxesKey, grandmaOfMonthKey]);
}
}