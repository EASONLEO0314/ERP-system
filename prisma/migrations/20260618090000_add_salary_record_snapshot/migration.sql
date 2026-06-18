-- CreateTable
CREATE TABLE "SalaryRecordSnapshot" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "totalHours" REAL NOT NULL DEFAULT 0,
    "annualLeaveHours" REAL NOT NULL DEFAULT 0,
    "compTimeHours" REAL NOT NULL DEFAULT 0,
    "personalLeaveHours" REAL NOT NULL DEFAULT 0,
    "overtimeHours" REAL NOT NULL DEFAULT 0,
    "salaryDetails" TEXT NOT NULL,
    "ruleSnapshot" TEXT NOT NULL,
    "calculatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "calculatedBy" TEXT NOT NULL,
    "confirmedAt" DATETIME,
    "confirmedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SalaryRecordSnapshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "SalaryRecordSnapshot_userId_period_key" ON "SalaryRecordSnapshot"("userId", "period");

-- CreateIndex
CREATE INDEX "SalaryRecordSnapshot_period_idx" ON "SalaryRecordSnapshot"("period");

-- CreateIndex
CREATE INDEX "SalaryRecordSnapshot_calculatedAt_idx" ON "SalaryRecordSnapshot"("calculatedAt");
