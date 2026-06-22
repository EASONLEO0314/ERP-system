import { ValidationError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";

export async function getProjectRolesForCategory(categoryId: string) {
  const roleCategories = await prisma.projectRoleCategory.findMany({
    where: {
      categoryId,
      ProjectRole: { enabled: true },
    },
    orderBy: [{ isDefault: "desc" }, { sort: "asc" }, { ProjectRole: { sort: "asc" } }],
    include: {
      ProjectRole: {
        select: {
          id: true,
          name: true,
          code: true,
          enabled: true,
          isDefault: true,
          sort: true,
        },
      },
    },
  });

  return roleCategories.map((item) => ({
    ...item.ProjectRole,
    categoryDefault: item.isDefault,
  }));
}

export async function getProjectRolesForProjectId(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { categoryId: true },
  });
  if (!project) {
    throw new ValidationError("项目不存在");
  }
  return getProjectRolesForCategory(project.categoryId);
}

export async function getDefaultProjectRoleForCategory(categoryId: string) {
  const roleCategory = await prisma.projectRoleCategory.findFirst({
    where: {
      categoryId,
      isDefault: true,
      ProjectRole: { enabled: true },
    },
    orderBy: [{ sort: "asc" }, { ProjectRole: { sort: "asc" } }],
    include: {
      ProjectRole: { select: { id: true, name: true } },
      ProjectCategory: { select: { name: true } },
    },
  });

  if (!roleCategory) {
    const category = await prisma.projectCategory.findUnique({
      where: { id: categoryId },
      select: { name: true },
    });
    throw new ValidationError(
      `项目类型“${category?.name ?? categoryId}”未配置默认项目角色`,
    );
  }

  return roleCategory.ProjectRole;
}

export async function getDefaultProjectRoleForProject(projectId: string) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { categoryId: true },
  });
  if (!project) {
    throw new ValidationError("项目不存在");
  }
  return getDefaultProjectRoleForCategory(project.categoryId);
}

export async function assertProjectRoleAllowedForProject(
  projectId: string,
  projectRoleId: string,
) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: {
      categoryId: true,
      category: { select: { name: true } },
    },
  });
  if (!project) {
    throw new ValidationError("项目不存在");
  }

  const allowed = await prisma.projectRoleCategory.findUnique({
    where: {
      projectRoleId_categoryId: {
        projectRoleId,
        categoryId: project.categoryId,
      },
    },
    include: {
      ProjectRole: { select: { name: true, enabled: true } },
    },
  });

  if (!allowed || !allowed.ProjectRole.enabled) {
    throw new ValidationError(
      `该项目角色不适用于当前项目类型“${project.category.name}”`,
    );
  }

  return allowed;
}
