import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("lib/actions/users.ts", "utf8");

assert.match(source, /import\s+\{\s*randomUUID\s*\}\s+from\s+"node:crypto"/);
assert.doesNotMatch(source, /\btemplate:\s*\{/);
assert.match(source, /\bPermissionTemplate:\s*\{\s*key:\s*\{\s*in:\s*defaultKeys\s*\}/);
assert.match(source, /permissionTemplateMember\.upsert\(\{[\s\S]*create:\s*\{[\s\S]*id:\s*randomUUID\(\)/);

console.log("users permission template schema contract tests passed");
