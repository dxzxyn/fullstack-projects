/*
  Warnings:

  - Added the required column `userId` to the `deployments` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "deployments" ADD COLUMN     "description" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "name" TEXT NOT NULL DEFAULT '未命名部署',
ADD COLUMN     "userId" TEXT NOT NULL,
ALTER COLUMN "projectId" DROP NOT NULL,
ALTER COLUMN "environment" SET DEFAULT 'static';

-- CreateIndex
CREATE INDEX "deployments_userId_idx" ON "deployments"("userId");
