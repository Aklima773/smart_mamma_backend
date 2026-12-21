-- AlterTable
ALTER TABLE "generalsessions" ADD COLUMN     "thumbnailUrl" TEXT;

-- DropEnum
DROP TYPE "GeneralSessionCategory";
