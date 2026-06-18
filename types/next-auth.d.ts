import { SystemRole } from "@prisma/client";
import { DefaultSession } from "next-auth";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      username: string;
      systemRole: SystemRole;
      /** @deprecated use systemRole */
      role: SystemRole;
      departmentName: string | null;
      /** @deprecated use departmentName */
      department: string | null;
    } & DefaultSession["user"];
  }

  interface User {
    id: string;
    username: string;
    systemRole: SystemRole;
    role: SystemRole;
    departmentName: string | null;
    department: string | null;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    username: string;
    systemRole: SystemRole;
    role: SystemRole;
    departmentName: string | null;
    department: string | null;
  }
}
