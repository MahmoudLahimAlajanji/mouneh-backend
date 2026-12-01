/*
  Warnings:

  - You are about to drop the column `isRechargeable` on the `Category` table. All the data in the column will be lost.
  - You are about to drop the column `durationSec` on the `VoiceMessage` table. All the data in the column will be lost.
  - You are about to drop the `GrandmaPhoto` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "GrandmaPhoto" DROP CONSTRAINT "GrandmaPhoto_profileId_fkey";

-- AlterTable
ALTER TABLE "Category" DROP COLUMN "isRechargeable";

-- AlterTable
ALTER TABLE "Item" ADD COLUMN     "isRechargeable" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "VoiceMessage" DROP COLUMN "durationSec";

-- DropTable
DROP TABLE "GrandmaPhoto";

-- CreateIndex
CREATE INDEX "Subscription_status_nextBillingDate_idx" ON "Subscription"("status", "nextBillingDate");

-- CreateIndex
CREATE INDEX "orders_status_createdAt_idx" ON "orders"("status", "createdAt");
