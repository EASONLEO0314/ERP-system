import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");
const action = readFileSync("lib/actions/milestones.ts", "utf8");
const aiContext = readFileSync("lib/ai/context/builders.ts", "utf8");

assert.match(schema, /model Milestone\s*\{[\s\S]*id\s+String\s+@id @default\(cuid\(\)\)/);
assert.match(schema, /model Milestone\s*\{[\s\S]*ProjectPhase\s+ProjectPhase\s+@relation/);

assert.match(action, /include:\s*\{\s*ProjectPhase:\s*\{\s*select:\s*\{\s*projectId:\s*true\s*\}/);
assert.doesNotMatch(action, /include:\s*\{\s*phase:/);
assert.doesNotMatch(action, /\.phase\.projectId/);
assert.match(action, /\.ProjectPhase\.projectId/);

assert.match(aiContext, /Milestone:\s*\{\s*orderBy:\s*\{\s*dueDate:\s*"asc"\s*\}/);
assert.match(aiContext, /phase\.Milestone\.map/);
assert.doesNotMatch(aiContext, /milestones:\s*\{\s*orderBy/);
assert.doesNotMatch(aiContext, /phase\.milestones/);

console.log("milestones schema contract tests passed");
