import assert from "node:assert/strict";
import { Prisma } from "@prisma/client";
import { prisma } from "../lib/prisma";

const model = Prisma.dmmf.datamodel.models.find(
  (candidate) => candidate.name === "WeeklyHoursReview",
);
const idField = model?.fields.find((field) => field.name === "id");
const updatedAtField = model?.fields.find((field) => field.name === "updatedAt");

function getDmmfDefaultName(defaultValue: unknown): string | undefined {
  if (typeof defaultValue !== "object" || defaultValue === null || Array.isArray(defaultValue)) {
    return undefined;
  }

  if (!("name" in defaultValue)) {
    return undefined;
  }

  return typeof defaultValue.name === "string" ? defaultValue.name : undefined;
}

assert.equal(idField?.hasDefaultValue, true, "WeeklyHoursReview.id must be generated automatically");
assert.equal(
  getDmmfDefaultName(idField?.default),
  "cuid",
);
assert.equal(updatedAtField?.isUpdatedAt, true, "WeeklyHoursReview.updatedAt must be maintained automatically");

async function verifyUpsertGeneratesId() {
  const user = await prisma.user.findFirst({ select: { id: true } });
  assert.ok(user, "The integration database must contain at least one user");

  const weekStart = new Date("2099-01-05T00:00:00.000Z");

  try {
    const review = await prisma.weeklyHoursReview.upsert({
      where: { userId_weekStart: { userId: user.id, weekStart } },
      create: {
        userId: user.id,
        reviewerId: user.id,
        weekStart,
        totalHours: 0,
        expectedHours: 40,
        overtimeHours: 0,
      },
      update: { totalHours: 0 },
    });

    assert.ok(review.id);
  } finally {
    await prisma.weeklyHoursReview.deleteMany({
      where: { userId: user.id, weekStart },
    });
    await prisma.$disconnect();
  }
}

verifyUpsertGeneratesId()
  .then(() => console.log("WeeklyHoursReview schema and upsert defaults are valid."))
  .catch(async (error) => {
    await prisma.$disconnect();
    throw error;
  });
