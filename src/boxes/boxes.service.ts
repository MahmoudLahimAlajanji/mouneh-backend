import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { OrderStatus, Prisma } from '../generated/prisma/client';
import type { Cache } from 'cache-manager';
import { boxesKey, catalogCache, grandmaOfMonthKey, invalidateCatalog } from '../common/catalog/cache';
import { requireUploadedImage, uploadUrl, type UploadFile } from '../common/uploads';
import { PrismaService } from '../prisma/prisma.service';
import { BoxQueryDto, CreateBoxDto, UpdateBoxDto } from './dto/box.dto';

const boxCatalog = {
  boxItems: {
    orderBy: [{ itemId: 'asc' }],
    select: {
      itemId: true,
      quantity: true,
      item: { select: { id: true, name: true, size: true, image: true, categoryId: true, grandMotherId: true } },
    },
  },
} satisfies Prisma.BoxInclude;

function serializeBox(box: Prisma.BoxGetPayload<{ include: typeof boxCatalog }>) {
  return { ...box, totalPrice: box.totalPrice.toString() };
}

@Injectable()
export class BoxesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  list(query: BoxQueryDto) {
    const { page, limit, skip, categoryId, season, grandMotherId, search, sortBy, sortOrder } = query;
    const where: Prisma.BoxWhereInput = {
      isAvailable: true, season,
      name: search ? { contains: search, mode: 'insensitive' } : undefined,
      boxItems: categoryId || grandMotherId ? { some: { item: { categoryId, grandMotherId } } } : undefined,
    };
    return catalogCache(this.cache, boxesKey, query, async () => {
      const [boxes, total] = await this.prisma.$transaction([
        this.prisma.box.findMany({ where, skip, take: limit, orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }], include: boxCatalog }),
        this.prisma.box.count({ where }),
      ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
      return { data: boxes.map(serializeBox), total, page, limit };
    });
  }

  async get(id: number) {
    const box = await this.prisma.box.findUniqueOrThrow({ where: { id, isAvailable: true }, include: boxCatalog });
    return serializeBox(box);
  }

  image(file: UploadFile) { return { imageUrl: uploadUrl(file, 'images') }; }

  async create({ items, ...dto }: CreateBoxDto) {
    await requireUploadedImage(dto.imageUrl);
    const box = await this.prisma.box.create({ data: { ...dto, boxItems: { create: items } }, include: boxCatalog });
    await invalidateCatalog(this.cache, [boxesKey, grandmaOfMonthKey]);
    return serializeBox(box);
  }

 async update(id: number, { items, ...dto }: UpdateBoxDto) {
  if (dto.imageUrl !== undefined) await requireUploadedImage(dto.imageUrl);
  const box = await this.prisma.$transaction(async (tx) => {
    if (items) {
      const open = await tx.orderItem.count({
        where: {
          boxId: id,
          order: { status: { in: [OrderStatus.PENDING, OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.SHIPPED] } },
        },
      });
      if (open > 0) throw new ConflictException('Box contents cannot change while orders containing it are open.');
    }
    return tx.box.update({
      where: { id },
      data: { ...dto, boxItems: items ? { deleteMany: {}, create: items } : undefined },
      include: boxCatalog,
    });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  await invalidateCatalog(this.cache, [boxesKey, grandmaOfMonthKey]);
  return serializeBox(box);
}

async remove(id: number): Promise<void> {
  try {
    await this.prisma.box.delete({ where: { id } });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      throw new ConflictException('Box is used by orders or subscriptions. Set isAvailable to false instead.');
    }
    throw error;
  }
  await invalidateCatalog(this.cache, [boxesKey, grandmaOfMonthKey]);
}
}
