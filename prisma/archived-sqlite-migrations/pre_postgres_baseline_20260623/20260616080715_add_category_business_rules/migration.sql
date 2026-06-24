-- CreateTable
CREATE TABLE "UserCategory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "UserCategoryBusinessRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "categoryId" TEXT NOT NULL,
    "salaryCalculationMethod" TEXT NOT NULL DEFAULT 'FIXED_MONTHLY',
    "baseSalary" REAL,
    "overtimeRate" REAL NOT NULL DEFAULT 1.5,
    "commissionRate" REAL,
    "defaultPermissions" TEXT,
    "maxProjectAccessCount" INTEGER,
    "maxConcurrentProjects" INTEGER,
    "workScheduleType" TEXT,
    "standardDailyHours" REAL,
    "allowedFeatures" TEXT,
    "restrictedFeatures" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "UserCategoryBusinessRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "UserCategory" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ProjectCategoryBusinessRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "categoryId" TEXT NOT NULL,
    "requiredHoursPerDay" REAL,
    "maxOvertimeHours" REAL,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "approvalLevel" TEXT,
    "budgetControlEnabled" BOOLEAN NOT NULL DEFAULT false,
    "hourlyRate" REAL,
    "workflowType" TEXT,
    "reportFrequency" TEXT NOT NULL DEFAULT 'WEEKLY',
    "allowTimeModification" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ProjectCategoryBusinessRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ProjectCategory" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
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
    "userCategoryId" TEXT,
    CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_jobLevelId_fkey" FOREIGN KEY ("jobLevelId") REFERENCES "JobLevel" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_userCategoryId_fkey" FOREIGN KEY ("userCategoryId") REFERENCES "UserCategory" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" ("createdAt", "departmentId", "id", "jobLevelId", "name", "passwordHash", "standardDailyHours", "status", "systemRole", "updatedAt", "username", "workScheduleType") SELECT "createdAt", "departmentId", "id", "jobLevelId", "name", "passwordHash", "standardDailyHours", "status", "systemRole", "updatedAt", "username", "workScheduleType" FROM "User";
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "UserCategory_name_key" ON "UserCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "UserCategory_code_key" ON "UserCategory"("code");

-- CreateIndex
CREATE UNIQUE INDEX "UserCategoryBusinessRule_categoryId_key" ON "UserCategoryBusinessRule"("categoryId");

-- CreateIndex
CREATE INDEX "UserCategoryBusinessRule_categoryId_idx" ON "UserCategoryBusinessRule"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectCategoryBusinessRule_categoryId_key" ON "ProjectCategoryBusinessRule"("categoryId");

-- CreateIndex
CREATE INDEX "ProjectCategoryBusinessRule_categoryId_idx" ON "ProjectCategoryBusinessRule"("categoryId");
