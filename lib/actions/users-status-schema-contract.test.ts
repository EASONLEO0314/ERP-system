import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("lib/actions/users.ts", "utf8");

assert.doesNotMatch(source, /UserStatus\.DISABLED/);
assert.match(
  source,
  /target\.status\s*===\s*UserStatus\.ACTIVE\s*\?\s*UserStatus\.INACTIVE\s*:\s*UserStatus\.ACTIVE/,
);

console.log("users status schema contract tests passed");
