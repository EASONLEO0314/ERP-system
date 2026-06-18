-- CreateTable
CREATE TABLE "WeeklyPlan" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "weekStart" DATETIME NOT NULL,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WeeklyPlan_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WeeklyPlan_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WeeklyPlanItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "weeklyPlanId" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "focusNote" TEXT,
    CONSTRAINT "WeeklyPlanItem_weeklyPlanId_fkey" FOREIGN KEY ("weeklyPlanId") REFERENCES "WeeklyPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WeeklyPlanMemberOverride" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "weeklyPlanId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectIds" TEXT NOT NULL,
    "note" TEXT,
    CONSTRAINT "WeeklyPlanMemberOverride_weeklyPlanId_fkey" FOREIGN KEY ("weeklyPlanId") REFERENCES "WeeklyPlan" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WeeklyPlanMemberOverride_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "WeeklyHoursReview" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "weekStart" DATETIME NOT NULL,
    "totalHours" REAL NOT NULL,
    "expectedHours" REAL NOT NULL,
    "overtimeHours" REAL NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "leaderNote" TEXT,
    "employeeNote" TEXT,
    "confirmedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "WeeklyHoursReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "WeeklyHoursReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "MonthlySummary" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "totalHours" REAL NOT NULL,
    "overtimeHours" REAL NOT NULL DEFAULT 0,
    "workDays" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "leaderNote" TEXT,
    "employeeAckAt" DATETIME,
    "leaderConfirmAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "MonthlySummary_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Project" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "leaderId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "customerId" TEXT,
    "code" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "budgetHours" REAL,
    "startDate" DATETIME,
    "endDate" DATETIME,
    "aiContext" TEXT,
    "riskNotes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Project_leaderId_fkey" FOREIGN KEY ("leaderId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Project_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ProjectCategory" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Project_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Project" ("aiContext", "budgetHours", "categoryId", "code", "createdAt", "customerId", "description", "endDate", "id", "leaderId", "name", "riskNotes", "startDate", "status", "updatedAt") SELECT "aiContext", "budgetHours", "categoryId", "code", "createdAt", "customerId", "description", "endDate", "id", "leaderId", "name", "riskNotes", "startDate", "status", "updatedAt" FROM "Project";
DROP TABLE "Project";
ALTER TABLE "new_Project" RENAME TO "Project";
CREATE UNIQUE INDEX "Project_code_key" ON "Project"("code");
CREATE TABLE "new_User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "departmentId" TEXT,
    "systemRole" TEXT NOT NULL DEFAULT 'MEMBER',
    "jobLevelId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "workScheduleType" TEXT NOT NULL DEFAULT 'FIXED',
    "standardDailyHours" REAL NOT NULL DEFAULT 8,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_jobLevelId_fkey" FOREIGN KEY ("jobLevelId") REFERENCES "JobLevel" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("createdAt", "departmentId", "id", "jobLevelId", "name", "passwordHash", "status", "systemRole", "updatedAt", "username") SELECT "createdAt", "departmentId", "id", "jobLevelId", "name", "passwordHash", "status", "systemRole", "updatedAt", "username" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "WeeklyPlan_weekStart_idx" ON "WeeklyPlan"("weekStart");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyPlan_projectId_weekStart_key" ON "WeeklyPlan"("projectId", "weekStart");

-- CreateIndex
CREATE INDEX "WeeklyPlanItem_weeklyPlanId_idx" ON "WeeklyPlanItem"("weeklyPlanId");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyPlanMemberOverride_weeklyPlanId_userId_key" ON "WeeklyPlanMemberOverride"("weeklyPlanId", "userId");

-- CreateIndex
CREATE INDEX "WeeklyHoursReview_reviewerId_weekStart_idx" ON "WeeklyHoursReview"("reviewerId", "weekStart");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyHoursReview_userId_weekStart_key" ON "WeeklyHoursReview"("userId", "weekStart");

-- CreateIndex
CREATE INDEX "MonthlySummary_month_idx" ON "MonthlySummary"("month");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlySummary_userId_month_key" ON "MonthlySummary"("userId", "month");
