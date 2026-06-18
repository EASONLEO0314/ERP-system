-- CreateTable
CREATE TABLE "PermissionTemplate" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isSystem" BOOLEAN NOT NULL DEFAULT false,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "PermissionTemplateMember" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "templateId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PermissionTemplateMember_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "PermissionTemplate" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PermissionTemplateMember_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PermissionRule" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "templateId" TEXT NOT NULL,
    "resource" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'NONE',
    "scope" TEXT NOT NULL DEFAULT 'NONE',
    "actions" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "PermissionRule_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "PermissionTemplate" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "PermissionTemplate_key_key" ON "PermissionTemplate"("key");

-- CreateIndex
CREATE INDEX "PermissionTemplate_isSystem_sort_idx" ON "PermissionTemplate"("isSystem", "sort");

-- CreateIndex
CREATE UNIQUE INDEX "PermissionTemplateMember_templateId_userId_key" ON "PermissionTemplateMember"("templateId", "userId");

-- CreateIndex
CREATE INDEX "PermissionTemplateMember_userId_idx" ON "PermissionTemplateMember"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "PermissionRule_templateId_resource_key" ON "PermissionRule"("templateId", "resource");

-- CreateIndex
CREATE INDEX "PermissionRule_resource_idx" ON "PermissionRule"("resource");

-- Default system templates
INSERT INTO "PermissionTemplate" ("id", "key", "name", "description", "isSystem", "sort", "updatedAt")
VALUES
  ('pt-super-admin', 'system-super-admin', '超级管理员', '系统默认模板：拥有全部模块和全部数据权限。', true, 0, CURRENT_TIMESTAMP),
  ('pt-leader', 'system-leader', '项目负责人', '系统默认模板：管理自己负责项目和团队范围数据。', true, 1, CURRENT_TIMESTAMP),
  ('pt-member', 'system-member', '执行人', '系统默认模板：填报日报并查看本人相关项目。', true, 2, CURRENT_TIMESTAMP),
  ('pt-sales', 'system-sales', '销售', '系统默认模板：维护自己负责客户和相关业务项目。', true, 3, CURRENT_TIMESTAMP);

-- Super admin rules
INSERT INTO "PermissionRule" ("id", "templateId", "resource", "level", "scope", "actions", "updatedAt")
VALUES
  ('ptr-admin-project', 'pt-super-admin', 'PROJECT', 'MANAGE', 'ALL', '["create","edit","delete","member","milestone"]', CURRENT_TIMESTAMP),
  ('ptr-admin-customer', 'pt-super-admin', 'CUSTOMER', 'MANAGE', 'ALL', '["create","edit","delete"]', CURRENT_TIMESTAMP),
  ('ptr-admin-report', 'pt-super-admin', 'REPORT', 'MANAGE', 'ALL', '["fill","proxy","export"]', CURRENT_TIMESTAMP),
  ('ptr-admin-analytics', 'pt-super-admin', 'ANALYTICS', 'MANAGE', 'ALL', '["view"]', CURRENT_TIMESTAMP),
  ('ptr-admin-team', 'pt-super-admin', 'TEAM', 'MANAGE', 'ALL', '["view","edit"]', CURRENT_TIMESTAMP),
  ('ptr-admin-user', 'pt-super-admin', 'USER', 'MANAGE', 'ALL', '["create","edit","delete"]', CURRENT_TIMESTAMP),
  ('ptr-admin-dictionary', 'pt-super-admin', 'DICTIONARY', 'MANAGE', 'ALL', '["edit"]', CURRENT_TIMESTAMP),
  ('ptr-admin-audit', 'pt-super-admin', 'AUDIT_LOG', 'READ', 'ALL', '["view"]', CURRENT_TIMESTAMP),
  ('ptr-admin-export', 'pt-super-admin', 'EXPORT', 'MANAGE', 'ALL', '["reports"]', CURRENT_TIMESTAMP),
  ('ptr-admin-ai', 'pt-super-admin', 'AI', 'MANAGE', 'ALL', '["use"]', CURRENT_TIMESTAMP),
  ('ptr-admin-permission', 'pt-super-admin', 'PERMISSION_TEMPLATE', 'MANAGE', 'ALL', '["create","edit","delete","member"]', CURRENT_TIMESTAMP),
  ('ptr-admin-health', 'pt-super-admin', 'PROJECT_HEALTH', 'MANAGE', 'ALL', '["view"]', CURRENT_TIMESTAMP);

-- Project leader rules
INSERT INTO "PermissionRule" ("id", "templateId", "resource", "level", "scope", "actions", "updatedAt")
VALUES
  ('ptr-leader-project', 'pt-leader', 'PROJECT', 'EDIT', 'RELATED', '["edit","member","milestone"]', CURRENT_TIMESTAMP),
  ('ptr-leader-customer', 'pt-leader', 'CUSTOMER', 'READ', 'RELATED', '["view"]', CURRENT_TIMESTAMP),
  ('ptr-leader-report', 'pt-leader', 'REPORT', 'EDIT', 'RELATED', '["fill","proxy"]', CURRENT_TIMESTAMP),
  ('ptr-leader-analytics', 'pt-leader', 'ANALYTICS', 'READ', 'TEAM', '["view"]', CURRENT_TIMESTAMP),
  ('ptr-leader-team', 'pt-leader', 'TEAM', 'READ', 'TEAM', '["view"]', CURRENT_TIMESTAMP),
  ('ptr-leader-user', 'pt-leader', 'USER', 'EDIT', 'TEAM', '["edit"]', CURRENT_TIMESTAMP),
  ('ptr-leader-export', 'pt-leader', 'EXPORT', 'READ', 'TEAM', '["reports"]', CURRENT_TIMESTAMP),
  ('ptr-leader-ai', 'pt-leader', 'AI', 'READ', 'RELATED', '["use"]', CURRENT_TIMESTAMP),
  ('ptr-leader-health', 'pt-leader', 'PROJECT_HEALTH', 'READ', 'RELATED', '["view"]', CURRENT_TIMESTAMP);

-- Member rules
INSERT INTO "PermissionRule" ("id", "templateId", "resource", "level", "scope", "actions", "updatedAt")
VALUES
  ('ptr-member-project', 'pt-member', 'PROJECT', 'READ', 'RELATED', '["view"]', CURRENT_TIMESTAMP),
  ('ptr-member-report', 'pt-member', 'REPORT', 'EDIT', 'OWN', '["fill"]', CURRENT_TIMESTAMP),
  ('ptr-member-ai', 'pt-member', 'AI', 'READ', 'OWN', '["use"]', CURRENT_TIMESTAMP);

-- Sales rules
INSERT INTO "PermissionRule" ("id", "templateId", "resource", "level", "scope", "actions", "updatedAt")
VALUES
  ('ptr-sales-project', 'pt-sales', 'PROJECT', 'READ', 'RELATED', '["view"]', CURRENT_TIMESTAMP),
  ('ptr-sales-customer', 'pt-sales', 'CUSTOMER', 'EDIT', 'OWN', '["create","edit"]', CURRENT_TIMESTAMP),
  ('ptr-sales-report', 'pt-sales', 'REPORT', 'EDIT', 'OWN', '["fill"]', CURRENT_TIMESTAMP),
  ('ptr-sales-ai', 'pt-sales', 'AI', 'READ', 'OWN', '["use"]', CURRENT_TIMESTAMP);

-- Migrate existing users into default templates by their legacy system role.
INSERT INTO "PermissionTemplateMember" ("id", "templateId", "userId", "createdAt")
SELECT 'ptm-super-admin-' || "id", 'pt-super-admin', "id", CURRENT_TIMESTAMP
FROM "User"
WHERE "systemRole" = 'SUPER_ADMIN';

INSERT INTO "PermissionTemplateMember" ("id", "templateId", "userId", "createdAt")
SELECT 'ptm-leader-' || "id", 'pt-leader', "id", CURRENT_TIMESTAMP
FROM "User"
WHERE "systemRole" = 'LEADER';

INSERT INTO "PermissionTemplateMember" ("id", "templateId", "userId", "createdAt")
SELECT 'ptm-member-' || "id", 'pt-member', "id", CURRENT_TIMESTAMP
FROM "User"
WHERE "systemRole" = 'MEMBER';

INSERT INTO "PermissionTemplateMember" ("id", "templateId", "userId", "createdAt")
SELECT 'ptm-sales-' || "id", 'pt-sales', "id", CURRENT_TIMESTAMP
FROM "User"
WHERE "systemRole" = 'SALES';
