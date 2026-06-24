import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { Prisma } from "@prisma/client";

const projectModel = Prisma.dmmf.datamodel.models.find((model) => model.name === "Project");
assert.ok(projectModel, "Project model should exist");

const projectFields = new Set(projectModel.fields.map((field) => field.name));
for (const field of [
  "externalProjectName",
  "customerNameSnapshot",
  "customerType",
  "requirementClarity",
  "budgetStatus",
  "salesStage",
  "horizontalStatus",
]) {
  assert.equal(projectFields.has(field), true, `Project should include ${field}`);
}

assert.equal(existsSync("prisma/import-project-info-from-xlsx.ts"), true);

const projectsAction = readFileSync("lib/actions/projects.ts", "utf8");
for (const field of [
  "customerType",
  "requirementClarity",
  "budgetStatus",
  "salesStage",
  "horizontalStatus",
]) {
  assert.match(projectsAction, new RegExp(`${field}\\?: string`));
}

const projectManager = readFileSync("components/projects/project-manager.tsx", "utf8");
for (const label of [
  "业务项目名称",
  "客户类型",
  "需求清晰度",
  "客户预算状态",
  "销售阶段",
  "横向状态",
]) {
  assert.match(projectManager, new RegExp(label));
}

const businessInfoOptions = readFileSync("lib/project-business-info-options.ts", "utf8");
assert.match(businessInfoOptions, /Dx-L/);
assert.match(businessInfoOptions, /Dx-P/);

const quickCreateDialog = readFileSync("components/projects/quick-create-project-dialog.tsx", "utf8");
const projectEditDialog = readFileSync("components/projects/project-edit-dialog.tsx", "utf8");
const importScript = readFileSync("prisma/import-project-info-from-xlsx.ts", "utf8");
for (const source of [projectsAction, projectManager, quickCreateDialog, projectEditDialog, importScript]) {
  assert.doesNotMatch(source, /businessOwnerSnapshot|ownerNameSnapshot/);
}

console.log("project business info contract tests passed");
