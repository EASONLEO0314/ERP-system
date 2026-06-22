import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const projectsAction = readFileSync("lib/actions/projects.ts", "utf8");

const getProjectsFunction =
  projectsAction.match(
    /export async function getProjects[\s\S]*?\n}\n\nexport type ProjectDetailData/,
  )?.[0] ?? "";
const getProjectDetailFunction =
  projectsAction.match(
    /export async function getProjectDetail[\s\S]*?\n}\n\nexport async function getProjectReports/,
  )?.[0] ?? "";

assert.doesNotMatch(getProjectsFunction, /projectManagementScope\.projectNameIn/);
assert.doesNotMatch(getProjectsFunction, /where\.name\s*=\s*\{\s*in:/);
assert.doesNotMatch(getProjectDetailFunction, /projectManagementScope\.projectNameIn/);
assert.doesNotMatch(getProjectDetailFunction, /projectNameIn\.includes/);

console.log("manual project visibility contract tests passed");
