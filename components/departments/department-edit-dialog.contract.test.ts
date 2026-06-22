import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const editDialog = readFileSync("components/departments/department-edit-dialog.tsx", "utf8");

assert.match(editDialog, /import\s*\{[\s\S]*\bForm\b[\s\S]*\}\s*from\s*"@\/components\/ui\/form"/);
assert.match(editDialog, /<Form\s+\{\.\.\.form\}>/);
assert.doesNotMatch(editDialog, /<SelectItem\s+value=""/);
assert.match(editDialog, /NO_PARENT_VALUE/);

console.log("department edit dialog contract test passed");
