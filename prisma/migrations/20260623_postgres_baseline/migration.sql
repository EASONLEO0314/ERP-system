-- CreateEnum
CREATE TYPE "PermissionLevel" AS ENUM ('NONE', 'READ', 'EDIT', 'MANAGE');

-- CreateEnum
CREATE TYPE "PermissionScope" AS ENUM ('NONE', 'OWN', 'RELATED', 'TEAM', 'ALL');

-- CreateEnum
CREATE TYPE "SystemRole" AS ENUM ('MEMBER', 'LEADER', 'SALES', 'SUPER_ADMIN');

-- CreateEnum
CREATE TYPE "PermissionResource" AS ENUM ('PROJECT', 'CUSTOMER', 'REPORT', 'ANALYTICS', 'TEAM', 'USER', 'DICTIONARY', 'AUDIT_LOG', 'EXPORT', 'PERMISSION_TEMPLATE', 'PROJECT_HEALTH', 'APPROVAL');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'CONFIRMED', 'APPROVED');

-- CreateEnum
CREATE TYPE "WeeklyConfirmationSource" AS ENUM ('EMPLOYEE_MANUAL', 'LEADER_MANUAL', 'SYSTEM_AUTO');

-- CreateEnum
CREATE TYPE "WeeklyWorkHourOverrideScope" AS ENUM ('GLOBAL', 'USER');

-- CreateEnum
CREATE TYPE "LeaveType" AS ENUM ('ANNUAL_LEAVE', 'SICK_LEAVE', 'PERSONAL_LEAVE', 'COMPENSATORY_TIME');

-- CreateEnum
CREATE TYPE "LeaveRecordSource" AS ENUM ('MANUAL', 'FEISHU_APPROVAL', 'SYSTEM_GENERATED');

-- CreateEnum
CREATE TYPE "LeaveApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELED');

-- CreateEnum
CREATE TYPE "FeishuApprovalProcessStatus" AS ENUM ('PENDING', 'PROCESSED', 'FAILED', 'REVOKED', 'IGNORED');

-- CreateEnum
CREATE TYPE "MilestoneStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('ACTIVE', 'PAUSED', 'ARCHIVED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "PhaseStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'DONE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "EmployeeType" AS ENUM ('FULL_TIME', 'PART_TIME', 'CONTRACTOR', 'INTERN');

-- CreateEnum
CREATE TYPE "EmployeePayMode" AS ENUM ('FULL_TIME_DAILY_8H', 'FULL_TIME_WEEKLY_40H', 'INTERN_HOURLY', 'PART_TIME_HOURLY');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "WorkScheduleType" AS ENUM ('FIXED', 'FLEXIBLE', 'REMOTE');

-- CreateEnum
CREATE TYPE "DailyReportItemSource" AS ENUM ('MANUAL', 'SYSTEM_GENERATED', 'APPROVAL_GENERATED', 'HR_ADJUSTMENT');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "departmentId" TEXT,
    "systemRole" "SystemRole" NOT NULL DEFAULT 'MEMBER',
    "jobLevelId" TEXT,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "workScheduleType" "WorkScheduleType" NOT NULL DEFAULT 'FIXED',
    "standardDailyHours" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "userCategoryId" TEXT,
    "joinedCompanyAt" TIMESTAMP(3),
    "previousWorkYears" DOUBLE PRECISION DEFAULT 0,
    "currentTotalWorkYears" DOUBLE PRECISION,
    "annualLeaveQuota" INTEGER,
    "annualLeaveBalance" DOUBLE PRECISION DEFAULT 0,
    "employeeType" "EmployeeType" NOT NULL DEFAULT 'FULL_TIME',
    "compTimeBalance" DOUBLE PRECISION DEFAULT 0,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Department" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "leaderId" TEXT,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JobLevel" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "JobLevel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkStatus" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "countHours" BOOLEAN NOT NULL DEFAULT true,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "WorkStatus_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reportDate" TIMESTAMP(3) NOT NULL,
    "filledById" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DailyReportItem" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "workStatusId" TEXT NOT NULL,
    "hours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "content" TEXT NOT NULL,
    "source" "DailyReportItemSource" NOT NULL DEFAULT 'MANUAL',
    "locked" BOOLEAN NOT NULL DEFAULT false,
    "lockedReason" TEXT,
    "sourceRef" TEXT,

    CONSTRAINT "DailyReportItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "leaderId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "customerId" TEXT,
    "code" TEXT,
    "status" "ProjectStatus" NOT NULL DEFAULT 'ACTIVE',
    "budgetHours" DOUBLE PRECISION,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "aiContext" TEXT,
    "riskNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "templateKey" TEXT NOT NULL,

    CONSTRAINT "ProjectCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PhaseTemplate" (
    "id" TEXT NOT NULL,
    "templateKey" TEXT NOT NULL,
    "phaseCode" TEXT NOT NULL,
    "phaseName" TEXT NOT NULL,
    "sort" INTEGER NOT NULL,

    CONSTRAINT "PhaseTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectPhase" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "phaseCode" TEXT NOT NULL,
    "phaseName" TEXT NOT NULL,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "status" "PhaseStatus" NOT NULL DEFAULT 'NOT_STARTED',

    CONSTRAINT "ProjectPhase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectMember" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectRoleId" TEXT NOT NULL,

    CONSTRAINT "ProjectMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectRole" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "remark" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectRoleCategory" (
    "id" TEXT NOT NULL,
    "projectRoleId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectRoleCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectRolePermissionTemplate" (
    "id" TEXT NOT NULL,
    "projectRoleId" TEXT NOT NULL,
    "permissionTemplateId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectRolePermissionTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectMemberNote" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectMemberNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AnnualLeaveRuleConfig" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Annual leave rule',
    "yearsOfServiceMin" DOUBLE PRECISION NOT NULL,
    "yearsOfServiceMax" DOUBLE PRECISION,
    "annualLeaveDays" INTEGER NOT NULL,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "remark" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AnnualLeaveRuleConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SickLeaveRuleTemplate" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "remark" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SickLeaveRuleTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SickLeaveRuleSegment" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "startDay" INTEGER NOT NULL,
    "endDay" INTEGER,
    "payPercentage" DOUBLE PRECISION NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SickLeaveRuleSegment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "recordId" TEXT,
    "before" TEXT,
    "after" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Customer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "industry" TEXT,
    "contactName" TEXT,
    "contactInfo" TEXT,
    "ownerId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveBalance" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "leaveType" "LeaveType" NOT NULL,
    "balanceHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveBalance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveGrantRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "leaveType" "LeaveType" NOT NULL,
    "hours" DOUBLE PRECISION NOT NULL,
    "source" "LeaveRecordSource" NOT NULL,
    "approvalStatus" "LeaveApprovalStatus" NOT NULL DEFAULT 'APPROVED',
    "sourceRef" TEXT,
    "note" TEXT,
    "effectiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveGrantRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveUsageRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "leaveType" "LeaveType" NOT NULL,
    "startTime" TIMESTAMP(3) NOT NULL,
    "endTime" TIMESTAMP(3) NOT NULL,
    "hours" DOUBLE PRECISION NOT NULL,
    "source" "LeaveRecordSource" NOT NULL,
    "approvalStatus" "LeaveApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "sourceRef" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveUsageRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FeishuApprovalProcessRecord" (
    "id" TEXT NOT NULL,
    "approvalType" TEXT NOT NULL,
    "sourceInstanceId" TEXT NOT NULL,
    "sourceSerialNumber" TEXT,
    "applicantId" TEXT,
    "matchedUserId" TEXT,
    "processStatus" "FeishuApprovalProcessStatus" NOT NULL DEFAULT 'PENDING',
    "processError" TEXT,
    "processedAt" TIMESTAMP(3),
    "linkedLeaveRecordId" TEXT,
    "linkedReportItemId" TEXT,
    "linkedBalanceLedgerId" TEXT,
    "rawDetailSnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FeishuApprovalProcessRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Milestone" (
    "id" TEXT NOT NULL,
    "phaseId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "type" TEXT,
    "dueDate" TIMESTAMP(3),
    "status" "MilestoneStatus" NOT NULL DEFAULT 'PENDING',

    CONSTRAINT "Milestone_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlySummary" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "month" TEXT NOT NULL,
    "totalHours" DOUBLE PRECISION NOT NULL,
    "overtimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "workDays" INTEGER NOT NULL,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "leaderNote" TEXT,
    "employeeAckAt" TIMESTAMP(3),
    "leaderConfirmAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MonthlySummary_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PermissionRule" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "resource" "PermissionResource" NOT NULL,
    "level" "PermissionLevel" NOT NULL DEFAULT 'NONE',
    "scope" "PermissionScope" NOT NULL DEFAULT 'NONE',
    "actions" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PermissionRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PermissionTemplate" (
    "id" TEXT NOT NULL,
    "key" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PermissionTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PermissionTemplateMember" (
    "id" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PermissionTemplateMember_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectCategoryBusinessRule" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "requiredHoursPerDay" DOUBLE PRECISION,
    "maxOvertimeHours" DOUBLE PRECISION,
    "requiresApproval" BOOLEAN NOT NULL DEFAULT false,
    "approvalLevel" TEXT,
    "budgetControlEnabled" BOOLEAN NOT NULL DEFAULT false,
    "hourlyRate" DOUBLE PRECISION,
    "workflowType" TEXT,
    "reportFrequency" TEXT NOT NULL DEFAULT 'WEEKLY',
    "allowTimeModification" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProjectCategoryBusinessRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryRuleConfig" (
    "id" TEXT NOT NULL,
    "projectId" TEXT,
    "userId" TEXT,
    "hourlyRatePercentage" DOUBLE PRECISION NOT NULL DEFAULT 100.0,
    "annualLeavePayPercentage" DOUBLE PRECISION NOT NULL DEFAULT 100.0,
    "compTimePayPercentage" DOUBLE PRECISION NOT NULL DEFAULT 100.0,
    "personalLeavePayPercentage" DOUBLE PRECISION NOT NULL DEFAULT 0.0,
    "standardDailyHours" DOUBLE PRECISION NOT NULL DEFAULT 8.0,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "effectiveTo" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "sickLeavePayPercentages" JSONB NOT NULL DEFAULT '[]',

    CONSTRAINT "SalaryRuleConfig_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeePayRule" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "employeeType" "EmployeeType" NOT NULL,
    "payMode" "EmployeePayMode" NOT NULL,
    "standardDailyHours" DOUBLE PRECISION NOT NULL DEFAULT 8.0,
    "standardWeeklyHours" DOUBLE PRECISION NOT NULL DEFAULT 40.0,
    "effectiveFrom" TIMESTAMP(3) NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeePayRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SalaryRecordSnapshot" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "totalHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "annualLeaveHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "compTimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "personalLeaveHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "overtimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "salaryDetails" JSONB NOT NULL,
    "ruleSnapshot" JSONB NOT NULL,
    "calculatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "calculatedBy" TEXT NOT NULL,
    "confirmedAt" TIMESTAMP(3),
    "confirmedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SalaryRecordSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserCategoryBusinessRule" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "salaryCalculationMethod" TEXT NOT NULL DEFAULT 'FIXED_MONTHLY',
    "baseSalary" DOUBLE PRECISION,
    "overtimeRate" DOUBLE PRECISION NOT NULL DEFAULT 1.5,
    "commissionRate" DOUBLE PRECISION,
    "defaultPermissions" TEXT,
    "maxProjectAccessCount" INTEGER,
    "maxConcurrentProjects" INTEGER,
    "workScheduleType" TEXT,
    "standardDailyHours" DOUBLE PRECISION,
    "allowedFeatures" TEXT,
    "restrictedFeatures" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserCategoryBusinessRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyHoursReview" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "reviewerId" TEXT NOT NULL,
    "weekStart" TIMESTAMP(3) NOT NULL,
    "totalHours" DOUBLE PRECISION NOT NULL,
    "expectedHours" DOUBLE PRECISION NOT NULL,
    "overtimeHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "leaderNote" TEXT,
    "employeeNote" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "confirmedBy" TEXT,
    "confirmationSource" "WeeklyConfirmationSource",
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeeklyHoursReview_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyWorkHourOverride" (
    "id" TEXT NOT NULL,
    "scope" "WeeklyWorkHourOverrideScope" NOT NULL,
    "userId" TEXT,
    "weekStart" TIMESTAMP(3) NOT NULL,
    "standardWeeklyHours" DOUBLE PRECISION NOT NULL,
    "reason" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeeklyWorkHourOverride_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyPlan" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "weekStart" TIMESTAMP(3) NOT NULL,
    "note" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WeeklyPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyPlanItem" (
    "id" TEXT NOT NULL,
    "weeklyPlanId" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "focusNote" TEXT,

    CONSTRAINT "WeeklyPlanItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WeeklyPlanMemberOverride" (
    "id" TEXT NOT NULL,
    "weeklyPlanId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectIds" TEXT NOT NULL,
    "note" TEXT,

    CONSTRAINT "WeeklyPlanMemberOverride_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

-- CreateIndex
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");

-- CreateIndex
CREATE UNIQUE INDEX "JobLevel_code_key" ON "JobLevel"("code");

-- CreateIndex
CREATE UNIQUE INDEX "WorkStatus_name_key" ON "WorkStatus"("name");

-- CreateIndex
CREATE INDEX "DailyReport_userId_reportDate_idx" ON "DailyReport"("userId", "reportDate");

-- CreateIndex
CREATE UNIQUE INDEX "DailyReport_userId_reportDate_key" ON "DailyReport"("userId", "reportDate");

-- CreateIndex
CREATE INDEX "DailyReportItem_projectId_idx" ON "DailyReportItem"("projectId");

-- CreateIndex
CREATE INDEX "DailyReportItem_source_locked_idx" ON "DailyReportItem"("source", "locked");

-- CreateIndex
CREATE INDEX "DailyReportItem_sourceRef_idx" ON "DailyReportItem"("sourceRef");

-- CreateIndex
CREATE UNIQUE INDEX "DailyReportItem_reportId_projectId_key" ON "DailyReportItem"("reportId", "projectId");

-- CreateIndex
CREATE UNIQUE INDEX "Project_code_key" ON "Project"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectCategory_name_key" ON "ProjectCategory"("name");

-- CreateIndex
CREATE INDEX "PhaseTemplate_templateKey_idx" ON "PhaseTemplate"("templateKey");

-- CreateIndex
CREATE UNIQUE INDEX "PhaseTemplate_templateKey_phaseCode_key" ON "PhaseTemplate"("templateKey", "phaseCode");

-- CreateIndex
CREATE INDEX "ProjectPhase_projectId_idx" ON "ProjectPhase"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMember_projectId_userId_key" ON "ProjectMember"("projectId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectRole_name_key" ON "ProjectRole"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectRole_code_key" ON "ProjectRole"("code");

-- CreateIndex
CREATE INDEX "ProjectRoleCategory_categoryId_isDefault_idx" ON "ProjectRoleCategory"("categoryId", "isDefault");

-- CreateIndex
CREATE INDEX "ProjectRoleCategory_projectRoleId_idx" ON "ProjectRoleCategory"("projectRoleId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectRoleCategory_projectRoleId_categoryId_key" ON "ProjectRoleCategory"("projectRoleId", "categoryId");

-- CreateIndex
CREATE INDEX "ProjectRolePermissionTemplate_permissionTemplateId_idx" ON "ProjectRolePermissionTemplate"("permissionTemplateId");

-- CreateIndex
CREATE INDEX "ProjectRolePermissionTemplate_projectRoleId_idx" ON "ProjectRolePermissionTemplate"("projectRoleId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectRolePermissionTemplate_projectRoleId_permissionTempl_key" ON "ProjectRolePermissionTemplate"("projectRoleId", "permissionTemplateId");

-- CreateIndex
CREATE INDEX "ProjectMemberNote_projectId_createdAt_idx" ON "ProjectMemberNote"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "AnnualLeaveRuleConfig_enabled_effectiveFrom_effectiveTo_idx" ON "AnnualLeaveRuleConfig"("enabled", "effectiveFrom", "effectiveTo");

-- CreateIndex
CREATE INDEX "AnnualLeaveRuleConfig_yearsOfServiceMin_yearsOfServiceMax_idx" ON "AnnualLeaveRuleConfig"("yearsOfServiceMin", "yearsOfServiceMax");

-- CreateIndex
CREATE INDEX "SickLeaveRuleTemplate_enabled_effectiveFrom_effectiveTo_idx" ON "SickLeaveRuleTemplate"("enabled", "effectiveFrom", "effectiveTo");

-- CreateIndex
CREATE INDEX "SickLeaveRuleTemplate_createdById_idx" ON "SickLeaveRuleTemplate"("createdById");

-- CreateIndex
CREATE INDEX "SickLeaveRuleSegment_templateId_sort_idx" ON "SickLeaveRuleSegment"("templateId", "sort");

-- CreateIndex
CREATE INDEX "SickLeaveRuleSegment_startDay_endDay_idx" ON "SickLeaveRuleSegment"("startDay", "endDay");

-- CreateIndex
CREATE INDEX "AuditLog_resource_createdAt_idx" ON "AuditLog"("resource", "createdAt");

-- CreateIndex
CREATE INDEX "LeaveBalance_leaveType_idx" ON "LeaveBalance"("leaveType");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveBalance_userId_leaveType_key" ON "LeaveBalance"("userId", "leaveType");

-- CreateIndex
CREATE INDEX "LeaveGrantRecord_source_sourceRef_idx" ON "LeaveGrantRecord"("source", "sourceRef");

-- CreateIndex
CREATE INDEX "LeaveGrantRecord_leaveType_approvalStatus_idx" ON "LeaveGrantRecord"("leaveType", "approvalStatus");

-- CreateIndex
CREATE INDEX "LeaveGrantRecord_userId_effectiveAt_idx" ON "LeaveGrantRecord"("userId", "effectiveAt");

-- CreateIndex
CREATE INDEX "LeaveUsageRecord_source_sourceRef_idx" ON "LeaveUsageRecord"("source", "sourceRef");

-- CreateIndex
CREATE INDEX "LeaveUsageRecord_leaveType_approvalStatus_idx" ON "LeaveUsageRecord"("leaveType", "approvalStatus");

-- CreateIndex
CREATE INDEX "LeaveUsageRecord_userId_startTime_idx" ON "LeaveUsageRecord"("userId", "startTime");

-- CreateIndex
CREATE UNIQUE INDEX "FeishuApprovalProcessRecord_sourceInstanceId_key" ON "FeishuApprovalProcessRecord"("sourceInstanceId");

-- CreateIndex
CREATE INDEX "FeishuApprovalProcessRecord_approvalType_processStatus_idx" ON "FeishuApprovalProcessRecord"("approvalType", "processStatus");

-- CreateIndex
CREATE INDEX "FeishuApprovalProcessRecord_matchedUserId_idx" ON "FeishuApprovalProcessRecord"("matchedUserId");

-- CreateIndex
CREATE INDEX "FeishuApprovalProcessRecord_sourceSerialNumber_idx" ON "FeishuApprovalProcessRecord"("sourceSerialNumber");

-- CreateIndex
CREATE INDEX "Milestone_phaseId_idx" ON "Milestone"("phaseId");

-- CreateIndex
CREATE INDEX "MonthlySummary_month_idx" ON "MonthlySummary"("month");

-- CreateIndex
CREATE UNIQUE INDEX "MonthlySummary_userId_month_key" ON "MonthlySummary"("userId", "month");

-- CreateIndex
CREATE INDEX "PermissionRule_resource_idx" ON "PermissionRule"("resource");

-- CreateIndex
CREATE UNIQUE INDEX "PermissionRule_templateId_resource_key" ON "PermissionRule"("templateId", "resource");

-- CreateIndex
CREATE UNIQUE INDEX "PermissionTemplate_key_key" ON "PermissionTemplate"("key");

-- CreateIndex
CREATE INDEX "PermissionTemplate_isSystem_sort_idx" ON "PermissionTemplate"("isSystem", "sort");

-- CreateIndex
CREATE INDEX "PermissionTemplateMember_userId_idx" ON "PermissionTemplateMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PermissionTemplateMember_templateId_userId_key" ON "PermissionTemplateMember"("templateId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectCategoryBusinessRule_categoryId_key" ON "ProjectCategoryBusinessRule"("categoryId");

-- CreateIndex
CREATE INDEX "ProjectCategoryBusinessRule_categoryId_idx" ON "ProjectCategoryBusinessRule"("categoryId");

-- CreateIndex
CREATE INDEX "SalaryRuleConfig_effectiveFrom_effectiveTo_idx" ON "SalaryRuleConfig"("effectiveFrom", "effectiveTo");

-- CreateIndex
CREATE INDEX "SalaryRuleConfig_userId_idx" ON "SalaryRuleConfig"("userId");

-- CreateIndex
CREATE INDEX "SalaryRuleConfig_projectId_idx" ON "SalaryRuleConfig"("projectId");

-- CreateIndex
CREATE INDEX "EmployeePayRule_userId_enabled_effectiveFrom_idx" ON "EmployeePayRule"("userId", "enabled", "effectiveFrom");

-- CreateIndex
CREATE INDEX "EmployeePayRule_employeeType_idx" ON "EmployeePayRule"("employeeType");

-- CreateIndex
CREATE INDEX "EmployeePayRule_payMode_idx" ON "EmployeePayRule"("payMode");

-- CreateIndex
CREATE INDEX "SalaryRecordSnapshot_period_idx" ON "SalaryRecordSnapshot"("period");

-- CreateIndex
CREATE INDEX "SalaryRecordSnapshot_calculatedAt_idx" ON "SalaryRecordSnapshot"("calculatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "SalaryRecordSnapshot_userId_period_key" ON "SalaryRecordSnapshot"("userId", "period");

-- CreateIndex
CREATE UNIQUE INDEX "UserCategory_name_key" ON "UserCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "UserCategory_code_key" ON "UserCategory"("code");

-- CreateIndex
CREATE UNIQUE INDEX "UserCategoryBusinessRule_categoryId_key" ON "UserCategoryBusinessRule"("categoryId");

-- CreateIndex
CREATE INDEX "UserCategoryBusinessRule_categoryId_idx" ON "UserCategoryBusinessRule"("categoryId");

-- CreateIndex
CREATE INDEX "WeeklyHoursReview_reviewerId_weekStart_idx" ON "WeeklyHoursReview"("reviewerId", "weekStart");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyHoursReview_userId_weekStart_key" ON "WeeklyHoursReview"("userId", "weekStart");

-- CreateIndex
CREATE INDEX "WeeklyWorkHourOverride_scope_weekStart_idx" ON "WeeklyWorkHourOverride"("scope", "weekStart");

-- CreateIndex
CREATE INDEX "WeeklyWorkHourOverride_userId_weekStart_idx" ON "WeeklyWorkHourOverride"("userId", "weekStart");

-- CreateIndex
CREATE INDEX "WeeklyWorkHourOverride_createdById_idx" ON "WeeklyWorkHourOverride"("createdById");

-- CreateIndex
CREATE INDEX "WeeklyWorkHourOverride_updatedById_idx" ON "WeeklyWorkHourOverride"("updatedById");

-- CreateIndex
CREATE INDEX "WeeklyPlan_weekStart_idx" ON "WeeklyPlan"("weekStart");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyPlan_projectId_weekStart_key" ON "WeeklyPlan"("projectId", "weekStart");

-- CreateIndex
CREATE INDEX "WeeklyPlanItem_weeklyPlanId_idx" ON "WeeklyPlanItem"("weeklyPlanId");

-- CreateIndex
CREATE UNIQUE INDEX "WeeklyPlanMemberOverride_weeklyPlanId_userId_key" ON "WeeklyPlanMemberOverride"("weeklyPlanId", "userId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_userCategoryId_fkey" FOREIGN KEY ("userCategoryId") REFERENCES "UserCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_jobLevelId_fkey" FOREIGN KEY ("jobLevelId") REFERENCES "JobLevel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Department" ADD CONSTRAINT "Department_leaderId_fkey" FOREIGN KEY ("leaderId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Department" ADD CONSTRAINT "Department_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyReport" ADD CONSTRAINT "DailyReport_filledById_fkey" FOREIGN KEY ("filledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyReport" ADD CONSTRAINT "DailyReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyReportItem" ADD CONSTRAINT "DailyReportItem_workStatusId_fkey" FOREIGN KEY ("workStatusId") REFERENCES "WorkStatus"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyReportItem" ADD CONSTRAINT "DailyReportItem_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DailyReportItem" ADD CONSTRAINT "DailyReportItem_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "DailyReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ProjectCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_leaderId_fkey" FOREIGN KEY ("leaderId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectPhase" ADD CONSTRAINT "ProjectPhase_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMember" ADD CONSTRAINT "ProjectMember_projectRoleId_fkey" FOREIGN KEY ("projectRoleId") REFERENCES "ProjectRole"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMember" ADD CONSTRAINT "ProjectMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMember" ADD CONSTRAINT "ProjectMember_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectRoleCategory" ADD CONSTRAINT "ProjectRoleCategory_projectRoleId_fkey" FOREIGN KEY ("projectRoleId") REFERENCES "ProjectRole"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectRoleCategory" ADD CONSTRAINT "ProjectRoleCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ProjectCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectRolePermissionTemplate" ADD CONSTRAINT "ProjectRolePermissionTemplate_projectRoleId_fkey" FOREIGN KEY ("projectRoleId") REFERENCES "ProjectRole"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectRolePermissionTemplate" ADD CONSTRAINT "ProjectRolePermissionTemplate_permissionTemplateId_fkey" FOREIGN KEY ("permissionTemplateId") REFERENCES "PermissionTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMemberNote" ADD CONSTRAINT "ProjectMemberNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMemberNote" ADD CONSTRAINT "ProjectMemberNote_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SickLeaveRuleTemplate" ADD CONSTRAINT "SickLeaveRuleTemplate_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SickLeaveRuleSegment" ADD CONSTRAINT "SickLeaveRuleSegment_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "SickLeaveRuleTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Customer" ADD CONSTRAINT "Customer_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveBalance" ADD CONSTRAINT "LeaveBalance_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveGrantRecord" ADD CONSTRAINT "LeaveGrantRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveUsageRecord" ADD CONSTRAINT "LeaveUsageRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Milestone" ADD CONSTRAINT "Milestone_phaseId_fkey" FOREIGN KEY ("phaseId") REFERENCES "ProjectPhase"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlySummary" ADD CONSTRAINT "MonthlySummary_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermissionRule" ADD CONSTRAINT "PermissionRule_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "PermissionTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermissionTemplateMember" ADD CONSTRAINT "PermissionTemplateMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermissionTemplateMember" ADD CONSTRAINT "PermissionTemplateMember_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "PermissionTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectCategoryBusinessRule" ADD CONSTRAINT "ProjectCategoryBusinessRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ProjectCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryRuleConfig" ADD CONSTRAINT "SalaryRuleConfig_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryRuleConfig" ADD CONSTRAINT "SalaryRuleConfig_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeePayRule" ADD CONSTRAINT "EmployeePayRule_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SalaryRecordSnapshot" ADD CONSTRAINT "SalaryRecordSnapshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserCategoryBusinessRule" ADD CONSTRAINT "UserCategoryBusinessRule_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "UserCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyHoursReview" ADD CONSTRAINT "WeeklyHoursReview_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyHoursReview" ADD CONSTRAINT "WeeklyHoursReview_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyPlan" ADD CONSTRAINT "WeeklyPlan_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyPlan" ADD CONSTRAINT "WeeklyPlan_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyPlanItem" ADD CONSTRAINT "WeeklyPlanItem_weeklyPlanId_fkey" FOREIGN KEY ("weeklyPlanId") REFERENCES "WeeklyPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyPlanMemberOverride" ADD CONSTRAINT "WeeklyPlanMemberOverride_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WeeklyPlanMemberOverride" ADD CONSTRAINT "WeeklyPlanMemberOverride_weeklyPlanId_fkey" FOREIGN KEY ("weeklyPlanId") REFERENCES "WeeklyPlan"("id") ON DELETE CASCADE ON UPDATE CASCADE;

