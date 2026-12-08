-- CreateEnum
CREATE TYPE "ItemSize" AS ENUM ('SMALL', 'LARGE', 'XLARGE');

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "size" "ItemSize" NOT NULL DEFAULT 'SMALL';
