import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");

assert.match(schema, /model SalaryRecordSnapshot\s*\{/);
assert.match(schema, /salaryRecordSnapshots\s+SalaryRecordSnapshot\[\]/);
assert.match(schema, /salaryDetails\s+Json/);
assert.match(schema, /ruleSnapshot\s+Json/);
assert.match(schema, /@@unique\(\[userId,\s*period\]\)/);

const migration = readdirSync("prisma/migrations", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => readFileSync(`prisma/migrations/${entry.name}/migration.sql`, "utf8"))
  .join("\n");
assert.match(migration, /CREATE TABLE "SalaryRecordSnapshot"/);
assert.match(migration, /CREATE UNIQUE INDEX "SalaryRecordSnapshot_userId_period_key"/);

console.log("salary record snapshot schema tests passed");
