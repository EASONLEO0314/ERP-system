import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Prisma } from "@prisma/client";

const customerModel = Prisma.dmmf.datamodel.models.find((model) => model.name === "Customer");
assert.ok(customerModel, "Customer model should exist");

const relationFields = new Set(
  customerModel.fields
    .filter((field) => field.kind === "object")
    .map((field) => field.name),
);
const idField = customerModel.fields.find((field) => field.name === "id");
const updatedAtField = customerModel.fields.find((field) => field.name === "updatedAt");

assert.equal(idField?.hasDefaultValue, true);
assert.equal(updatedAtField?.isUpdatedAt, true);

assert.equal(relationFields.has("User"), true);
assert.equal(relationFields.has("owner"), false);
assert.equal(relationFields.has("Project"), true);

const customersAction = readFileSync("lib/actions/customers.ts", "utf8");
const customerManager = readFileSync("components/customers/customer-manager.tsx", "utf8");

assert.equal(customersAction.includes("owner: { select"), false);
assert.equal(customersAction.includes("projects: true"), false);
assert.equal(customerManager.includes("customer.owner?."), false);
assert.equal(customerManager.includes("_count.projects"), false);

console.log("customers schema contract tests passed");
