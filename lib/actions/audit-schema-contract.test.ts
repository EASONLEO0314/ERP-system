import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const action = readFileSync("lib/actions/audit.ts", "utf8");
const writer = readFileSync("lib/audit.ts", "utf8");
const viewer = readFileSync("components/settings/audit-log-viewer.tsx", "utf8");

assert.match(schema, /model AuditLog\s*\{[\s\S]*id\s+String\s+@id @default\(cuid\(\)\)/);
assert.match(schema, /model AuditLog\s*\{[\s\S]*User\s+User\s+@relation/);

assert.match(action, /include:\s*\{\s*User:\s*\{\s*select:\s*\{/);
assert.doesNotMatch(action, /include:\s*\{\s*user:/);

assert.match(viewer, /log\.User\.name/);
assert.doesNotMatch(viewer, /log\.user\.name/);

assert.doesNotMatch(writer, /id:\s*randomUUID\(\)/);

console.log("audit schema contract tests passed");
