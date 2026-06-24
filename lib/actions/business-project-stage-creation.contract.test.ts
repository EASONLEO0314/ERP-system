import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const stageService = readFileSync("lib/business-project-stages.ts", "utf8");
const createProject = readFileSync("lib/projects/create-project.ts", "utf8");
const projectActions = readFileSync("lib/actions/projects.ts", "utf8");
const csvImport = readFileSync("prisma/import-projects-from-csv.ts", "utf8");
const bulkImport = readFileSync("lib/actions/bulk-project-import.ts", "utf8");

assert.match(stageService, /export async function ensureBusinessProjectStages/);
assert.match(stageService, /templateKey:\s*"BUSINESS"/);
assert.match(stageService, /PhaseStatus\.IN_PROGRESS/);
assert.match(stageService, /PhaseStatus\.NOT_STARTED/);
assert.match(stageService, /companyExperienceNotes:\s*""/);
assert.match(stageService, /phaseCode:\s*template\.phaseCode/);
assert.match(stageService, /stageGoal:\s*template\.stageGoal/);
assert.match(stageService, /skipDuplicates:\s*true/);

assert.match(createProject, /ensureBusinessProjectStages/);
assert.match(projectActions, /ensureBusinessProjectStages/);
assert.match(projectActions, /quickCreateProject[\s\S]*ensureBusinessProjectStages/);
assert.match(csvImport, /ensureBusinessProjectStages/);
assert.match(bulkImport, /ensureBusinessProjectStages/);

console.log("business project stage creation contract tests passed");
