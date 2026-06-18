import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("lib/actions/projects.ts", "utf8");
const start = source.indexOf("export async function getProjectDetail");
const end = source.indexOf("const insightFieldsSchema", start);
const getProjectDetailSource = source.slice(start, end);

assert.match(getProjectDetailSource, /include:\s*\{[\s\S]*\bMilestone:\s*\{/);
assert.doesNotMatch(getProjectDetailSource, /\bmilestones:\s*\{\s*orderBy/);
assert.match(getProjectDetailSource, /milestones:\s*phase\.Milestone/);

assert.match(getProjectDetailSource, /include:\s*\{[\s\S]*\bCustomer:\s*\{/);
assert.doesNotMatch(getProjectDetailSource, /\bcustomer:\s*\{\s*select/);
assert.match(getProjectDetailSource, /customer:\s*project\.Customer/);

console.log("project detail schema contract tests passed");
