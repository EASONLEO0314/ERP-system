import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("lib/actions/category-business-rules.ts", "utf8");

assert.match(source, /import\s+\{\s*randomUUID\s*\}\s+from\s+"node:crypto"/);
assert.match(source, /projectCategoryBusinessRule\.create\(\{[\s\S]*data:\s*\{[\s\S]*id:\s*randomUUID\(\)/);
assert.match(source, /projectCategoryBusinessRule\.create\(\{[\s\S]*data:\s*\{[\s\S]*updatedAt:\s*now/);
assert.match(source, /userCategoryBusinessRule\.create\(\{[\s\S]*data:\s*\{[\s\S]*id:\s*randomUUID\(\)/);
assert.match(source, /userCategoryBusinessRule\.create\(\{[\s\S]*data:\s*\{[\s\S]*updatedAt:\s*now/);
assert.doesNotMatch(source, /include:\s*\{\s*category:\s*true\s*\}/);
assert.match(source, /include:\s*\{\s*ProjectCategory:\s*true\s*\}/);

console.log("category business rules schema contract tests passed");
