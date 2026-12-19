/*
  Warnings:

  - You are about to drop the column `endsAt` on the `sessions` table. All the data in the column will be lost.
  - You are about to drop the column `isPremium` on the `sessions` table. All the data in the column will be lost.
  - You are about to drop the column `meetingUrl` on the `sessions` table. All the data in the column will be lost.
  - You are about to drop the column `startsAt` on the `sessions` table. All the data in the column will be lost.
  - You are about to drop the column `thumbnail` on the `sessions` table. All the data in the column will be lost.
  - The `status` column on the `sessions` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - A unique constraint covering the columns `[slug]` on the table `sessions` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `slug` to the `sessions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `videoDuration` to the `sessions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `videoPublicId` to the `sessions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `videoUrl` to the `sessions` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "GeneralSessionStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "SessionEnrollmentStatus" AS ENUM ('ACTIVE', 'REVOKED');

-- DropIndex
DROP INDEX "sessions_status_startsAt_idx";

-- AlterTable
ALTER TABLE "sessions" DROP COLUMN "endsAt",
DROP COLUMN "isPremium",
DROP COLUMN "meetingUrl",
DROP COLUMN "startsAt",
DROP COLUMN "thumbnail",
ADD COLUMN     "importantPoints" TEXT[],
ADD COLUMN     "slug" TEXT NOT NULL,
ADD COLUMN     "videoDuration" INTEGER NOT NULL,
ADD COLUMN     "videoPublicId" TEXT NOT NULL,
ADD COLUMN     "videoUrl" TEXT NOT NULL,
ALTER COLUMN "description" DROP NOT NULL,
DROP COLUMN "status",
ADD COLUMN     "status" "GeneralSessionStatus" NOT NULL DEFAULT 'DRAFT';

-- CreateTable
CREATE TABLE "session_coupons" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "allowedEmail" TEXT,
    "maxRedemptions" INTEGER NOT NULL DEFAULT 100,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "session_coupons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session_enrollments" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "couponId" TEXT NOT NULL,
    "status" "SessionEnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "enrolledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "session_enrollments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "session_coupons_code_key" ON "session_coupons"("code");

-- CreateIndex
CREATE UNIQUE INDEX "session_enrollments_sessionId_userId_key" ON "session_enrollments"("sessionId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_slug_key" ON "sessions"("slug");

-- AddForeignKey
ALTER TABLE "session_coupons" ADD CONSTRAINT "session_coupons_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_enrollments" ADD CONSTRAINT "session_enrollments_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_enrollments" ADD CONSTRAINT "session_enrollments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_enrollments" ADD CONSTRAINT "session_enrollments_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "session_coupons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
