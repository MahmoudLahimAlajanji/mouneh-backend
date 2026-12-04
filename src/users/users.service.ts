import * as bcrypt from 'bcrypt';
import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role, SubscriptionStatus } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';
import { ListUsersQueryDto } from './dto/list-users-query.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import {removeCloudinaryUrl, type UploadFile, uploadUrl } from '../common/uploads';
import { CreateGrandmaDto } from './dto/create-grandma.dto';
import { BCRYPT_ROUNDS } from '../auth/auth.constants';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { boxesKey, grandmaOfMonthKey, invalidateCatalog } from '../common/catalog/cache';
import type { Cache } from 'cache-manager';


const userSelect = {
  id: true,
  email: true,
  fullName: true,
  phone: true,
  role: true,
  isActive: true,
  createdAt: true,
} as const;


@Injectable()
export class UsersService {
   constructor(
   private prisma: PrismaService,
   @Inject(CACHE_MANAGER) private readonly cache: Cache,
 ) {}


    async getMe(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        ...userSelect,
        profile: { select: { caption: true, bio: true, avatarUrl: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }


  async updateProfile(userId: number, dto: UpdateProfileDto) {
    const profileData = { caption: dto.caption, bio: dto.bio };

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { fullName: dto.fullName ?? undefined, phone: dto.phone },
      }),
      this.prisma.profile.upsert({
        where: { userId },
        create: { userId, ...profileData },
        update: profileData,
      }),
    ]);

    return this.getMe(userId);
  }

async uploadAvatar(userId: number, file: UploadFile) {
  const avatarUrl = uploadUrl(file, 'images');
    let previous: { avatarUrl: string | null } | null;

    try {
      previous = await this.prisma.profile.findUnique({ where: { userId }, select: { avatarUrl: true } });
      await this.prisma.profile.upsert({
        where: { userId },
        create: { userId, avatarUrl },
        update: { avatarUrl },
      });
    } catch (error) {
      await this.removeFile(avatarUrl); 
      throw error;
    }

    await this.removeFile(previous?.avatarUrl);
    return { avatarUrl };
  }


  listAddresses(userId: number) {
    return this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async getAddress(userId: number, id: number) {
    const address = await this.prisma.address.findFirst({ where: { id, userId } });
    if (!address) throw new NotFoundException('Address not found');
    return address;
  }

  createAddress(userId: number, dto: CreateAddressDto) {
    return this.prisma.$transaction(async (tx) => {
      const count = await tx.address.count({ where: { userId } });
      const isDefault = count === 0 || dto.isDefault === true;

      if (isDefault) {
        await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
      }

      return tx.address.create({
        data: {
          userId,
          label: dto.label,
          country: dto.country,
          city: dto.city,
          addressLine: dto.addressLine,
          isDefault,
        },
      });
    });
  }

  updateAddress(userId: number, id: number, dto: UpdateAddressDto) {
    return this.prisma.$transaction(async (tx) => {
      const address = await tx.address.findFirst({ where: { id, userId }, select: { id: true } });
      if (!address) throw new NotFoundException('Address not found');

      if (dto.isDefault) {
        await tx.address.updateMany({
          where: { userId, id: { not: id }, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.update({
        where: { id },
        data: {
          label: dto.label ?? undefined,
          country: dto.country ?? undefined,
          city: dto.city ?? undefined,
          addressLine: dto.addressLine ?? undefined,
          isDefault: dto.isDefault ?? undefined,
        },
      });
    });
  }

  async deleteAddress(userId: number, id: number) {
    await this.prisma.$transaction(async (tx) => {
      const address = await tx.address.findFirst({ where: { id, userId }, select: { id: true, isDefault: true } });
      if (!address) throw new NotFoundException('Address not found');
       const inUse = await tx.subscription.count({
   where: { addressId: id, status: { in: [SubscriptionStatus.PENDING, SubscriptionStatus.ACTIVE] } },
     });
    if (inUse) throw new ConflictException('This address is used by an active subscription. Cancel the subscription first.');
      await tx.address.delete({ where: { id } });

      if (address.isDefault) {
        const next = await tx.address.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' },
          select: { id: true },
        });
        if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
      }
    });
  }


  async findAll({ page, limit, search, role, isActive }: ListUsersQueryDto) {
    const where = {
      role,
      isActive,
      ...(search
        ? {
            OR: [
              { fullName: { contains: search, mode: 'insensitive' as const } },
              { email: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: userSelect,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { id: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  private async requireGrandma(id: number) {
  const grandma = await this.prisma.user.findFirst({ where: { id, role: Role.GRANDMA }, select: { id: true } });
  if (!grandma) throw new NotFoundException('Grandma not found');
}

async updateGrandma(id: number, dto: UpdateProfileDto) {
  await this.requireGrandma(id);
  return this.updateProfile(id, dto);
}

async uploadGrandmaAvatar(id: number, file: UploadFile) {
  await this.requireGrandma(id);
  return this.uploadAvatar(id, file);
}
  async setActive(adminId: number, id: number, isActive: boolean) {
    if (id === adminId) throw new BadRequestException('You cannot change your own status');

    const user = await this.prisma.user.findUnique({ where: { id }, select: { role: true } });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === Role.ADMIN) throw new ForbiddenException('Admin accounts cannot be banned');

     const updated = await this.prisma.$transaction(async (tx) => {
   const result = await tx.user.update({ where: { id }, data: { isActive }, select: userSelect });
   if (!isActive) {
     await tx.session.updateMany({ where: { userId: id, revokedAt: null }, data: { revokedAt: new Date() } });
   }
   return result;
 });
 
 await invalidateCatalog(this.cache, [boxesKey, grandmaOfMonthKey]);
 return updated;
  }


    async createGrandma(dto: CreateGrandmaDto) {
    if (Buffer.byteLength(dto.password, 'utf8') > 72) {
      throw new BadRequestException('Password must be at most 72 UTF-8 bytes.');
    }
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    try {
      return await this.prisma.user.create({
        data: {
          email: dto.email,
          fullName: dto.fullName,
          phone: dto.phone,
          role: Role.GRANDMA,
          passwordHash,
          wallet: { create: {} },
          profile: { create: { caption: dto.caption, bio: dto.bio } },
        },
        select: { ...userSelect, profile: { select: { caption: true, bio: true, avatarUrl: true } } },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email is already registered.');
      }
      throw error;
    }
  }


  private async removeFile(url?: string | null) {
  await removeCloudinaryUrl(url);
}

}
