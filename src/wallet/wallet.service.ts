import { Injectable } from '@nestjs/common';
import { TransactionType } from '../generated/prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DepositDto } from './dto/deposit.dto';
import { TransactionsQueryDto } from './dto/transactions-query.dto';

const walletSelect = { id: true, balance: true, heldBalance: true, updatedAt: true } as const;

@Injectable()
export class WalletService {
  constructor(private prisma: PrismaService) {}

  // يرجع محفظة المستخدم، وينشئها إذا لم تكن موجودة (زبون / جدّة / مدير)
  getMine(userId: number) {
    return this.prisma.wallet.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: walletSelect,
    });
  }

  async transactions(userId: number, { page, limit, search, type }: TransactionsQueryDto) {
    const wallet = await this.getMine(userId);
    const where = {
      walletId: wallet.id,
      type,
      note: search ? { contains: search, mode: 'insensitive' as const } : undefined,
    };

    const [data, total] = await this.prisma.$transaction([
      this.prisma.walletTransaction.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
      this.prisma.walletTransaction.count({ where }),
    ]);

    return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  // شحن رصيد الزبون: زيادة الرصيد + سجل حركة، إما يتمّان معاً أو لا يتم أيٌّ منهما
  deposit(userId: number, dto: DepositDto) {
    return this.prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.upsert({
        where: { userId },
        create: { userId, balance: dto.amount },
        update: { balance: { increment: dto.amount } },
        select: walletSelect,
      });

      const transaction = await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,
          type: TransactionType.DEPOSIT,
          amount: dto.amount,
          note: dto.note ?? 'Wallet top-up',
        },
      });

      return { wallet, transaction };
    });
  }
}