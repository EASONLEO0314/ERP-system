import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const projectActions = readFileSync("lib/actions/projects.ts", "utf8");
const projectManager = readFileSync("components/projects/project-manager.tsx", "utf8");

for (const field of [
  "stageGoal",
  "nextStageGoal",
  "deliverables",
  "arResponsibilities",
  "collaborativeRoles",
  "companyExperience",
]) {
  assert.match(schema + projectActions + projectManager, new RegExp(field));
}

assert.match(schema, /@@unique\(\[projectId,\s*phaseCode\]\)/);
assert.match(projectActions, /updateProjectPhase/);
assert.match(projectActions, /assertCanEditProject/);
assert.match(projectManager, /BusinessStagePanel/);
assert.match(projectManager, /currentStage/);

console.log("business project stages contract tests passed");
