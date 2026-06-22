import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const projectsAction = readFileSync("lib/actions/projects.ts", "utf8");
const projectsPage = readFileSync("app/(dashboard)/projects/page.tsx", "utf8");
const quickCreateDialogPath = "components/projects/quick-create-project-dialog.tsx";
const quickCreateDialog = existsSync(quickCreateDialogPath)
  ? readFileSync(quickCreateDialogPath, "utf8")
  : "";
const quickCreateFunction =
  projectsAction.match(
    /export async function quickCreateProject[\s\S]*?\n}\n\nexport async function updateProject/,
  )?.[0] ?? "";

assert.match(projectsAction, /export async function quickCreateProject/);
assert.match(projectsAction, /assertCanCreateProject\(user\)/);
assert.match(projectsAction, /nextProjectCode/);
assert.match(projectsAction, /ProjectStatus\.ACTIVE/);
assert.match(projectsAction, /leaderId:\s*parsed\.data\.leaderId\s*\?\?\s*user\.id/);
assert.doesNotMatch(quickCreateFunction, /phases:\s*\{/);
assert.doesNotMatch(quickCreateFunction, /members:\s*\{/);

assert.match(projectsPage, /QuickCreateProjectDialog/);
assert.match(projectsPage, /BulkProjectImportDialog/);
assert.match(projectsPage, /canCreateProjects/);

assert.match(quickCreateDialog, /添加项目/);
assert.match(quickCreateDialog, /新建项目/);
assert.match(quickCreateDialog, /quickCreateProject/);
assert.match(quickCreateDialog, /项目名称/);
assert.match(quickCreateDialog, /项目类型/);
assert.match(quickCreateDialog, /项目负责人/);
assert.match(quickCreateDialog, /客户/);
assert.match(quickCreateDialog, /备注/);

console.log("projects quick create contract tests passed");
