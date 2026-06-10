import { redirect } from "next/navigation";
import { SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { UserManager } from "@/components/users/user-manager";
import { getSessionUser } from "@/lib/auth";
import {
  getUsers,
  getDepartments,
  getJobLevels,
  getAllProjectsForAssignment,
} from "@/lib/actions/users";

export default async function UsersPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== SystemRole.SUPER_ADMIN) {
    redirect("/");
  }

  const [users, departments, jobLevels, allProjects] = await Promise.all([
    getUsers(),
    getDepartments(),
    getJobLevels(),
    getAllProjectsForAssignment(),
  ]);

  return (
    <>
      <AppHeader title="用户管理" description="创建、编辑和管理系统用户" />
      <UserManager
        users={users}
        departments={departments}
        jobLevels={jobLevels}
        allProjects={allProjects}
      />
    </>
  );
}
