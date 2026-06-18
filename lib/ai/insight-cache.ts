import { addHours } from "date-fns";
import { AI_INSIGHT_TTL_HOURS } from "@/lib/config";
import { prisma } from "@/lib/prisma";

export async function getCachedInsight(scope: string, scopeKey: string) {
  const row = await prisma.aiInsight.findUnique({
    where: { scope_scopeKey: { scope, scopeKey } },
  });

  if (!row || row.expiresAt < new Date()) {
    return null;
  }

  return row.content;
}

export async function getOrGenerateInsight(
  scope: string,
  scopeKey: string,
  generate: () => Promise<string>,
  force = false,
) {
  if (!force) {
    const cached = await getCachedInsight(scope, scopeKey);
    if (cached) {
      return { content: cached, cached: true };
    }
  }

  const content = await generate();
  const expiresAt = addHours(new Date(), AI_INSIGHT_TTL_HOURS);

  await prisma.aiInsight.upsert({
    where: { scope_scopeKey: { scope, scopeKey } },
    create: { scope, scopeKey, content, expiresAt },
    update: { content, generatedAt: new Date(), expiresAt },
  });

  return { content, cached: false };
}
