"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { chatCompletion } from "@/lib/ai/deepseek";
import {
  buildGlobalTeamContext,
  type GlobalTeamRange,
} from "@/lib/ai/context/global-team";
import { TEAM_ASSISTANT_SYSTEM } from "@/lib/ai/prompts";
import { assertAiRateLimit } from "@/lib/ai/rate-limit";
import type { ActionResult } from "@/lib/actions/users";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, ForbiddenError } from "@/lib/errors";
import { assertCanViewScopedAnalytics } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const sendMessageSchema = z.object({
  sessionId: z.string().optional(),
  message: z.string().min(1, "请输入消息"),
  range: z.enum(["week", "month", "all", "custom"]).default("week"),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export type ChatMessageDTO = {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  createdAt: Date;
};

export async function createChatSession(): Promise<
  ActionResult & { sessionId?: string }
> {
  try {
    const user = await requireSessionUser();
    await assertCanViewScopedAnalytics(user);

    const session = await prisma.aiChatSession.create({
      data: { userId: user.id, title: "团队分析对话" },
    });

    return { success: true, message: "会话已创建", sessionId: session.id };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function getChatSession(
  sessionId: string,
): Promise<{ messages: ChatMessageDTO[] } | null> {
  const user = await requireSessionUser();
  await assertCanViewScopedAnalytics(user);

  const session = await prisma.aiChatSession.findFirst({
    where: { id: sessionId, userId: user.id },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!session) return null;

  return {
    messages: session.messages.map((m) => ({
      id: m.id,
      role: m.role as ChatMessageDTO["role"],
      content: m.content,
      createdAt: m.createdAt,
    })),
  };
}

export async function sendChatMessage(
  input: z.infer<typeof sendMessageSchema>,
): Promise<ActionResult & { content?: string; sessionId?: string }> {
  try {
    const user = await requireSessionUser();
    await assertCanViewScopedAnalytics(user);
    await assertAiRateLimit(user.id);

    const parsed = sendMessageSchema.safeParse(input);
    if (!parsed.success) {
      throw new ForbiddenError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    let sessionId = parsed.data.sessionId;
    if (!sessionId) {
      const created = await createChatSession();
      if (!created.success || !created.sessionId) {
        throw new Error(created.message);
      }
      sessionId = created.sessionId;
    }

    const session = await prisma.aiChatSession.findFirst({
      where: { id: sessionId, userId: user.id },
    });
    if (!session) {
      throw new ForbiddenError("会话不存在");
    }

    await prisma.aiChatMessage.create({
      data: {
        sessionId,
        role: "user",
        content: parsed.data.message,
      },
    });

    const context = await buildGlobalTeamContext(user, {
      range: parsed.data.range as GlobalTeamRange,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
    });

    const history = await prisma.aiChatMessage.findMany({
      where: { sessionId },
      orderBy: { createdAt: "desc" },
      take: 20,
    });

    const chronological = [...history].reverse();
    const chatMessages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      {
        role: "system",
        content: `${TEAM_ASSISTANT_SYSTEM}\n\n当前团队数据上下文（JSON）：\n${JSON.stringify(context, null, 2)}`,
      },
    ];

    for (const msg of chronological.slice(-10)) {
      if (msg.role === "user" || msg.role === "assistant") {
        chatMessages.push({ role: msg.role, content: msg.content });
      }
    }

    const assistantContent = await chatCompletion(chatMessages, { temperature: 0.5 });

    await prisma.aiChatMessage.create({
      data: {
        sessionId,
        role: "assistant",
        content: assistantContent,
      },
    });

    await prisma.aiChatSession.update({
      where: { id: sessionId },
      data: { updatedAt: new Date() },
    });

    revalidatePath("/analytics");
    return {
      success: true,
      message: "回复已生成",
      content: assistantContent,
      sessionId,
    };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function listChatSessions() {
  const user = await requireSessionUser();
  await assertCanViewScopedAnalytics(user);

  return prisma.aiChatSession.findMany({
    where: { userId: user.id },
    orderBy: { updatedAt: "desc" },
    take: 10,
    select: { id: true, title: true, updatedAt: true },
  });
}
