import dynamic from "next/dynamic";
import { redirect } from "next/navigation";
import { PermissionLevel, PermissionResource } from "@prisma/client";
import { AppHeader } from "@/components/app-header";

const UserManager = dynamic(
  () => import("@/components/users/user-manager").then(mod => ({ default: mod.UserManager })),
  { loading: () => <div className="p-6">加载用户列表...</div> }
);
import { getSessionUser } from "@/lib/auth";
import {
  getUsers,
  getDepartments,
  getJobLevels,
  getAllProjectsForAssignment,
} from "@/lib/actions/users";
import { hasPermission } from "@/lib/permission-service";

export default async function UsersPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  if (!(await hasPermission(user, PermissionResource.USER, PermissionLevel.MANAGE))) {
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
