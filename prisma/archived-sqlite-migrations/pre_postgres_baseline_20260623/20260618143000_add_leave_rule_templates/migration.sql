-- Safe additive migration for configurable leave rules.
-- Existing annual leave rule rows are preserved by using defaults for new columns.
ALTER TABLE "AnnualLeaveRuleConfig" ADD COLUMN "name" TEXT NOT NULL DEFAULT 'Annual leave rule';
ALTER TABLE "AnnualLeaveRuleConfig" ADD COLUMN "enabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "AnnualLeaveRuleConfig" ADD COLUMN "remark" TEXT;

CREATE TABLE "SickLeaveRuleTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "effectiveFrom" DATETIME NOT NULL,
    "effectiveTo" DATETIME,
    "remark" TEXT,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SickLeaveRuleTemplate_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "SickLeaveRuleSegment" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "templateId" TEXT NOT NULL,
    "startDay" INTEGER NOT NULL,
    "endDay" INTEGER,
    "payPercentage" REAL NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "SickLeaveRuleSegment_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "SickLeaveRuleTemplate" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "AnnualLeaveRuleConfig_enabled_effectiveFrom_effectiveTo_idx" ON "AnnualLeaveRuleConfig"("enabled", "effectiveFrom", "effectiveTo");
CREATE INDEX "AnnualLeaveRuleConfig_yearsOfServiceMin_yearsOfServiceMax_idx" ON "AnnualLeaveRuleConfig"("yearsOfServiceMin", "yearsOfServiceMax");
CREATE INDEX "SickLeaveRuleTemplate_enabled_effectiveFrom_effectiveTo_idx" ON "SickLeaveRuleTemplate"("enabled", "effectiveFrom", "effectiveTo");
CREATE INDEX "SickLeaveRuleTemplate_createdById_idx" ON "SickLeaveRuleTemplate"("createdById");
CREATE INDEX "SickLeaveRuleSegment_templateId_sort_idx" ON "SickLeaveRuleSegment"("templateId", "sort");
CREATE INDEX "SickLeaveRuleSegment_startDay_endDay_idx" ON "SickLeaveRuleSegment"("startDay", "endDay");
