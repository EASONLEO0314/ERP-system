PRAGMA foreign_keys=OFF;

CREATE TABLE "new_ProjectRole" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "name" TEXT NOT NULL,
  "code" TEXT,
  "enabled" BOOLEAN NOT NULL DEFAULT true,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "sort" INTEGER NOT NULL DEFAULT 0,
  "remark" TEXT,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO "new_ProjectRole" ("id", "name", "code", "enabled", "isDefault", "sort", "remark", "createdAt", "updatedAt")
SELECT
  "id",
  "name",
  CASE
    WHEN "name" = '销售' THEN 'SALES'
    WHEN "name" = '解决方案负责人' THEN 'SOLUTION_LEADER'
    WHEN "name" = '领域专家' THEN 'DOMAIN_EXPERT'
    WHEN "name" = 'FDE' THEN 'FDE'
    WHEN "name" = '本体论工程师' THEN 'ONTOLOGY_ENGINEER'
    WHEN "name" = '产品经理' THEN 'PM'
    WHEN "name" = '数据工程师' THEN 'DATA_ENGINEER'
    WHEN "name" = '产品工程师' THEN 'PRODUCT_ENGINEER'
    WHEN "name" = '测试工程师' THEN 'QA'
    WHEN "name" = 'AI架构师' THEN 'AI_ARCHITECT'
    WHEN "name" = 'AI4S' THEN 'AI4S'
    WHEN "name" = '大客户经理' THEN 'KAM'
    ELSE upper(replace(replace("name", ' ', '_'), '-', '_'))
  END,
  true,
  CASE WHEN "name" = 'FDE' THEN true ELSE false END,
  "sort",
  NULL,
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "ProjectRole";

DROP TABLE "ProjectRole";
ALTER TABLE "new_ProjectRole" RENAME TO "ProjectRole";

CREATE UNIQUE INDEX "ProjectRole_name_key" ON "ProjectRole"("name");
CREATE UNIQUE INDEX "ProjectRole_code_key" ON "ProjectRole"("code");

PRAGMA foreign_keys=ON;

CREATE TABLE "ProjectRoleCategory" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectRoleId" TEXT NOT NULL,
  "categoryId" TEXT NOT NULL,
  "isDefault" BOOLEAN NOT NULL DEFAULT false,
  "sort" INTEGER NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectRoleCategory_projectRoleId_fkey" FOREIGN KEY ("projectRoleId") REFERENCES "ProjectRole" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ProjectRoleCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ProjectCategory" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "ProjectRolePermissionTemplate" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "projectRoleId" TEXT NOT NULL,
  "permissionTemplateId" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProjectRolePermissionTemplate_projectRoleId_fkey" FOREIGN KEY ("projectRoleId") REFERENCES "ProjectRole" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ProjectRolePermissionTemplate_permissionTemplateId_fkey" FOREIGN KEY ("permissionTemplateId") REFERENCES "PermissionTemplate" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

INSERT INTO "ProjectRoleCategory" ("id", "projectRoleId", "categoryId", "isDefault", "sort", "createdAt", "updatedAt")
SELECT
  'prc-' || pr."id" || '-' || pc."id",
  pr."id",
  pc."id",
  CASE
    WHEN pc."templateKey" = 'BUSINESS' AND pr."name" = '销售' THEN true
    WHEN pc."templateKey" <> 'BUSINESS' AND pr."name" = 'FDE' THEN true
    ELSE false
  END,
  pr."sort",
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "ProjectRole" pr
CROSS JOIN "ProjectCategory" pc;

INSERT INTO "ProjectRolePermissionTemplate" ("id", "projectRoleId", "permissionTemplateId", "createdAt")
SELECT 'prpt-' || pr."id" || '-pt-sales', pr."id", 'pt-sales', CURRENT_TIMESTAMP
FROM "ProjectRole" pr
WHERE pr."name" = '销售' AND EXISTS (SELECT 1 FROM "PermissionTemplate" WHERE "id" = 'pt-sales');

INSERT INTO "ProjectRolePermissionTemplate" ("id", "projectRoleId", "permissionTemplateId", "createdAt")
SELECT 'prpt-' || pr."id" || '-pt-leader', pr."id", 'pt-leader', CURRENT_TIMESTAMP
FROM "ProjectRole" pr
WHERE pr."name" = '解决方案负责人' AND EXISTS (SELECT 1 FROM "PermissionTemplate" WHERE "id" = 'pt-leader');

CREATE UNIQUE INDEX "ProjectRoleCategory_projectRoleId_categoryId_key" ON "ProjectRoleCategory"("projectRoleId", "categoryId");
CREATE INDEX "ProjectRoleCategory_categoryId_isDefault_idx" ON "ProjectRoleCategory"("categoryId", "isDefault");
CREATE INDEX "ProjectRoleCategory_projectRoleId_idx" ON "ProjectRoleCategory"("projectRoleId");

CREATE UNIQUE INDEX "ProjectRolePermissionTemplate_projectRoleId_permissionTemplateId_key" ON "ProjectRolePermissionTemplate"("projectRoleId", "permissionTemplateId");
CREATE INDEX "ProjectRolePermissionTemplate_permissionTemplateId_idx" ON "ProjectRolePermissionTemplate"("permissionTemplateId");
CREATE INDEX "ProjectRolePermissionTemplate_projectRoleId_idx" ON "ProjectRolePermissionTemplate"("projectRoleId");
