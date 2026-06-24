import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const customerManager = readFileSync(
  "components/customers/customer-manager.tsx",
  "utf8",
);

assert.doesNotMatch(
  customerManager,
  /<DialogTrigger(?![^>]*\brender=)[^>]*>\s*<Button\b/,
  "DialogTrigger must render the Button directly instead of nesting a button inside a button.",
);

assert.doesNotMatch(
  customerManager,
  /<Link[^>]*>\s*<Button\b/,
  "Links in the customer list must not wrap Button because that creates nested interactive elements.",
);

console.log("customer manager DOM contract tests passed");
