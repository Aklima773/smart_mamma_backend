/*
  Warnings:

  - You are about to drop the column `userId` on the `period_cycles` table. All the data in the column will be lost.
  - You are about to drop the `daily_logs` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `health_preferences` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `notifications` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `post_reactions` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `posts` table. If the table is not empty, all the data it contains will be lost.
  - A unique constraint covering the columns `[trackerId,startDate]` on the table `period_cycles` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `trackerId` to the `period_cycles` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "PeriodBleeding" AS ENUM ('NONE', 'SPOTTING', 'LIGHT', 'MEDIUM', 'HEAVY');

-- CreateEnum
CREATE TYPE "BleedingColor" AS ENUM ('BRIGHT_RED', 'DARK_RED', 'BROWN', 'PINK', 'OTHER');

-- DropForeignKey
ALTER TABLE "daily_logs" DROP CONSTRAINT "daily_logs_userId_fkey";

-- DropForeignKey
ALTER TABLE "health_preferences" DROP CONSTRAINT "health_preferences_userId_fkey";

-- DropForeignKey
ALTER TABLE "notifications" DROP CONSTRAINT "notifications_userId_fkey";

-- DropForeignKey
ALTER TABLE "period_cycles" DROP CONSTRAINT "period_cycles_userId_fkey";

-- DropForeignKey
ALTER TABLE "post_reactions" DROP CONSTRAINT "post_reactions_postId_fkey";

-- DropForeignKey
ALTER TABLE "post_reactions" DROP CONSTRAINT "post_reactions_userId_fkey";

-- DropForeignKey
ALTER TABLE "posts" DROP CONSTRAINT "posts_authorId_fkey";

-- DropForeignKey
ALTER TABLE "posts" DROP CONSTRAINT "posts_categoryId_fkey";

-- DropIndex
DROP INDEX "period_cycles_userId_startDate_key";

-- AlterTable
ALTER TABLE "period_cycles" DROP COLUMN "userId",
ADD COLUMN     "isUnusual" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "trackerId" TEXT NOT NULL;

-- DropTable
DROP TABLE "daily_logs";

-- DropTable
DROP TABLE "health_preferences";

-- DropTable
DROP TABLE "notifications";

-- DropTable
DROP TABLE "post_reactions";

-- DropTable
DROP TABLE "posts";

-- CreateTable
CREATE TABLE "period_daily_logs" (
    "id" TEXT NOT NULL,
    "trackerId" TEXT NOT NULL,
    "logDate" DATE NOT NULL,
    "bleeding" "PeriodBleeding",
    "bleedingColor" "BleedingColor",
    "moods" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "symptoms" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "energyLevel" TEXT,
    "sleepQuality" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "period_daily_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "period_trackers" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "ageAtSetup" INTEGER,
    "averageCycleLength" INTEGER,
    "averagePeriodLength" INTEGER,
    "reminderEnabled" BOOLEAN NOT NULL DEFAULT false,
    "emailReminderEnabled" BOOLEAN NOT NULL DEFAULT false,
    "trackingConsentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "period_trackers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "period_daily_logs_trackerId_logDate_idx" ON "period_daily_logs"("trackerId", "logDate");

-- CreateIndex
CREATE UNIQUE INDEX "period_daily_logs_trackerId_logDate_key" ON "period_daily_logs"("trackerId", "logDate");

-- CreateIndex
CREATE UNIQUE INDEX "period_trackers_userId_key" ON "period_trackers"("userId");

-- CreateIndex
CREATE INDEX "period_cycles_trackerId_startDate_idx" ON "period_cycles"("trackerId", "startDate");

-- CreateIndex
CREATE UNIQUE INDEX "period_cycles_trackerId_startDate_key" ON "period_cycles"("trackerId", "startDate");

-- AddForeignKey
ALTER TABLE "period_cycles" ADD CONSTRAINT "period_cycles_trackerId_fkey" FOREIGN KEY ("trackerId") REFERENCES "period_trackers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "period_daily_logs" ADD CONSTRAINT "period_daily_logs_trackerId_fkey" FOREIGN KEY ("trackerId") REFERENCES "period_trackers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "period_trackers" ADD CONSTRAINT "period_trackers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
