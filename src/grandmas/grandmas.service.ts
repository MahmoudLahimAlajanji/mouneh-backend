import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, Role } from '../generated/prisma/client';
import { PaginationDto } from '../common/dto/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';

type PopularRow = {
  id: number;
  fullName: string;
  caption: string | null;
  avatarUrl: string | null;
  ordersCount: number;
};

@Injectable()
export class GrandmasService {
  constructor(private readonly prisma: PrismaService) {}

  // حسب id من الأقدم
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

  // الأكثر طلباً: عدد الطلبات (غير الملغاة) اللي فيها منتج للجدة مباشرة أو داخل صندوق
  async popular(query: PaginationDto) {
    const ranked = Prisma.sql`
      SELECT u.id AS id, u."fullName" AS "fullName", p.caption AS caption, p."avatarUrl" AS "avatarUrl",
             COUNT(DISTINCT o.id)::int AS "ordersCount"
      FROM "User" u
      JOIN (
        SELECT oi."orderId" AS "orderId", i."grandMotherId" AS "grandmaId"
        FROM "OrderItem" oi JOIN "Item" i ON i.id = oi."itemId"
        UNION
        SELECT oi."orderId", i."grandMotherId"
        FROM "OrderItem" oi
        JOIN "BoxItem" bi ON bi."boxId" = oi."boxId"
        JOIN "Item" i ON i.id = bi."itemId"
      ) l ON l."grandmaId" = u.id
      JOIN orders o ON o.id = l."orderId" AND o.status <> 'CANCELLED'
      LEFT JOIN "Profile" p ON p."userId" = u.id
      WHERE u.role = 'GRANDMA' AND u."isActive" = true
      GROUP BY u.id, p.caption, p."avatarUrl"`;

    const [data, totalRows] = await Promise.all([
      this.prisma.$queryRaw<PopularRow[]>`${ranked} ORDER BY "ordersCount" DESC, id ASC LIMIT ${query.limit} OFFSET ${query.skip}`,
      this.prisma.$queryRaw<{ total: number }[]>`SELECT COUNT(*)::int AS total FROM (${ranked}) AS r`,
    ]);
    return { data, total: totalRows[0]?.total ?? 0, page: query.page, limit: query.limit };
  }

  async get(id: number) {
    const grandma = await this.prisma.user.findFirst({
      where: { id, role: Role.GRANDMA, isActive: true },
      select: {
        id: true, fullName: true,
        profile: { select: { caption: true, bio: true, avatarUrl: true } },
        items: {
          orderBy: { id: 'asc' },
          select: { id: true, name: true, image: true, price: true, season: true, story: true, recipe: true },
        },
      },
    });
    if (!grandma) throw new NotFoundException('Grandma not found.');
    return grandma;
  }
  shippable() {
  return this.prisma.user.findMany({
    where: { role: Role.GRANDMA, isActive: true, items: { some: { isShippable: true } } },
    orderBy: { fullName: 'asc' },
    select: {
      id: true, fullName: true,
      profile: { select: { caption: true, avatarUrl: true } },
      _count: { select: { items: { where: { isShippable: true } } } },
    },
  });
}
}