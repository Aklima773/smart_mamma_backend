/*
  Warnings:

  - You are about to drop the `subscriptions` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "GeneralSessionCategory" AS ENUM ('PREGNANCY', 'POSTPARTUM', 'BABY_CARE', 'NUTRITION', 'FITNESS', 'MENTAL_HEALTH', 'GENERAL');

-- DropForeignKey
ALTER TABLE "subscriptions" DROP CONSTRAINT "subscriptions_userId_fkey";

-- DropTable
DROP TABLE "subscriptions";
