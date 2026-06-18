import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("components/projects/project-manager.tsx", "utf8");

assert.match(source, /<TableHead[^>]*>操作<\/TableHead>/);
assert.match(source, />\s*查看\s*<\/Link>/);
assert.match(source, /href=\{`\/projects\/\$\{p\.id\}`\}|href=\{"\/projects\/" \+ p\.id\}/);

console.log("project-manager view entry test passed");
