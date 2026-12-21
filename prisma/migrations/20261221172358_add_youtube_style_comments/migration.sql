/*
  Warnings:

  - You are about to drop the `comment_reactions` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `comments` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "comment_reactions" DROP CONSTRAINT "comment_reactions_commentId_fkey";

-- DropForeignKey
ALTER TABLE "comment_reactions" DROP CONSTRAINT "comment_reactions_userId_fkey";

-- DropForeignKey
ALTER TABLE "comments" DROP CONSTRAINT "comments_authorId_fkey";

-- DropForeignKey
ALTER TABLE "comments" DROP CONSTRAINT "comments_parentId_fkey";

-- DropForeignKey
ALTER TABLE "comments" DROP CONSTRAINT "comments_postId_fkey";

-- DropTable
DROP TABLE "comment_reactions";

-- DropTable
DROP TABLE "comments";

-- CreateTable
CREATE TABLE "session_comments" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "parentId" TEXT,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "session_comments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "session_comments_sessionId_parentId_createdAt_idx" ON "session_comments"("sessionId", "parentId", "createdAt");

-- CreateIndex
CREATE INDEX "session_comments_parentId_idx" ON "session_comments"("parentId");

-- CreateIndex
CREATE INDEX "session_comments_userId_idx" ON "session_comments"("userId");

-- AddForeignKey
ALTER TABLE "session_comments" ADD CONSTRAINT "session_comments_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "generalsessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_comments" ADD CONSTRAINT "session_comments_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "session_comments" ADD CONSTRAINT "session_comments_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "session_comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
