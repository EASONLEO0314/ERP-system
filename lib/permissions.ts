import { ProjectStatus, SystemRole, UserStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "@/lib/errors";

export type SessionUser = {
  id: string;
  systemRole: SystemRole;
  /** @deprecated 兼容旧代码，与 systemRole 相同 */
  role: SystemRole;
  name?: string | null;
  username?: string;
  departmentId?: string | null;
  departmentName?: string | null;
  /** @deprecated 兼容旧 UI，等同 departmentName */
  department?: string | null;
};

export function toSessionUser(user: {
  id: string;
  systemRole: SystemRole;
  name: string;
  username: string;
  departmentId?: string | null;
  department?: { name: string } | null;
}): SessionUser {
  const departmentName = user.department?.name ?? null;
  return {
    id: user.id,
    systemRole: user.systemRole,
    role: user.systemRole,
    name: user.name,
    username: user.username,
    departmentId: user.departmentId ?? null,
    departmentName,
    department: departmentName,
  };
}

export function assertAuthenticated(
  user: SessionUser | null | undefined,
): asserts user is SessionUser {
  if (!user?.id) {
    throw new UnauthorizedError();
  }
}

export function assertRole(user: SessionUser, ...roles: SystemRole[]) {
  if (!roles.includes(user.systemRole)) {
    throw new ForbiddenError();
  }
}

// ============ P0 权限矩阵 ============

export function canManageUsers(user: SessionUser) {
  return user.systemRole === SystemRole.SUPER_ADMIN;
}

export function canCreateProject(user: SessionUser) {
  return user.systemRole === SystemRole.SUPER_ADMIN;
}

export function canEditProject(
  user: SessionUser,
  project: { leaderId: string },
) {
  return (
    user.systemRole === SystemRole.SUPER_ADMIN || project.leaderId === user.id
  );
}

export function canManageMembers(
  user: SessionUser,
  project: { leaderId: string },
) {
  return canEditProject(user, project);
}

export async function isProjectMember(userId: string, projectId: string) {
  const membership = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  });
  return !!membership;
}

export async function canViewProject(
  user: SessionUser,
  project: { id: string; leaderId: string },
) {
  if (user.systemRole === SystemRole.SUPER_ADMIN) return true;
  if (project.leaderId === user.id) return true;
  return isProjectMember(user.id, project.id);
}

export async function canFillReportFor(
  user: SessionUser,
  targetUserId: string,
  project: { id: string; leaderId: string; status: ProjectStatus },
) {
  if (project.status !== ProjectStatus.ACTIVE) return false;
  if (user.systemRole === SystemRole.SUPER_ADMIN) return true;
  if (targetUserId === user.id) {
    if (project.leaderId === user.id) return true;
    return isProjectMember(user.id, project.id);
  }
  if (project.leaderId === user.id) {
    return isProjectMember(targetUserId, project.id);
  }
  return false;
}

export async function visibleProjectsForFill(user: SessionUser) {
  if (user.systemRole === SystemRole.SUPER_ADMIN) {
    return prisma.project.findMany({
      where: { status: ProjectStatus.ACTIVE },
      orderBy: { name: "asc" },
    });
  }

  if (user.systemRole === SystemRole.LEADER) {
    return prisma.project.findMany({
      where: {
        status: ProjectStatus.ACTIVE,
        OR: [{ leaderId: user.id }, { members: { some: { userId: user.id } } }],
      },
      orderBy: { name: "asc" },
    });
  }

  return prisma.project.findMany({
    where: {
      status: ProjectStatus.ACTIVE,
      members: { some: { userId: user.id } },
    },
    orderBy: { name: "asc" },
  });
}

export function canViewDashboard(user: SessionUser) {
  return (
    user.systemRole === SystemRole.SUPER_ADMIN ||
    user.systemRole === SystemRole.LEADER
  );
}

// ============ 客户 CRM 权限 ============

export async function ledProjectHasCustomer(userId: string, customerId: string) {
  const count = await prisma.project.count({
    where: { leaderId: userId, customerId },
  });
  return count > 0;
}

export function canCreateCustomer(user: SessionUser) {
  return (
    user.systemRole === SystemRole.SUPER_ADMIN ||
    user.systemRole === SystemRole.SALES
  );
}

export function canEditCustomer(
  user: SessionUser,
  customer: { ownerId: string | null },
) {
  return (
    user.systemRole === SystemRole.SUPER_ADMIN || customer.ownerId === user.id
  );
}

export async function canViewCustomer(
  user: SessionUser,
  customer: { id: string; ownerId: string | null },
) {
  if (user.systemRole === SystemRole.SUPER_ADMIN) return true;
  if (customer.ownerId === user.id) return true;
  return ledProjectHasCustomer(user.id, customer.id);
}

export async function visibleCustomersWhere(user: SessionUser) {
  if (user.systemRole === SystemRole.SUPER_ADMIN) {
    return {};
  }
  if (user.systemRole === SystemRole.SALES) {
    return { ownerId: user.id };
  }
  if (user.systemRole === SystemRole.LEADER) {
    const projects = await prisma.project.findMany({
      where: { leaderId: user.id, customerId: { not: null } },
      select: { customerId: true },
    });
    const customerIds = Array.from(
      new Set(projects.map((p) => p.customerId).filter((id): id is string => !!id)),
    );
    return customerIds.length > 0 ? { id: { in: customerIds } } : { id: { in: [] } };
  }
  return { id: { in: [] } };
}

export async function getCustomerOrThrow(customerId: string) {
  const customer = await prisma.customer.findUnique({
    where: { id: customerId },
  });
  if (!customer) {
    throw new NotFoundError("客户不存在");
  }
  return customer;
}

export function assertCanCreateCustomer(user: SessionUser) {
  if (!canCreateCustomer(user)) {
    throw new ForbiddenError("无权创建客户");
  }
}

export async function assertCanViewCustomer(user: SessionUser, customerId: string) {
  const customer = await getCustomerOrThrow(customerId);
  if (!(await canViewCustomer(user, customer))) {
    throw new ForbiddenError("无权查看该客户");
  }
  return customer;
}

export async function assertCanEditCustomer(user: SessionUser, customerId: string) {
  const customer = await getCustomerOrThrow(customerId);
  if (!canEditCustomer(user, customer)) {
    throw new ForbiddenError("无权编辑该客户");
  }
  return customer;
}

export async function assertCustomerVisibleToUser(
  user: SessionUser,
  customerId: string,
) {
  const scope = await visibleCustomersWhere(user);
  const customer = await prisma.customer.findFirst({
    where: { id: customerId, ...scope },
  });
  if (!customer) {
    throw new ForbiddenError("无权使用此客户");
  }
  return customer;
}

// ============ 部门树团队范围 ============

export async function getLedDepartmentIds(userId: string): Promise<string[]> {
  const roots = await prisma.department.findMany({
    where: { leaderId: userId },
    select: { id: true },
  });

  if (roots.length === 0) return [];

  const allDepts = await prisma.department.findMany({
    select: { id: true, parentId: true },
  });

  const childrenMap = new Map<string | null, string[]>();
  for (const dept of allDepts) {
    const list = childrenMap.get(dept.parentId) ?? [];
    list.push(dept.id);
    childrenMap.set(dept.parentId, list);
  }

  const result = new Set<string>();
  const queue = roots.map((d) => d.id);

  while (queue.length > 0) {
    const id = queue.shift()!;
    if (result.has(id)) continue;
    result.add(id);
    const children = childrenMap.get(id) ?? [];
    queue.push(...children);
  }

  return Array.from(result);
}

export async function getDepartmentMemberIds(deptIds: string[]) {
  if (deptIds.length === 0) return [];

  const users = await prisma.user.findMany({
    where: {
      departmentId: { in: deptIds },
      status: UserStatus.ACTIVE,
    },
    select: { id: true },
  });

  return users.map((u) => u.id);
}

export async function getDirectReportIds(userId: string): Promise<string[]> {
  const deptIds = await getLedDepartmentIds(userId);
  return getDepartmentMemberIds(deptIds);
}

export async function getTeamUserIds(user: SessionUser): Promise<string[]> {
  if (user.systemRole === SystemRole.SUPER_ADMIN) {
    const all = await prisma.user.findMany({
      where: { status: UserStatus.ACTIVE },
      select: { id: true },
    });
    return all.map((u) => u.id);
  }

  return getDirectReportIds(user.id);
}

// ============ assert 包装 ============

export function assertCanManageUsers(user: SessionUser) {
  if (!canManageUsers(user)) throw new ForbiddenError();
}

export function assertCanCreateProject(user: SessionUser) {
  if (!canCreateProject(user)) throw new ForbiddenError();
}

export async function getProjectOrThrow(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
  });

  if (!project) {
    throw new NotFoundError("项目不存在");
  }

  return project;
}

export async function assertCanManageProjectMembers(
  user: SessionUser,
  projectId: string,
) {
  const project = await getProjectOrThrow(projectId);
  if (!canManageMembers(user, project)) {
    throw new ForbiddenError("无权管理该项目成员");
  }
}

export async function assertCanEditProject(
  user: SessionUser,
  projectId: string,
) {
  const project = await getProjectOrThrow(projectId);
  if (!canEditProject(user, project)) {
    throw new ForbiddenError("无权编辑该项目");
  }
}

export async function assertCanViewProject(
  user: SessionUser,
  projectId: string,
) {
  const project = await getProjectOrThrow(projectId);
  if (!(await canViewProject(user, project))) {
    throw new ForbiddenError("无权查看该项目");
  }
}

export async function assertCanFillReport(
  user: SessionUser,
  projectId: string,
) {
  await assertCanFillReportFor(user, user.id, projectId);
}

export async function assertCanFillReportFor(
  user: SessionUser,
  targetUserId: string,
  projectId: string,
) {
  const project = await getProjectOrThrow(projectId);
  if (!(await canFillReportFor(user, targetUserId, project))) {
    throw new ForbiddenError("无权为该用户填报此项目");
  }
}

export async function assertCanViewProjectReports(
  user: SessionUser,
  projectId: string,
) {
  if (user.systemRole === SystemRole.SUPER_ADMIN) return;

  const project = await getProjectOrThrow(projectId);
  if (user.systemRole === SystemRole.LEADER && project.leaderId === user.id) {
    return;
  }

  throw new ForbiddenError("无权查看该项目日报");
}

export function assertCanViewCompanyAnalytics(user: SessionUser) {
  assertRole(user, SystemRole.SUPER_ADMIN);
}

export async function assertCanViewScopedAnalytics(user: SessionUser) {
  if (!canViewDashboard(user)) {
    throw new ForbiddenError();
  }
}

export async function getAccessibleProjectIds(user: SessionUser) {
  const projects = await visibleProjectsForFill(user);
  if (user.systemRole === SystemRole.SUPER_ADMIN) {
    const all = await prisma.project.findMany({ select: { id: true } });
    return all.map((p) => p.id);
  }
  if (user.systemRole === SystemRole.LEADER) {
    const led = await prisma.project.findMany({
      where: { leaderId: user.id },
      select: { id: true },
    });
    const ids = new Set([...projects.map((p) => p.id), ...led.map((p) => p.id)]);
    return Array.from(ids);
  }
  return projects.map((p) => p.id);
}

export async function getAccessibleUserIds(user: SessionUser): Promise<string[]> {
  if (user.systemRole === SystemRole.SUPER_ADMIN) {
    const all = await prisma.user.findMany({
      where: { status: UserStatus.ACTIVE },
      select: { id: true },
    });
    return all.map((u) => u.id);
  }

  if (user.systemRole === SystemRole.LEADER) {
    const [teamIds, projectIds] = await Promise.all([
      getTeamUserIds(user),
      getAccessibleProjectIds(user),
    ]);

    const projectMembers = await prisma.projectMember.findMany({
      where: { projectId: { in: projectIds } },
      select: { userId: true },
    });

    const userIdSet = new Set<string>([...teamIds, user.id]);
    for (const member of projectMembers) {
      userIdSet.add(member.userId);
    }

    return Array.from(userIdSet);
  }

  return [user.id];
}

export async function assertCanManageUser(actor: SessionUser, targetId: string) {
  if (canManageUsers(actor)) return;

  if (actor.systemRole === SystemRole.LEADER) {
    const teamIds = await getTeamUserIds(actor);
    if (teamIds.includes(targetId)) return;
  }

  throw new ForbiddenError("无权管理该用户");
}

export async function assertCanViewTeamAnalytics(user: SessionUser) {
  if (user.systemRole === SystemRole.SUPER_ADMIN) return;

  if (user.systemRole === SystemRole.LEADER) {
    const teamIds = await getDirectReportIds(user.id);
    if (teamIds.length > 0) return;
  }

  throw new ForbiddenError("无权查看团队统计");
}

export async function hasDirectReports(userId: string): Promise<boolean> {
  const deptIds = await getLedDepartmentIds(userId);
  if (deptIds.length === 0) return false;

  const count = await prisma.user.count({
    where: {
      departmentId: { in: deptIds },
      status: UserStatus.ACTIVE,
      id: { not: userId },
    },
  });
  return count > 0;
}
