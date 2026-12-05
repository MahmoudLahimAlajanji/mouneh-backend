import * as dotenv from 'dotenv';
dotenv.config();
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import { PrismaClient, Role } from '../src/generated/prisma/client';

const prisma = new PrismaClient({
  adapter: new PrismaPg({
    connectionString: process.env.DATABASE_URL!,
    ssl: { rejectUnauthorized: false },
    connectionTimeoutMillis: 15000,
  }),
});

async function main() {
  const email = (process.env.ADMIN_EMAIL ?? 'admin@mouneh.local').trim().toLowerCase();
  const fullName = process.env.ADMIN_NAME ?? 'Platform Admin';
  const password = process.env.ADMIN_PASSWORD ?? 'Admin@12345';

  if (process.env.NODE_ENV === 'production') {
  if (!process.env.ADMIN_PASSWORD) throw new Error('ADMIN_PASSWORD must be set in production.');
  if (password === 'Admin@12345' || password.length < 12) {
    throw new Error('ADMIN_PASSWORD must be changed from the default and be at least 12 characters in production.');
  }
}

  // update: {} so re-running the seed never overwrites an existing admin's password
  const admin = await prisma.user.upsert({
    where: { email },
    update: {},
    create: {
      email,
      fullName,
      passwordHash: await bcrypt.hash(password, 10),
      role: Role.ADMIN,
      isActive: true,
    },
  });

  // The admin wallet doubles as the platform wallet (it receives platformFee from orders)
  await prisma.wallet.upsert({
    where: { userId: admin.id },
    update: {},
    create: { userId: admin.id },
  });

  console.log(`Seed done. Admin: ${email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());