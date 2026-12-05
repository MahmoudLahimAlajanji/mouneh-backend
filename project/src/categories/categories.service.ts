import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client';
import type { Cache } from 'cache-manager';
import { catalogCache, catalogKeys, categoriesKey, invalidateCatalog } from '../common/catalog/cache';
import { PrismaService } from '../prisma/prisma.service';
import { CategoryQueryDto, CreateCategoryDto, UpdateCategoryDto } from './dto/category.dto';

@Injectable()
export class CategoriesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  list(query: CategoryQueryDto) {
    const { page, limit, skip, categoryId, season, grandMotherId, search, sortBy, sortOrder } = query;
    const where: Prisma.CategoryWhereInput = {
      id: categoryId,
      type: search ? { contains: search, mode: 'insensitive' } : undefined,
      items: season || grandMotherId ? { some: { season, grandMotherId } } : undefined,
    };
    return catalogCache(this.cache, categoriesKey, query, async () => {
      const [data, total] = await this.prisma.$transaction([
        this.prisma.category.findMany({ where, skip, take: limit, orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }] }),
        this.prisma.category.count({ where }),
      ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
      return { data, total, page, limit };
    });
  }

  async create(dto: CreateCategoryDto) {
    const category = await this.prisma.category.create({ data: dto });
    await invalidateCatalog(this.cache, catalogKeys);
    return category;
  }

  async update(id: number, dto: UpdateCategoryDto) {
    const category = await this.prisma.category.update({ where: { id }, data: dto });
    await invalidateCatalog(this.cache, catalogKeys);
    return category;
  }

  async remove(id: number): Promise<void> {
    await this.prisma.category.delete({ where: { id } });
    await invalidateCatalog(this.cache, catalogKeys);
  }
}
