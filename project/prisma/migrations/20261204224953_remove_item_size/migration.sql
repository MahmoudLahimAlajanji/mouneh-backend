/*
  Warnings:

  - You are about to drop the column `size` on the `Item` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Item" DROP COLUMN "size";

-- DropEnum
DROP TYPE "Size";
