import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { Prisma } from "@prisma/client";

const customerModel = Prisma.dmmf.datamodel.models.find((model) => model.name === "Customer");
const supplierModel = Prisma.dmmf.datamodel.models.find((model) => model.name === "Supplier");

assert.ok(customerModel, "Customer model should exist");
assert.ok(supplierModel, "Supplier model should exist as a separate business object");

const customerFields = new Set(customerModel.fields.map((field) => field.name));
for (const field of [
  "invoiceTitle",
  "invoiceAccount",
  "invoiceBank",
  "taxId",
  "address",
  "phone",
]) {
  assert.equal(customerFields.has(field), true, `Customer should include ${field}`);
}

const supplierFields = new Set(supplierModel.fields.map((field) => field.name));
for (const field of [
  "name",
  "bankAccountName",
  "bankAccountNumber",
  "bankName",
  "address",
  "contactName",
  "phone",
  "companyEntity",
]) {
  assert.equal(supplierFields.has(field), true, `Supplier should include ${field}`);
}

assert.equal(existsSync("lib/actions/suppliers.ts"), true);
assert.equal(existsSync("app/(dashboard)/suppliers/page.tsx"), true);
assert.equal(existsSync("components/suppliers/supplier-manager.tsx"), true);

const customerManager = readFileSync("components/customers/customer-manager.tsx", "utf8");
for (const label of ["社会信用代码", "开票户名", "开票账号", "开票开户行", "地址", "电话"]) {
  assert.match(customerManager, new RegExp(label), `Customer UI should show ${label}`);
}

const navigation = readFileSync("lib/navigation.ts", "utf8");
assert.match(navigation, /\/suppliers/);
assert.match(navigation, /供应商列表/);

console.log("customer supplier schema contract tests passed");
