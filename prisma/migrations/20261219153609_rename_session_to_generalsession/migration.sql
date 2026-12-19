/*
  Warnings:

  - You are about to drop the `sessions` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "session_coupons" DROP CONSTRAINT "session_coupons_sessionId_fkey";

-- DropForeignKey
ALTER TABLE "session_enrollments" DROP CONSTRAINT "session_enrollments_sessionId_fkey";

-- DropForeignKey
ALTER TABLE "sessions" DROP CONSTRAINT "sessions_specialistId_fkey";

-- DropTable
DROP TABLE "sessions";

-- CreateTable
CREATE TABLE "generalsessions" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT,
    "importantPoints" TEXT[],
    "videoUrl" TEXT NOT NULL,
    "videoPublicId" TEXT NOT NULL,
    "videoDuration" INTEGER NOT NULL,
    "status" "GeneralSessionStatus" NOT NULL DEFAULT 'DRAFT',
    "specialistId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "generalsessions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "generalsessions_slug_key" ON "generalsessions"("slug");

-- AddForeignKey
ALTER TABLE "generalsessions" ADD CONSTRAINT "generalsessions_specialistId_fkey" FOREIGN KEY ("specialistId") REFERENCES "specialists"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_coupons" ADD CONSTRAINT "session_coupons_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "generalsessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_enrollments" ADD CONSTRAINT "session_enrollments_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "generalsessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
