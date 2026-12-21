/*
  Warnings:

  - A unique constraint covering the columns `[code,sessionId]` on the table `session_coupons` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "session_coupons_code_sessionId_key" ON "session_coupons"("code", "sessionId");
