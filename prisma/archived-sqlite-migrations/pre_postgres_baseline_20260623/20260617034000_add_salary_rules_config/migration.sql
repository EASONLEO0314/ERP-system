-- CreateTable
CREATE TABLE "SalaryRuleConfig" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT,
    "userId" TEXT,
    "hourlyRatePercentage" REAL NOT NULL DEFAULT 100.0,
    "annualLeavePayPercentage" REAL NOT NULL DEFAULT 100.0,
    "compTimePayPercentage" REAL NOT NULL DEFAULT 100.0,
    "personalLeavePayPercentage" REAL NOT NULL DEFAULT 0.0,
    "standardDailyHours" REAL NOT NULL DEFAULT 8.0,
    "effectiveFrom" DATETIME NOT NULL,
    "effectiveTo" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SalaryRuleConfig_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "SalaryRuleConfig_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "SalaryRuleConfig_projectId_idx" ON "SalaryRuleConfig"("projectId");

-- CreateIndex
CREATE INDEX "SalaryRuleConfig_userId_idx" ON "SalaryRuleConfig"("userId");

-- CreateIndex
CREATE INDEX "SalaryRuleConfig_effectiveFrom_effectiveTo_idx" ON "SalaryRuleConfig"("effectiveFrom", "effectiveTo");