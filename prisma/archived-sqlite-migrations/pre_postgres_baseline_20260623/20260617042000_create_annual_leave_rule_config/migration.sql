-- CreateTable
CREATE TABLE "AnnualLeaveRuleConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "yearsOfServiceMin" REAL NOT NULL,
    "yearsOfServiceMax" REAL,
    "annualLeaveDays" INTEGER NOT NULL,
    "effectiveFrom" DATETIME NOT NULL,
    "effectiveTo" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);