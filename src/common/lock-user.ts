import type { Prisma } from '../generated/prisma/client';

export async function lockUser(tx: Prisma.TransactionClient, userId: number): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: number }[]>`
    SELECT id FROM "User" WHERE id = CAST(${userId} AS integer) FOR UPDATE
  `;
  return rows.length > 0;
}
