import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync("app/(dashboard)/settings/sick-leave-rules/page.tsx", "utf8");
const action = readFileSync("lib/actions/sick-leave-rules.ts", "utf8");
const schema = readFileSync("prisma/schema.prisma", "utf8");
const sickLeaveTemplateModel =
  schema.match(/model SickLeaveRuleTemplate\s*\{[\s\S]*?\n\}/)?.[0] ?? "";

assert.doesNotMatch(page, /getProjects/);
assert.doesNotMatch(page, /projects,\s*setProjects/);
assert.doesNotMatch(page, /name="projectId"/);
assert.doesNotMatch(page, /name="userId"/);
assert.doesNotMatch(page, /formData\.get\("projectId"\)/);
assert.doesNotMatch(page, /formData\.get\("userId"\)/);
assert.doesNotMatch(page, /关联项目|关联用户|projectName|userName/);

assert.match(page, /name:\s*\(formData\.get\("name"\)/);
assert.match(page, /enabled:\s*formData\.get\("enabled"\) !== "false"/);
assert.match(page, /brackets:/);
assert.match(page, /effectiveFrom:/);
assert.match(page, /effectiveTo:/);
assert.match(page, /remark:/);

assert.match(action, /sickLeaveRuleTemplate\.findMany/);
assert.match(sickLeaveTemplateModel, /segments\s+SickLeaveRuleSegment\[\]/);
assert.doesNotMatch(sickLeaveTemplateModel, /projectId/);

console.log("sick leave rules page contract test passed");
