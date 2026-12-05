/*
  Warnings:

  - The values [QUARTERLY] on the enum `PlanType` will be removed. If these variants are still used in the database, this will fail.
  - You are about to drop the column `nextBillingDate` on the `Subscription` table. All the data in the column will be lost.
  - You are about to drop the `SubscriptionItem` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "SubscriptionDayStatus" AS ENUM ('SCHEDULED', 'CANCELLED', 'SETTLED');

-- AlterEnum
BEGIN;
CREATE TYPE "PlanType_new" AS ENUM ('WEEKLY', 'MONTHLY');
ALTER TABLE "Subscription" ALTER COLUMN "planType" TYPE "PlanType_new" USING ("planType"::text::"PlanType_new");
ALTER TYPE "PlanType" RENAME TO "PlanType_old";
ALTER TYPE "PlanType_new" RENAME TO "PlanType";
DROP TYPE "public"."PlanType_old";
COMMIT;

-- AlterEnum
ALTER TYPE "SubscriptionStatus" ADD VALUE 'PENDING';

-- DropForeignKey
ALTER TABLE "SubscriptionItem" DROP CONSTRAINT "SubscriptionItem_boxId_fkey";

-- DropForeignKey
ALTER TABLE "SubscriptionItem" DROP CONSTRAINT "SubscriptionItem_itemId_fkey";

-- DropForeignKey
ALTER TABLE "SubscriptionItem" DROP CONSTRAINT "SubscriptionItem_subscriptionId_fkey";

-- DropIndex
DROP INDEX "Subscription_status_nextBillingDate_idx";

-- AlterTable
ALTER TABLE "Item" ADD COLUMN     "isShippable" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Subscription" DROP COLUMN "nextBillingDate",
ADD COLUMN     "discount" DECIMAL(10,2) NOT NULL DEFAULT 0,
ADD COLUMN     "planFee" DECIMAL(10,2) NOT NULL DEFAULT 0,
ALTER COLUMN "status" SET DEFAULT 'PENDING';

-- DropTable
DROP TABLE "SubscriptionItem";

-- CreateTable
CREATE TABLE "SubscriptionDay" (
    "id" SERIAL NOT NULL,
    "subscriptionId" INTEGER NOT NULL,
    "date" DATE NOT NULL,
    "status" "SubscriptionDayStatus" NOT NULL DEFAULT 'SCHEDULED',
    "heldAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "cancelledAt" TIMESTAMP(3),
    "settledAt" TIMESTAMP(3),

    CONSTRAINT "SubscriptionDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SubscriptionDayItem" (
    "id" SERIAL NOT NULL,
    "dayId" INTEGER NOT NULL,
    "itemId" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,

    CONSTRAINT "SubscriptionDayItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SubscriptionDay_status_date_idx" ON "SubscriptionDay"("status", "date");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionDay_subscriptionId_date_key" ON "SubscriptionDay"("subscriptionId", "date");

-- CreateIndex
CREATE INDEX "SubscriptionDayItem_dayId_idx" ON "SubscriptionDayItem"("dayId");

-- CreateIndex
CREATE UNIQUE INDEX "SubscriptionDayItem_dayId_itemId_key" ON "SubscriptionDayItem"("dayId", "itemId");

-- CreateIndex
CREATE INDEX "Subscription_status_idx" ON "Subscription"("status");

-- AddForeignKey
ALTER TABLE "SubscriptionDay" ADD CONSTRAINT "SubscriptionDay_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "Subscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionDayItem" ADD CONSTRAINT "SubscriptionDayItem_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "SubscriptionDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SubscriptionDayItem" ADD CONSTRAINT "SubscriptionDayItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
