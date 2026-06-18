import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const schema = readFileSync("prisma/schema.prisma", "utf8");

assert.match(schema, /model SalaryRecordSnapshot\s*\{/);
assert.match(schema, /salaryRecordSnapshots\s+SalaryRecordSnapshot\[\]/);
assert.match(schema, /salaryDetails\s+Json/);
assert.match(schema, /ruleSnapshot\s+Json/);
assert.match(schema, /@@unique\(\[userId,\s*period\]\)/);

const migrationPath =
  "prisma/migrations/20260618090000_add_salary_record_snapshot/migration.sql";
assert.equal(existsSync(migrationPath), true);

const migration = readFileSync(migrationPath, "utf8");
assert.match(migration, /CREATE TABLE "SalaryRecordSnapshot"/);
assert.match(migration, /CREATE UNIQUE INDEX "SalaryRecordSnapshot_userId_period_key"/);

console.log("salary record snapshot schema tests passed");
