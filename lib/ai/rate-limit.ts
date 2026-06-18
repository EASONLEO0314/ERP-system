import { Prisma } from "@prisma/client";
import { formatDate } from "@/lib/dates";
import { AI_DAILY_LIMIT_PER_USER } from "@/lib/config";
import { UnauthorizedError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export async function assertAiRateLimit(userId: string) {
  const dateKey = formatDate(new Date());

  const row = await prisma.aiUsageLog.findUnique({
    where: { userId_date: { userId, date: dateKey } },
  });

  if (row && row.count >= AI_DAILY_LIMIT_PER_USER) {
    throw new Error(`今日 AI 调用已达上限（${AI_DAILY_LIMIT_PER_USER} 次），请明天再试`);
  }

  try {
    await prisma.aiUsageLog.upsert({
      where: { userId_date: { userId, date: dateKey } },
      create: { userId, date: dateKey, count: 1 },
      update: { count: { increment: 1 } },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2003"
    ) {
      throw new UnauthorizedError("登录已失效，请退出后重新登录再使用 AI 功能");
    }
    throw error;
  }
}
