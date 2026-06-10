import type { NextAuthConfig } from "next-auth";
import { SystemRole } from "@prisma/client";

export const authConfig = {
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
        const role = user.systemRole ?? user.role;
        token.systemRole = role;
        token.role = role;
        token.departmentName = user.departmentName ?? user.department ?? null;
        token.department = token.departmentName;
      } else if (token.role && !token.systemRole) {
        token.systemRole = token.role as SystemRole;
      }

      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string;
        session.user.username = token.username as string;
        const role = (token.systemRole ?? token.role) as SystemRole;
        session.user.systemRole = role;
        session.user.role = role;
        session.user.departmentName = (token.departmentName as string | null) ?? null;
        session.user.department = session.user.departmentName;
      }

      return session;
    },
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const isLoggedIn = !!auth?.user;
      const isAuthPage = pathname.startsWith("/login");
      const isPublic =
        pathname.startsWith("/api/auth") ||
        pathname.startsWith("/_next") ||
        pathname === "/favicon.ico";

      if (isPublic) {
        return true;
      }

      if (!isLoggedIn && !isAuthPage) {
        return false;
      }

      if (isLoggedIn && isAuthPage) {
        const reason = request.nextUrl.searchParams.get("reason");
        if (reason === "expired" || reason === "unauthenticated") {
          return true;
        }
        return Response.redirect(new URL("/", request.nextUrl.origin));
      }

      return true;
    },
  },
} satisfies NextAuthConfig;
