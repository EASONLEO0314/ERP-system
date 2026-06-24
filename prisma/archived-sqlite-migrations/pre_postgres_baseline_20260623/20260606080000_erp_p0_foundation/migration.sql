-- ERP P0 基础迁移：新建字典表 + 保留现有业务数据
-- 执行前请备份 dev.db / 生产库

-- ========== 1. 字典表 ==========
CREATE TABLE "Department" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "leaderId" TEXT,
    CONSTRAINT "Department_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "Department" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Department_leaderId_fkey" FOREIGN KEY ("leaderId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE "JobLevel" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE "WorkStatus" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "countHours" BOOLEAN NOT NULL DEFAULT true,
    "sort" INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE "ProjectCategory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "templateKey" TEXT NOT NULL
);

CREATE TABLE "PhaseTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "templateKey" TEXT NOT NULL,
    "phaseCode" TEXT NOT NULL,
    "phaseName" TEXT NOT NULL,
    "sort" INTEGER NOT NULL
);

CREATE TABLE "ProjectPhase" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "phaseCode" TEXT NOT NULL,
    "phaseName" TEXT NOT NULL,
    "startDate" DATETIME,
    "endDate" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'NOT_STARTED',
    CONSTRAINT "ProjectPhase_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ProjectRole" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0
);

-- ========== 2. 字典种子（固定 ID 供迁移引用）==========
INSERT INTO "WorkStatus" ("id", "name", "countHours", "sort") VALUES
  ('ws-office', '线下办公', 1, 0),
  ('ws-remote', '居家办公', 1, 1),
  ('ws-travel', '出差', 1, 2),
  ('ws-leave', '请假', 0, 3),
  ('ws-onsite', '驻场', 1, 4),
  ('ws-lab', '实验室坐班', 1, 5);

INSERT INTO "ProjectCategory" ("id", "name", "templateKey") VALUES
  ('cat-business', '业务', 'BUSINESS'),
  ('cat-rnd', '研发', 'RND'),
  ('cat-product', '产品', 'RND'),
  ('cat-engineering', '工程', 'RND');

INSERT INTO "ProjectRole" ("id", "name", "sort") VALUES
  ('role-kam', '大客户经理', 0),
  ('role-sales', '销售', 1),
  ('role-solution-leader', '解决方案负责人', 2),
  ('role-expert', '领域专家', 3),
  ('role-fde', 'FDE', 4),
  ('role-ontology', '本体论工程师', 5),
  ('role-pm', '产品经理', 6),
  ('role-data-eng', '数据工程师', 7),
  ('role-product-eng', '产品工程师', 8),
  ('role-qa', '测试工程师', 9),
  ('role-ai-arch', 'AI架构师', 10),
  ('role-ai4s', 'AI4S', 11);

INSERT INTO "JobLevel" ("id", "code", "name", "sort") VALUES
  ('jl-p1', 'P1', 'P1', 1),
  ('jl-p2', 'P2', 'P2', 2),
  ('jl-p3', 'P3', 'P3', 3),
  ('jl-p4', 'P4', 'P4', 4),
  ('jl-p5', 'P5', 'P5', 5),
  ('jl-p6', 'P6', 'P6', 6),
  ('jl-m1', 'M1', 'M1', 7),
  ('jl-m2', 'M2', 'M2', 8),
  ('jl-m3', 'M3', 'M3', 9),
  ('jl-m4', 'M4', 'M4', 10),
  ('jl-m5', 'M5', 'M5', 11),
  ('jl-m6', 'M6', 'M6', 12);

INSERT INTO "PhaseTemplate" ("id", "templateKey", "phaseCode", "phaseName", "sort") VALUES
  ('pt-b-s0', 'BUSINESS', 'S0', '目标客户', 0),
  ('pt-b-s1', 'BUSINESS', 'S1', '已触达', 1),
  ('pt-b-s2', 'BUSINESS', 'S2', '明确需求', 2),
  ('pt-b-s3', 'BUSINESS', 'S3', '方案匹配', 3),
  ('pt-b-s4', 'BUSINESS', 'S4', '预算报价·谈判', 4),
  ('pt-b-s5', 'BUSINESS', 'S5', '立项', 5),
  ('pt-b-s6', 'BUSINESS', 'S6', '采购', 6),
  ('pt-b-s7', 'BUSINESS', 'S7', '签约', 7),
  ('pt-b-s8', 'BUSINESS', 'S8', '交付', 8),
  ('pt-b-s9', 'BUSINESS', 'S9', '验收', 9),
  ('pt-b-s10', 'BUSINESS', 'S10', '回款', 10),
  ('pt-b-s11', 'BUSINESS', 'S11', '售后·续约', 11),
  ('pt-r-r1', 'RND', 'R1', '探索', 0),
  ('pt-r-r2', 'RND', 'R2', '开发', 1),
  ('pt-r-r3', 'RND', 'R3', '测试', 2),
  ('pt-r-r4', 'RND', 'R4', '案例', 3),
  ('pt-r-r5', 'RND', 'R5', 'benchmark', 4),
  ('pt-r-r6', 'RND', 'R6', '结项', 5),
  ('pt-r-r7', 'RND', 'R7', '维护', 6);

-- 从旧 User.department 字符串生成部门
INSERT INTO "Department" ("id", "name")
SELECT 'dept-' || lower(replace(trim("department"), ' ', '-')), trim("department")
FROM "User"
WHERE "department" IS NOT NULL AND trim("department") != ''
GROUP BY trim("department");

-- ========== 3. 重构业务表（保留数据）==========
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
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "User_jobLevelId_fkey" FOREIGN KEY ("jobLevelId") REFERENCES "JobLevel" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_User" (
    "id", "username", "passwordHash", "name", "departmentId",
    "systemRole", "jobLevelId", "status", "createdAt", "updatedAt"
)
SELECT
    u."id", u."username", u."passwordHash", u."name",
    d."id",
    u."role",
    NULL,
    CASE WHEN u."active" = 1 THEN 'ACTIVE' ELSE 'DISABLED' END,
    u."createdAt",
    COALESCE(u."createdAt", CURRENT_TIMESTAMP)
FROM "User" u
LEFT JOIN "Department" d ON d."name" = trim(u."department");
DROP TABLE "User";
ALTER TABLE "new_User" RENAME TO "User";
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");

CREATE TABLE "new_DailyReport" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "reportDate" DATETIME NOT NULL,
    "filledById" TEXT,
    "submittedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "DailyReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DailyReport_filledById_fkey" FOREIGN KEY ("filledById") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_DailyReport" (
    "id", "userId", "reportDate", "filledById",
    "submittedAt", "createdAt", "updatedAt"
)
SELECT
    "id", "userId", "date", NULL,
    "submittedAt", "createdAt", "updatedAt"
FROM "DailyReport";
DROP TABLE "DailyReport";
ALTER TABLE "new_DailyReport" RENAME TO "DailyReport";
CREATE INDEX "DailyReport_userId_reportDate_idx" ON "DailyReport"("userId", "reportDate");
CREATE UNIQUE INDEX "DailyReport_userId_reportDate_key" ON "DailyReport"("userId", "reportDate");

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
    CONSTRAINT "Project_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ProjectCategory" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_Project" (
    "id", "name", "description", "leaderId", "categoryId", "customerId", "code",
    "status", "budgetHours", "startDate", "endDate", "aiContext", "riskNotes",
    "createdAt", "updatedAt"
)
SELECT
    "id", "name", "description", "leaderId", 'cat-rnd', NULL, "code",
    "status", "budgetHours", "startDate", "endDate", "aiContext", "riskNotes",
    "createdAt", COALESCE("createdAt", CURRENT_TIMESTAMP)
FROM "Project";
DROP TABLE "Project";
ALTER TABLE "new_Project" RENAME TO "Project";
CREATE UNIQUE INDEX "Project_code_key" ON "Project"("code");

-- 为已有项目按 RND 模板生成阶段
INSERT INTO "ProjectPhase" ("id", "projectId", "phaseCode", "phaseName", "startDate", "endDate", "status")
SELECT
    'pp-' || p."id" || '-' || pt."phaseCode",
    p."id",
    pt."phaseCode",
    pt."phaseName",
    p."startDate",
    p."endDate",
    'NOT_STARTED'
FROM "Project" p
CROSS JOIN "PhaseTemplate" pt
WHERE pt."templateKey" = 'RND';

CREATE TABLE "new_ProjectMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "projectId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectRoleId" TEXT NOT NULL,
    CONSTRAINT "ProjectMember_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProjectMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ProjectMember_projectRoleId_fkey" FOREIGN KEY ("projectRoleId") REFERENCES "ProjectRole" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_ProjectMember" ("id", "projectId", "userId", "projectRoleId")
SELECT
    pm."id", pm."projectId", pm."userId",
    CASE WHEN p."leaderId" = pm."userId" THEN 'role-solution-leader' ELSE 'role-fde' END
FROM "ProjectMember" pm
JOIN "Project" p ON p."id" = pm."projectId";
DROP TABLE "ProjectMember";
ALTER TABLE "new_ProjectMember" RENAME TO "ProjectMember";
CREATE UNIQUE INDEX "ProjectMember_projectId_userId_key" ON "ProjectMember"("projectId", "userId");

CREATE TABLE "new_DailyReportItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reportId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "workStatusId" TEXT NOT NULL,
    "hours" REAL NOT NULL DEFAULT 0,
    "content" TEXT NOT NULL,
    CONSTRAINT "DailyReportItem_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "DailyReport" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "DailyReportItem_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "DailyReportItem_workStatusId_fkey" FOREIGN KEY ("workStatusId") REFERENCES "WorkStatus" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
INSERT INTO "new_DailyReportItem" ("id", "reportId", "projectId", "workStatusId", "hours", "content")
SELECT
    i."id", i."reportId", i."projectId",
    CASE
        WHEN i."type" = 'LEAVE' OR i."workStatus" = '请假' THEN 'ws-leave'
        WHEN i."workStatus" = '居家办公' THEN 'ws-remote'
        WHEN i."workStatus" = '出差' THEN 'ws-travel'
        WHEN i."workStatus" = '驻场' THEN 'ws-onsite'
        WHEN i."workStatus" = '实验室坐班' THEN 'ws-lab'
        WHEN i."workStatus" = '坐班' THEN 'ws-office'
        ELSE 'ws-office'
    END,
    i."hours",
    i."content"
FROM "DailyReportItem" i;
DROP TABLE "DailyReportItem";
ALTER TABLE "new_DailyReportItem" RENAME TO "DailyReportItem";
CREATE INDEX "DailyReportItem_projectId_idx" ON "DailyReportItem"("projectId");
CREATE UNIQUE INDEX "DailyReportItem_reportId_projectId_key" ON "DailyReportItem"("reportId", "projectId");

PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- ========== 4. 索引 ==========
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");
CREATE UNIQUE INDEX "JobLevel_code_key" ON "JobLevel"("code");
CREATE UNIQUE INDEX "WorkStatus_name_key" ON "WorkStatus"("name");
CREATE UNIQUE INDEX "ProjectCategory_name_key" ON "ProjectCategory"("name");
CREATE INDEX "PhaseTemplate_templateKey_idx" ON "PhaseTemplate"("templateKey");
CREATE UNIQUE INDEX "PhaseTemplate_templateKey_phaseCode_key" ON "PhaseTemplate"("templateKey", "phaseCode");
CREATE INDEX "ProjectPhase_projectId_idx" ON "ProjectPhase"("projectId");
CREATE UNIQUE INDEX "ProjectRole_name_key" ON "ProjectRole"("name");
