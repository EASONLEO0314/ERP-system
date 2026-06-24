-- AlterTable
ALTER TABLE "User" ADD COLUMN "joinedCompanyAt" DATETIME;
ALTER TABLE "User" ADD COLUMN "previousWorkYears" REAL DEFAULT 0;
ALTER TABLE "User" ADD COLUMN "currentTotalWorkYears" REAL;
ALTER TABLE "User" ADD COLUMN "annualLeaveQuota" INTEGER;
ALTER TABLE "User" ADD COLUMN "annualLeaveBalance" REAL DEFAULT 0;