import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("lib/actions/permission-templates.ts", "utf8");

assert.doesNotMatch(source, /\btemplate:\s*\{/);
assert.doesNotMatch(source, /\buser:\s*\{/);
assert.doesNotMatch(source, /\bmembers:\s*\{/);
assert.doesNotMatch(source, /\brules:\s*(?:true|\{)/);

assert.match(source, /\bPermissionTemplate:\s*\{/);
assert.match(source, /\bUser:\s*\{/);
assert.match(source, /\bPermissionTemplateMember:\s*\{/);
assert.match(source, /\bPermissionRule:\s*(?:true|\{)/);

assert.match(source, /id:\s*randomUUID\(\)/);
assert.match(source, /updatedAt:\s*new Date\(\)/);

console.log("permission templates schema contract tests passed");
