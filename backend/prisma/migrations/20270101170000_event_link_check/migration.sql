-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "linkCheckUrl" TEXT,
ADD COLUMN     "linkStatus" TEXT,
ADD COLUMN     "linkReason" TEXT,
ADD COLUMN     "linkCheckedAt" TIMESTAMP(3);
