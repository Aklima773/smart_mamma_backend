/*
  Warnings:

  - Added the required column `category` to the `generalsessions` table without a default value. This is not possible if the table is not empty.
  - Added the required column `categorySlug` to the `generalsessions` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "generalsessions" ADD COLUMN     "category" VARCHAR(80) NOT NULL,
ADD COLUMN     "categorySlug" VARCHAR(100) NOT NULL;
