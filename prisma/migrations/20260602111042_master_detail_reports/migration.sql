/*
  Warnings:

  - You are about to drop the column `content` on the `DailyReport` table. All the data in the column will be lost.
  - You are about to drop the column `hours` on the `DailyReport` table. All the data in the column will be lost.
  - You are about to drop the column `projectId` on the `DailyReport` table. All the data in the column will be lost.

*/
-- CreateTable
CREATE TABLE "DailyReportItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reportId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "type" TEXT NOT NULL DEFAULT 'WORK',
    "hours" REAL NOT NULL,
    "content" TEXT NOT NULL,
    CONSTRAINT "DailyReportItem_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "DailyReport" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DailyReportItem_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_DailyReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "submittedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DailyReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_DailyReport" ("createdAt", "date", "id", "updatedAt", "userId") SELECT "createdAt", "date", "id", "updatedAt", "userId" FROM "DailyReport";
DROP TABLE "DailyReport";
ALTER TABLE "new_DailyReport" RENAME TO "DailyReport";
CREATE INDEX "DailyReport_userId_date_idx" ON "DailyReport"("userId", "date");
CREATE UNIQUE INDEX "DailyReport_userId_date_key" ON "DailyReport"("userId", "date");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE INDEX "DailyReportItem_projectId_idx" ON "DailyReportItem"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "DailyReportItem_reportId_projectId_key" ON "DailyReportItem"("reportId", "projectId");
