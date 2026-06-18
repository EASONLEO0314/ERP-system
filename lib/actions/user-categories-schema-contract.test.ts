import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("lib/actions/user-categories.ts", "utf8");

assert.match(source, /import\s+\{\s*randomUUID\s*\}\s+from\s+"node:crypto"/);
assert.match(source, /userCategory\.create\(\{[\s\S]*data:\s*\{[\s\S]*id:\s*randomUUID\(\)/);
assert.match(source, /userCategory\.create\(\{[\s\S]*data:\s*\{[\s\S]*updatedAt:\s*now/);

console.log("user categories schema contract tests passed");
