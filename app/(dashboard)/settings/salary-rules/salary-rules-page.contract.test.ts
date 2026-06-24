import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync("app/(dashboard)/settings/salary-rules/page.tsx", "utf8");

assert.doesNotMatch(page, /<SelectItem\s+value=""/);
assert.match(page, /GLOBAL_RULE_VALUE/);
assert.match(page, /projectId:\s*normalizeOptionalSelectValue/);
assert.match(page, /userId:\s*normalizeOptionalSelectValue/);
assert.match(page, /projectsResult\.projects\.map/);
assert.doesNotMatch(page, /Array\.isArray\(projectsResult\)/);

console.log("salary rules page contract test passed");
