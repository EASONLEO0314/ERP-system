"use server";

import { z } from "zod";
import { chatCompletion } from "@/lib/ai/deepseek";
import { getOrGenerateInsight, getCachedInsight } from "@/lib/ai/insight-cache";
import {
  buildAdminDigestContext,
  buildMemberWeeklyContext,
  buildProjectBriefContext,
  buildReportDraftContext,
} from "@/lib/ai/context/builders";
import {
  ADMIN_DIGEST_SYSTEM,
  MEMBER_WEEKLY_SYSTEM,
  POLISH_CONTENT_SYSTEM,
  PROJECT_BRIEF_SYSTEM,
  REPORT_DRAFT_SYSTEM,
} from "@/lib/ai/prompts";
import { assertAiRateLimit } from "@/lib/ai/rate-limit";
import type { ActionResult } from "@/lib/actions/users";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, ForbiddenError } from "@/lib/errors";
import { getWeekScopeKey } from "@/lib/insights/utils";
import {
  assertCanViewProject,
  assertCanViewScopedAnalytics,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import type { ReportItemInput } from "@/lib/report-validation";

export async function generateMemberWeeklyInsight(force = false): Promise<
  ActionResult & { content?: string }
> {
  try {
    const user = await requireSessionUser();
    await assertAiRateLimit(user.id);

    const scopeKey = `${user.id}:${getWeekScopeKey()}`;
    const context = await buildMemberWeeklyContext(user);

    const { content } = await getOrGenerateInsight(
      "member-week",
      scopeKey,
      async () =>
        chatCompletion([
          { role: "system", content: MEMBER_WEEKLY_SYSTEM },
          { role: "user", content: JSON.stringify(context, null, 2) },
        ]),
      force,
    );

    return { success: true, message: "生成成功", content };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function generateAdminWeeklyDigest(force = false): Promise<
  ActionResult & { content?: string }
> {
  try {
    const user = await requireSessionUser();
    await assertCanViewScopedAnalytics(user);
    await assertAiRateLimit(user.id);

    const scopeKey = `${user.id}:${getWeekScopeKey()}`;
    const context = await buildAdminDigestContext(user);

    const { content } = await getOrGenerateInsight(
      "org-week",
      scopeKey,
      async () =>
        chatCompletion([
          { role: "system", content: ADMIN_DIGEST_SYSTEM },
          { role: "user", content: JSON.stringify(context, null, 2) },
        ]),
      force,
    );

    return { success: true, message: "生成成功", content };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function generateProjectBrief(
  projectId: string,
  force = false,
): Promise<ActionResult & { content?: string }> {
  try {
    const user = await requireSessionUser();
    await assertCanViewProject(user, projectId);
    await assertAiRateLimit(user.id);

    const scopeKey = `${projectId}:${getWeekScopeKey()}`;
    const context = await buildProjectBriefContext(projectId);

    const { content } = await getOrGenerateInsight(
      "project",
      scopeKey,
      async () =>
        chatCompletion([
          { role: "system", content: PROJECT_BRIEF_SYSTEM },
          { role: "user", content: JSON.stringify(context, null, 2) },
        ]),
      force,
    );

    return { success: true, message: "生成成功", content };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function generateReportDraft(): Promise<
  ActionResult & { items?: ReportItemInput[] }
> {
  try {
    const user = await requireSessionUser();
    await assertAiRateLimit(user.id);

    const context = await buildReportDraftContext(user.id);
    const raw = await chatCompletion(
      [
        { role: "system", content: REPORT_DRAFT_SYSTEM },
        { role: "user", content: JSON.stringify(context, null, 2) },
      ],
      { temperature: 0.3 },
    );

    const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim()) as Array<{
      projectName: string;
      type: string;
      hours: number;
      content: string;
    }>;

    const projects = await prisma.project.findMany({
      where: {
        status: "ACTIVE",
        OR: [
          { members: { some: { userId: user.id } } },
          { leaderId: user.id },
        ],
      },
      select: { id: true, name: true },
    });

    const workStatuses = await prisma.workStatus.findMany({
      orderBy: [{ sort: "asc" }, { name: "asc" }],
      select: { id: true, name: true, countHours: true },
    });
    const defaultStatus =
      workStatuses.find((ws) => ws.name.includes("办公")) ?? workStatuses[0];
    const leaveStatus = workStatuses.find((ws) => ws.name.includes("假"));

    const items: ReportItemInput[] = [];
    for (const row of parsed) {
      const project = projects.find((p) => p.name === row.projectName);
      if (!project || !row.content) continue;

      const status =
        row.type === "LEAVE" && leaveStatus
          ? leaveStatus
          : defaultStatus;
      if (!status) continue;

      items.push({
        projectId: project.id,
        workStatusId: status.id,
        hours:
          Number(row.hours) ||
          (status.countHours && row.type === "WORK" ? 8 : 0),
        content: row.content,
      });
    }

    if (items.length === 0) {
      return { success: false, message: "AI 未能生成有效草稿，请手动填写" };
    }

    return { success: true, message: "草稿已生成", items };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

const polishSchema = z.object({
  content: z.string().min(1),
});

export async function polishReportContent(
  input: z.infer<typeof polishSchema>,
): Promise<ActionResult & { content?: string }> {
  try {
    const user = await requireSessionUser();
    await assertAiRateLimit(user.id);

    const parsed = polishSchema.safeParse(input);
    if (!parsed.success) {
      throw new ForbiddenError("内容无效");
    }

    const content = await chatCompletion([
      { role: "system", content: POLISH_CONTENT_SYSTEM },
      { role: "user", content: parsed.data.content },
    ]);

    return { success: true, message: "润色完成", content };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getCachedMemberInsight() {
  const user = await requireSessionUser();
  const scopeKey = `${user.id}:${getWeekScopeKey()}`;
  return getCachedInsight("member-week", scopeKey);
}

export async function getCachedAdminDigest() {
  const user = await requireSessionUser();
  await assertCanViewScopedAnalytics(user);
  const scopeKey = `${user.id}:${getWeekScopeKey()}`;
  return getCachedInsight("org-week", scopeKey);
}

export async function getCachedProjectBrief(projectId: string) {
  const scopeKey = `${projectId}:${getWeekScopeKey()}`;
  return getCachedInsight("project", scopeKey);
}
