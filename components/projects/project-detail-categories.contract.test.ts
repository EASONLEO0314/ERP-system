import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const detailPage = readFileSync("app/(dashboard)/projects/[id]/page.tsx", "utf8");
const projectManager = readFileSync("components/projects/project-manager.tsx", "utf8");

assert.match(detailPage, /getProjectCategories/);
assert.match(detailPage, /categories=\{categories\}/);
assert.match(projectManager, /categories:\s*CategoryOption\[\]/);
assert.match(projectManager, /categories=\{categories\}/);
assert.doesNotMatch(projectManager, /categories=\{\[\{ id: project\.category\.id, name: project\.category\.name \}\]\}/);

console.log("project detail categories contract passed");
