import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const dictionaries = readFileSync("lib/actions/dictionaries.ts", "utf8");
const projects = readFileSync("lib/actions/projects.ts", "utf8");
const createProject = readFileSync("lib/projects/create-project.ts", "utf8");
const team = readFileSync("lib/actions/team.ts", "utf8");
const users = readFileSync("lib/actions/users.ts", "utf8");
const permissionService = readFileSync("lib/permission-service.ts", "utf8");
const dictionaryPage = readFileSync("components/settings/dictionary-manager.tsx", "utf8");

assert.match(schema, /model ProjectRole\s*\{[\s\S]*code\s+String\?\s+@unique/);
assert.match(schema, /model ProjectRole\s*\{[\s\S]*enabled\s+Boolean\s+@default\(true\)/);
assert.match(schema, /model ProjectRole\s*\{[\s\S]*isDefault\s+Boolean\s+@default\(false\)/);
assert.match(schema, /model ProjectRoleCategory\s*\{/);
assert.match(schema, /@@unique\(\[projectRoleId,\s*categoryId\]\)/);
assert.match(schema, /model ProjectRolePermissionTemplate\s*\{/);
assert.match(schema, /@@unique\(\[projectRoleId,\s*permissionTemplateId\]\)/);
assert.match(schema, /model PermissionTemplate\s*\{[\s\S]*ProjectRolePermissionTemplate\s+ProjectRolePermissionTemplate\[\]/);
assert.match(schema, /model ProjectCategory\s*\{[\s\S]*ProjectRoleCategory\s+ProjectRoleCategory\[\]/);

assert.match(dictionaries, /projectRoleSchema/);
assert.match(dictionaries, /categoryIds/);
assert.match(dictionaries, /permissionTemplateIds/);
assert.match(dictionaries, /ProjectRoleCategory/);
assert.match(dictionaries, /ProjectRolePermissionTemplate/);

assert.match(projects, /assertProjectRoleAllowedForProject/);
assert.match(projects, /getProjectRolesForProject/);
assert.match(projects, /updateProjectMemberRole/);
assert.match(createProject, /getDefaultProjectRoleForCategory/);
assert.match(permissionService, /ProjectRolePermissionTemplate/);
assert.doesNotMatch(projects, /where:\s*\{\s*name:\s*"FDE"\s*\}/);
assert.doesNotMatch(team, /where:\s*\{\s*name:\s*"FDE"\s*\}/);
assert.doesNotMatch(users, /where:\s*\{\s*name:\s*"FDE"\s*\}/);

assert.match(dictionaryPage, /roleCode/);
assert.match(dictionaryPage, /roleEnabled/);
assert.match(dictionaryPage, /roleIsDefault/);
assert.match(dictionaryPage, /roleCategoryIds/);
assert.match(dictionaryPage, /rolePermissionTemplateIds/);

console.log("project roles schema contract tests passed");
