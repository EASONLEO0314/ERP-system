import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync("app/(dashboard)/salary-calculator/page.tsx", "utf8");

assert.match(source, /const \[loading,\s*setLoading\] = useState\(false\)/);
assert.match(source, /setLoading\(true\)/);
assert.match(source, /setLoading\(false\)/);
assert.doesNotMatch(source, /fetch\(`\/api\/users\/\$\{selectedUserId\}`\)/);
assert.match(source, /getSalaryPreviewForDate/);
assert.match(source, /PayrollCalculationResult/);
assert.match(source, /LabeledSelectValue/);
assert.match(source, /userItems/);
assert.match(source, /departmentName/);
assert.match(source, /jobLevel/);
assert.doesNotMatch(source, /<SelectValue placeholder="[^"]*"\s*\/>/);
assert.doesNotMatch(source, /SalaryCalculator\.calculateSalary/);

console.log("salary calculator page tests passed");
