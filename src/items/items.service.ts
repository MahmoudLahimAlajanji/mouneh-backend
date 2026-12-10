import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { OrderStatus, Prisma, Role } from '../generated/prisma/client';
import type { Cache } from 'cache-manager';
import { boxesKey, catalogKeys, grandmaOfMonthKey, invalidateCatalog } from '../common/catalog/cache';
import { removeCloudinaryUrl, requireUploadedImage, uploadUrl, type UploadFile } from '../common/uploads';
import { PrismaService } from '../prisma/prisma.service';
import { CreateItemDto, ItemQueryDto, UpdateItemDto } from './dto/CreateItemDto.dto';
import { AuthIdentity } from '../common/decorators/current-user.decorator';

const itemInclude = {
  grandMother: { select: { id: true, fullName: true } },
  category: { select: { id: true, type: true } },
} satisfies Prisma.ItemInclude;

function withNames<T extends { grandMother: { fullName: string }; category: { type: string } }>(item: T) {
  const { grandMother, category, ...rest } = item;
  return { ...rest, grandMotherName: grandMother.fullName, categoryName: category.type };
}

@Injectable()
export class ItemsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CACHE_MANAGER) private readonly cache: Cache,
  ) {}

  async list(query: ItemQueryDto) {
  const { page, limit, skip, categoryId, season, grandMotherId, isShippable, search, sortBy, sortOrder } = query;
  const where: Prisma.ItemWhereInput = {
    categoryId, season, grandMotherId, isShippable,
    grandMother: { isActive: true },
    name: search ? { contains: search, mode: 'insensitive' } : undefined,
  };
  const [data, total] = await this.prisma.$transaction([
    this.prisma.item.findMany({ where, include: itemInclude, skip, take: limit, orderBy: [{ [sortBy]: sortOrder }, { id: 'asc' }] }),
    this.prisma.item.count({ where }),
  ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  return { data: data.map(withNames), total, page, limit };
}

async get(id: number) {
   return withNames(await this.prisma.item.findUniqueOrThrow({
   where: { id, grandMother: { isActive: true } }, include: itemInclude,
 }));
}

private async requireActiveGrandma(id: number) {
  const grandma = await this.prisma.user.findFirst({
    where: { id, role: Role.GRANDMA, isActive: true }, select: { id: true },
  });
  if (!grandma) throw new NotFoundException('Active grandma not found.');
}
  image(file: UploadFile) { return { image: uploadUrl(file, 'images') }; }

 
  shippable(grandMotherId?: number) {
  const itemWhere = {
    isShippable: true,
    grandMother: { isActive: true },
    ...(grandMotherId ? { grandMotherId } : {}),
  };
  return this.prisma.category.findMany({
    where: { items: { some: itemWhere } },
    select: {
      id: true, type: true,
      items: {
        where: itemWhere, orderBy: { name: 'asc' },
        include: { grandMother: { select: { id: true, fullName: true } } },
      },
    },
    orderBy: { type: 'asc' },
  });
}

  async create(user: AuthIdentity, { grandMotherId, ...dto }: CreateItemDto) {
  if (dto.isShippable !== undefined && user.role !== Role.ADMIN) throw new ForbiddenException('Only an admin can change shipping eligibility.');
  let ownerId = user.userId;
  if (user.role === Role.ADMIN) {
    if (grandMotherId == null) throw new BadRequestException('grandMotherId is required when an admin creates an item.');
    await this.requireActiveGrandma(grandMotherId);
    ownerId = grandMotherId;
  } else if (grandMotherId != null && grandMotherId !== user.userId) {
    throw new ForbiddenException('You can only create items in your own name.');
  }
  await requireUploadedImage(dto.image);
  const item = await this.prisma.item.create({ data: { ...dto, grandMotherId: ownerId }, include: itemInclude });
  await invalidateCatalog(this.cache, catalogKeys);
  return withNames(item);
}

async update(user: AuthIdentity, id: number, dto: UpdateItemDto) {
  if (dto.isShippable !== undefined && user.role !== Role.ADMIN) throw new ForbiddenException('Only an admin can change shipping eligibility.');
  if (dto.image !== undefined) await requireUploadedImage(dto.image);
    const old = dto.image !== undefined
    ? await this.prisma.item.findUnique({ where: { id }, select: { image: true } })
    : null;
      if (dto.price !== undefined && process.env.ALLOW_PRICE_CHANGE !== 'true') {
    const open = await this.prisma.orderItem.count({
      where: {
        order: { status: { in: [OrderStatus.PENDING, OrderStatus.PAID, OrderStatus.PREPARING, OrderStatus.SHIPPED] } },
        box: { boxItems: { some: { itemId: id } } },
      },
    });
    if (open) throw new ConflictException('Price cannot change while open orders contain this item in a box.');
  }
  const item = await this.prisma.item.update({
    where: { id, ...(user.role === Role.ADMIN ? {} : { grandMotherId: user.userId }) },
    data: dto,
    include: itemInclude,
  });
  await invalidateCatalog(this.cache, catalogKeys);
    if (old && old.image !== dto.image) await removeCloudinaryUrl(old.image);
  return withNames(item);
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
  private async requireItemOf(grandmaId: number, id: number) {
    const item = await this.prisma.item.findFirst({ where: { id, grandMotherId: grandmaId }, select: { id: true } });
    if (!item) throw new NotFoundException('Item not found for this grandma.');
  }

  createForGrandma(admin: AuthIdentity, grandmaId: number, dto: CreateItemDto) {
    return this.create(admin, { ...dto, grandMotherId: grandmaId });
  }

  async updateForGrandma(admin: AuthIdentity, grandmaId: number, id: number, dto: UpdateItemDto) {
    await this.requireItemOf(grandmaId, id);
    return this.update(admin, id, dto);
  }

  async removeForGrandma(admin: AuthIdentity, grandmaId: number, id: number) {
    await this.requireItemOf(grandmaId, id);
    return this.remove(admin, id);
  }
  
}