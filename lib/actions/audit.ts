"use server";

import { PermissionLevel, PermissionResource } from "@prisma/client";
import { requireSessionUser } from "@/lib/auth";
import { ForbiddenError } from "@/lib/errors";
import { hasPermission } from "@/lib/permission-service";
import { prisma } from "@/lib/prisma";

export type AuditLogFilter = {
  resource?: string;
  from?: string;
  to?: string;
};

export async function getAuditLogs(filter: AuditLogFilter = {}) {
  const user = await requireSessionUser();
  if (!(await hasPermission(user, PermissionResource.AUDIT_LOG, PermissionLevel.READ))) {
    throw new ForbiddenError();
  }

  const where: {
    resource?: string;
    createdAt?: { gte?: Date; lte?: Date };
  } = {};

  if (filter.resource?.trim()) {
    where.resource = filter.resource.trim();
  }
  if (filter.from || filter.to) {
    where.createdAt = {};
    if (filter.from) {
      where.createdAt.gte = new Date(filter.from);
    }
    if (filter.to) {
      const end = new Date(filter.to);
      end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }

  return prisma.auditLog.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: {
      User: { select: { id: true, name: true, username: true } },
    },
  });
}

export async function getAuditResources() {
  const user = await requireSessionUser();
  if (!(await hasPermission(user, PermissionResource.AUDIT_LOG, PermissionLevel.READ))) {
    throw new ForbiddenError();
  }

  const rows = await prisma.auditLog.findMany({
    distinct: ["resource"],
    select: { resource: true },
    orderBy: { resource: "asc" },
  });
  return rows.map((r) => r.resource);
}
