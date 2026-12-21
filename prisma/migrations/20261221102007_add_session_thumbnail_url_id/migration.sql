/*
  Warnings:

  - Added the required column `thumbnailPublicId` to the `generalsessions` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "generalsessions" ADD COLUMN     "thumbnailPublicId" TEXT NOT NULL;
