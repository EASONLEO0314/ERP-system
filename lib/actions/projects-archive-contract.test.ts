import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const projectsAction = readFileSync("lib/actions/projects.ts", "utf8");
const projectManager = readFileSync("components/projects/project-manager.tsx", "utf8");

assert.match(projectsAction, /export async function archiveProject/);
assert.match(projectsAction, /SystemRole\.SUPER_ADMIN/);
assert.match(projectsAction, /ProjectStatus\.ARCHIVED/);
assert.match(projectsAction, /prisma\.project\.update/);
assert.doesNotMatch(projectsAction, /prisma\.project\.delete(?:Many)?\(/);
assert.match(projectsAction, /confirmationName/);
assert.match(projectsAction, /revalidatePath\("\/projects"\)/);

assert.match(projectManager, /archiveProject/);
assert.match(projectManager, /危险操作/);
assert.match(projectManager, /输入项目名称/);
assert.match(projectManager, /删除后项目不会出现在正常业务列表中/);
assert.match(projectManager, /systemRole === SystemRole\.SUPER_ADMIN/);
assert.match(projectManager, /router\.push\("\/projects"\)/);

console.log("projects archive contract tests passed");
