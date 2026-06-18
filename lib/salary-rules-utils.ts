import type { SalaryRuleConfig } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function getValidSalaryRuleForUser(
  userId: string,
  date: Date,
): Promise<SalaryRuleConfig | null> {
  const rules = await prisma.salaryRuleConfig.findMany({
    where: {
      OR: [{ userId }, { userId: null, projectId: null }],
    },
    orderBy: [{ userId: "desc" }, { effectiveFrom: "desc" }],
  });

  return findValidRule(rules, date);
}

export async function getValidSalaryRuleForProject(
  projectId: string,
  date: Date,
): Promise<SalaryRuleConfig | null> {
  const rules = await prisma.salaryRuleConfig.findMany({
    where: {
      OR: [{ projectId }, { userId: null, projectId: null }],
    },
    orderBy: [{ projectId: "desc" }, { effectiveFrom: "desc" }],
  });

  return findValidRule(rules, date);
}

export async function checkSalaryRuleConflicts(newRule: {
  id?: string;
  userId: string | null;
  projectId: string | null;
  effectiveFrom: Date;
  effectiveTo: Date | null;
}): Promise<string[]> {
  const existingRules = await prisma.salaryRuleConfig.findMany({
    where: {
      ...(newRule.id ? { NOT: { id: newRule.id } } : {}),
      userId: newRule.userId,
      projectId: newRule.projectId,
    },
    select: {
      id: true,
      effectiveFrom: true,
      effectiveTo: true,
    },
  });

  const newStart = new Date(newRule.effectiveFrom);
  const newEnd = newRule.effectiveTo ? new Date(newRule.effectiveTo) : null;

  return existingRules
    .filter((rule) => {
      const existingStart = new Date(rule.effectiveFrom);
      const existingEnd = rule.effectiveTo ? new Date(rule.effectiveTo) : null;
      return rangesOverlap(newStart, newEnd, existingStart, existingEnd);
    })
    .map((rule) => rule.id);
}

function findValidRule(
  rules: SalaryRuleConfig[],
  date: Date,
): SalaryRuleConfig | null {
  return (
    rules.find((rule) =>
      rangesOverlap(date, date, rule.effectiveFrom, rule.effectiveTo),
    ) ?? null
  );
}

function rangesOverlap(
  startA: Date,
  endA: Date | null,
  startB: Date,
  endB: Date | null,
): boolean {
  const maxDate = new Date(8640000000000000);
  return startA <= (endB ?? maxDate) && startB <= (endA ?? maxDate);
}
