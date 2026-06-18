import { cache } from "react";
import bcrypt from "bcrypt";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { redirect } from "next/navigation";
import { UserStatus } from "@prisma/client";
import { z } from "zod";
import { authConfig } from "@/lib/auth.config";
import { UnauthorizedError } from "@/lib/errors";
import { toSessionUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";

const loginSchema = z.object({
  username: z.string().min(1, "请输入账号"),
  password: z.string().min(1, "请输入密码"),
});

const userSelect = {
  id: true,
  name: true,
  username: true,
  systemRole: true,
  departmentId: true,
  status: true,
  department: { select: { name: true } },
} as const;

/** Cached user lookup shared across requireSessionUser / requireSessionUserOrRedirect / getLoginTodos */
const getCachedDbUser = cache(async (userId: string) => {
  return prisma.user.findUnique({
    where: { id: userId, status: UserStatus.ACTIVE },
    select: userSelect,
  });
});

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        username: { label: "账号", type: "text" },
        password: { label: "密码", type: "password" },
      },
      authorize: async (credentials) => {
        const parsed = loginSchema.safeParse(credentials);

        if (!parsed.success) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: { username: parsed.data.username },
        });

        if (!user || user.status !== UserStatus.ACTIVE) {
          return null;
        }

        const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);

        if (!valid) {
          return null;
        }

        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
          select: userSelect,
        });

        if (!dbUser) return null;

        const sessionUser = toSessionUser(dbUser);
        return {
          id: sessionUser.id,
          name: sessionUser.name ?? dbUser.name,
          username: dbUser.username,
          systemRole: sessionUser.systemRole,
          role: sessionUser.systemRole,
          departmentName: sessionUser.departmentName ?? null,
          department: sessionUser.departmentName ?? null,
        };
      },
    }),
  ],
});

export async function getSessionUser() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const role = session.user.systemRole ?? session.user.role;
  return {
    id: session.user.id,
    systemRole: role,
    role,
    name: session.user.name,
    username: session.user.username,
    departmentId: null as string | null,
    departmentName: session.user.departmentName ?? session.user.department,
    department: session.user.departmentName ?? session.user.department,
  };
}

export async function requireSessionUser() {
  const sessionUser = await getSessionUser();

  if (!sessionUser?.id) {
    throw new UnauthorizedError("请先登录");
  }

  const dbUser = await getCachedDbUser(sessionUser.id);

  if (!dbUser || dbUser.status !== UserStatus.ACTIVE) {
    throw new UnauthorizedError("登录已失效（用户不存在或已禁用），请重新登录");
  }

  return toSessionUser(dbUser);
}

/** 服务端页面用：会话无效时清 Cookie 并跳转登录，避免白屏 Application error */
export async function requireSessionUserOrRedirect() {
  const sessionUser = await getSessionUser();
  const sessionUserId = sessionUser?.id;
  if (!sessionUserId) {
    redirect("/login?reason=unauthenticated");
  }

  const dbUser = await getCachedDbUser(sessionUserId);

  if (!dbUser || dbUser.status !== UserStatus.ACTIVE) {
    redirect("/login?reason=expired");
  }

  return toSessionUser(dbUser);
}
