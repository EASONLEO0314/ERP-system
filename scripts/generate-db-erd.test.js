const assert = require("node:assert/strict");
const { test } = require("node:test");

const { parsePrismaSchema } = require("./generate-db-erd");

test("parses models, scalar fields, and relation edges", () => {
  const schema = `
model User {
  id       String    @id
  reports  Report[]
}

model Report {
  id     String @id
  userId String
  user   User   @relation(fields: [userId], references: [id], onDelete: Cascade)
}
`;

  const parsed = parsePrismaSchema(schema);

  assert.deepEqual(
    parsed.models.map((model) => model.name),
    ["User", "Report"],
  );
  assert.deepEqual(
    parsed.models.find((model) => model.name === "Report").fields.map((field) => field.name),
    ["id", "userId", "user"],
  );
  assert.deepEqual(parsed.edges, [
    {
      from: "Report",
      to: "User",
      field: "user",
      fields: ["userId"],
      references: ["id"],
      onDelete: "Cascade",
    },
  ]);
});
