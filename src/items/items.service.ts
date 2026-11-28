import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import type { Cache } from 'cache-manager';
import { catalogKeys, invalidateCatalog } from '../common/catalog/cache';
import { requireUploadedImage, uploadUrl, type UploadFile } from '../common/uploads';
import { PrismaService } from '../prisma/prisma.service';
import { CreateItemDto, ItemQueryDto, UpdateItemDto } from './dto/item.dto';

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

  async remove(userId: number, id: number): Promise<void> {
  try {
    await this.prisma.item.delete({ where: { id, grandMotherId: userId } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw new ConflictException('Item is used by a box, order, subscription or special order. Set stockQuantity to 0 instead of deleting it.');
    }
    throw error;
  }
  await invalidateCatalog(this.cache, catalogKeys);
}
}
