-- CreateTable
CREATE TABLE "EmployeePayRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "employeeType" TEXT NOT NULL,
    "payMode" TEXT NOT NULL,
    "standardDailyHours" REAL NOT NULL DEFAULT 8.0,
    "standardWeeklyHours" REAL NOT NULL DEFAULT 40.0,
    "effectiveFrom" DATETIME NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "EmployeePayRule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "EmployeePayRule_userId_enabled_effectiveFrom_idx" ON "EmployeePayRule"("userId", "enabled", "effectiveFrom");

-- CreateIndex
CREATE INDEX "EmployeePayRule_employeeType_idx" ON "EmployeePayRule"("employeeType");

-- CreateIndex
CREATE INDEX "EmployeePayRule_payMode_idx" ON "EmployeePayRule"("payMode");
