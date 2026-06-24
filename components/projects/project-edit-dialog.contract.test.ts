import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editDialog = readFileSync("components/projects/project-edit-dialog.tsx", "utf8");

assert.match(editDialog, /import\s+\{[\s\S]*\bForm\b[\s\S]*\}\s+from\s+"@\/components\/ui\/form"/);
assert.match(editDialog, /<Form\s+\{\.\.\.form\}>/);
assert.match(editDialog, /<form\s+onSubmit=\{form\.handleSubmit\(onSubmit\)\}/);

console.log("project edit dialog form provider contract passed");
