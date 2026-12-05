import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma, Role } from '../generated/prisma/client';
import type { Cache } from 'cache-manager';
import { boxesKey, catalogCache, grandmaOfMonthKey, invalidateCatalog } from '../common/catalog/cache';
import type { AuthIdentity } from '../common/decorators/current-user.decorator';
import { removeCloudinaryUrl, requireUploadedImage, uploadUrl, type UploadFile } from '../common/uploads';
import { PrismaService } from '../prisma/prisma.service';
import { BoxQueryDto } from './dto/BoxItemDto.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { CreateBoxDto, UpdateBoxDto } from './dto/CreateBoxDto.dto';

const boxCatalog = {
  boxItems: {
    orderBy: [{ itemId: 'asc' }],
    select: {
      itemId: true,
      quantity: true,
      item: {
        select: {
          id: true, name: true, image: true, categoryId: true, grandMotherId: true,
          grandMother: { select: { fullName: true } },
          category: { select: { type: true } },
        },
      },
    },
  },
  voiceMessage: {
    select: { id: true, title: true, audioUrl: true },
  },
} satisfies Prisma.BoxInclude;

function serializeBox(box: Prisma.BoxGetPayload<{ include: typeof boxCatalog }>) {
  return {
    ...box,
    totalPrice: box.totalPrice.toString(),
    boxItems: box.boxItems.map(({ item: { grandMother, category, ...item }, ...line }) => ({
      ...line,
      item: { ...item, grandMotherName: grandMother.fullName, categoryName: category.type },
    })),
  };
}


@Injectable()
export class BoxesService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  list(query: BoxQueryDto, includeUnavailable = false) {
  const { page, limit, skip, categoryId, season, grandMotherId, search, sortBy, sortOrder } = query;
  const where: Prisma.BoxWhereInput = {
    isAvailable: includeUnavailable ? undefined : true, season,
    name: search ? { contains: search, mode: 'insensitive' } : undefined,
    boxItems: categoryId || grandMotherId ? { some: { item: { categoryId, grandMotherId } } } : undefined,
       
   ...(includeUnavailable ? {} : { NOT: { boxItems: { some: { item: { grandMother: { isActive: false } } } } } }),
  
  };
  return catalogCache(this.cache, boxesKey, { ...query, includeUnavailable }, async () => {
      const [boxes, total] = await this.prisma.$transaction([
        this.prisma.box.findMany({ where, skip, take: limit, orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }], include: boxCatalog }),
        this.prisma.box.count({ where }),
      ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
      return { data: boxes.map(serializeBox), total, page, limit };
    });
  }

  popular(query: PaginationDto) {
    const { page, limit, skip } = query;
    return catalogCache(this.cache, boxesKey, { popular: true, page, limit }, async () => {
       const where: Prisma.BoxWhereInput = {
       isAvailable: true,
      NOT: { boxItems: { some: { item: { grandMother: { isActive: false } } } } },
      };
      const [boxes, total] = await this.prisma.$transaction([
        this.prisma.box.findMany({
          where, skip, take: limit, orderBy: [{ counter: 'desc' }, { id: 'asc' }], include: boxCatalog,
        }),
        this.prisma.box.count({ where }),
      ]);
      return { data: boxes.map(serializeBox), total, page, limit };
    });
  }

  async mine(userId: number) {
    const boxes = await this.prisma.box.findMany({
      where: {
        boxItems: { some: { item: { grandMotherId: userId } } },
        NOT: { boxItems: { some: { item: { grandMotherId: { not: userId } } } } },
      },
      orderBy: { id: 'desc' },
      include: boxCatalog,
    });
    return boxes.map(serializeBox);
  }

  async get(id: number) {
     const box = await this.prisma.box.findUniqueOrThrow({
   where: { id, isAvailable: true, NOT: { boxItems: { some: { item: { grandMother: { isActive: false } } } } } },
   include: boxCatalog,
 });
    return serializeBox(box);
  }

  image(file: UploadFile) { return { imageUrl: uploadUrl(file, 'images') }; }

    private async assertOwnsContent(user: AuthIdentity, itemIds: number[], voiceMessageId?: number) {
    const ids = [...new Set(itemIds)];

    const items = await this.prisma.item.findMany({
      where: { id: { in: ids } },
      select: { grandMotherId: true },
    });
    if (items.length !== ids.length) throw new NotFoundException('One or more items were not found.');

    const makers = new Set(items.map((item) => item.grandMotherId));
    if (makers.size > 1) {
      throw new BadRequestException('All items in a box must belong to the same grandma.');
    }
    const makerId = [...makers][0];

    if (user.role !== Role.ADMIN && makerId !== undefined && makerId !== user.userId) {
      throw new ForbiddenException('You can only put your own items in a box.');
    }

    if (voiceMessageId !== undefined) {
      const ownerId = makerId ?? (user.role === Role.GRANDMA ? user.userId : undefined);
      const voice = await this.prisma.voiceMessage.findFirst({
        where: { id: voiceMessageId, grandmaId: ownerId },
        select: { id: true },
      });
      if (!voice) {
        throw new BadRequestException('The voice message must belong to the same grandma as the box items.');
      }
    }
  }

  private async assertOwnsBox(user: AuthIdentity, id: number) {
    if (user.role === Role.ADMIN) return;
    const rows = await this.prisma.boxItem.findMany({
      where: { boxId: id }, select: { item: { select: { grandMotherId: true } } },
    });
    if (!rows.length || rows.some((row) => row.item.grandMotherId !== user.userId)) {
      throw new NotFoundException('Box not found.');
    }
  }

  async create(user: AuthIdentity, { items, ...dto }: CreateBoxDto) {
    await this.assertOwnsContent(user, items.map((i) => i.itemId), dto.voiceMessageId);
    await requireUploadedImage(dto.imageUrl);
    const box = await this.prisma.box.create({ data: { ...dto, boxItems: { create: items } }, include: boxCatalog });
    await invalidateCatalog(this.cache, [boxesKey, grandmaOfMonthKey]);
    return serializeBox(box);
  }

    async update(user: AuthIdentity, id: number, { items, ...dto }: UpdateBoxDto) {
    await this.assertOwnsBox(user, id);

    if (items || dto.voiceMessageId !== undefined) {
      const current = await this.prisma.box.findUniqueOrThrow({
        where: { id },
        select: { voiceMessageId: true, boxItems: { select: { itemId: true } } },
      });
      await this.assertOwnsContent(
        user,
        items ? items.map((i) => i.itemId) : current.boxItems.map((b) => b.itemId),
        dto.voiceMessageId ?? current.voiceMessageId,
      );
    }

    if (dto.imageUrl !== undefined) await requireUploadedImage(dto.imageUrl);
    const old = dto.imageUrl !== undefined
      ? await this.prisma.box.findUnique({ where: { id }, select: { imageUrl: true } })
      : null;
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
    if (old && old.imageUrl !== dto.imageUrl) await removeCloudinaryUrl(old.imageUrl);
    return serializeBox(box);
  }

  async remove(user: AuthIdentity, id: number): Promise<void> {
    await this.assertOwnsBox(user, id);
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