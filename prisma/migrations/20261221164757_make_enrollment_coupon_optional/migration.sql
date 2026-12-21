-- DropForeignKey
ALTER TABLE "session_enrollments" DROP CONSTRAINT "session_enrollments_couponId_fkey";

-- AlterTable
ALTER TABLE "session_enrollments" ALTER COLUMN "couponId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "session_enrollments" ADD CONSTRAINT "session_enrollments_couponId_fkey" FOREIGN KEY ("couponId") REFERENCES "session_coupons"("id") ON DELETE SET NULL ON UPDATE CASCADE;
