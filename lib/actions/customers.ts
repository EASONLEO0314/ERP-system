"use server";

import { revalidatePath } from "next/cache";
import { PermissionLevel, PermissionResource, SystemRole } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, ValidationError } from "@/lib/errors";
import {
  assertCanCreateCustomer,
  assertCanEditCustomer,
  assertCanViewCustomer,
  visibleCustomersWhere,
} from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/permission-service";
import type { ActionResult } from "@/lib/actions/users";

const customerSchema = z.object({
  name: z.string().min(1, "请输入公司全称"),
  industry: z.string().optional(),
  contactName: z.string().optional(),
  contactInfo: z.string().optional(),
  invoiceTitle: z.string().optional(),
  invoiceAccount: z.string().optional(),
  invoiceBank: z.string().optional(),
  taxId: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  ownerId: z.string().optional().nullable(),
});

const customerUpdateSchema = customerSchema.extend({
  id: z.string(),
});

export async function getCustomers() {
  const user = await requireSessionUser();
  const where = await visibleCustomersWhere(user);

  return prisma.customer.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    include: {
      User: { select: { id: true, name: true } },
      _count: { select: { Project: true } },
    },
  });
}

export async function getCustomersForSelect() {
  const user = await requireSessionUser();
  const where = await visibleCustomersWhere(user);

  return prisma.customer.findMany({
    where,
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export async function getSalesUsersForSelect() {
  const user = await requireSessionUser();
  if (!(await hasPermission(user, PermissionResource.CUSTOMER, PermissionLevel.MANAGE))) {
    return [];
  }

  return prisma.user.findMany({
    where: { systemRole: SystemRole.SALES, status: "ACTIVE" },
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
}

export async function getCustomerDetail(customerId: string) {
  const user = await requireSessionUser();
  const customer = await assertCanViewCustomer(user, customerId);

  const projects = await prisma.project.findMany({
    where: { customerId },
    orderBy: { createdAt: "desc" },
    include: {
      category: { select: { name: true } },
      leader: { select: { name: true } },
    },
  });

  return {
    ...customer,
    User: customer.ownerId
      ? await prisma.user.findUnique({
          where: { id: customer.ownerId },
          select: { id: true, name: true },
        })
      : null,
    projects: projects.map((p) => ({
      id: p.id,
      name: p.name,
      code: p.code,
      status: p.status,
      categoryName: p.category.name,
      leaderName: p.leader.name,
    })),
  };
}

export async function createCustomer(
  input: z.infer<typeof customerSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    await assertCanCreateCustomer(user);

    const parsed = customerSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const canManageCustomers = await hasPermission(
      user,
      PermissionResource.CUSTOMER,
      PermissionLevel.MANAGE,
    );
    const ownerId = canManageCustomers ? parsed.data.ownerId ?? null : user.id;

    const customer = await prisma.customer.create({
      data: {
        name: parsed.data.name.trim(),
        industry: parsed.data.industry?.trim() || null,
        contactName: parsed.data.contactName?.trim() || null,
        contactInfo: parsed.data.contactInfo?.trim() || null,
        invoiceTitle: parsed.data.invoiceTitle?.trim() || null,
        invoiceAccount: parsed.data.invoiceAccount?.trim() || null,
        invoiceBank: parsed.data.invoiceBank?.trim() || null,
        taxId: parsed.data.taxId?.trim() || null,
        address: parsed.data.address?.trim() || null,
        phone: parsed.data.phone?.trim() || null,
        ownerId,
      },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Customer",
      action: "create",
      recordId: customer.id,
      after: customer,
    });

    revalidatePath("/customers");
    return { success: true, message: "客户已创建" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateCustomer(
  input: z.infer<typeof customerUpdateSchema>,
): Promise<ActionResult> {
  try {
    const user = await requireSessionUser();
    const existing = await assertCanEditCustomer(user, input.id);

    const parsed = customerUpdateSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const canManageCustomers = await hasPermission(
      user,
      PermissionResource.CUSTOMER,
      PermissionLevel.MANAGE,
    );
    const ownerId = canManageCustomers ? parsed.data.ownerId ?? null : existing.ownerId;

    const customer = await prisma.customer.update({
      where: { id: parsed.data.id },
      data: {
        name: parsed.data.name.trim(),
        industry: parsed.data.industry?.trim() || null,
        contactName: parsed.data.contactName?.trim() || null,
        contactInfo: parsed.data.contactInfo?.trim() || null,
        invoiceTitle: parsed.data.invoiceTitle?.trim() || null,
        invoiceAccount: parsed.data.invoiceAccount?.trim() || null,
        invoiceBank: parsed.data.invoiceBank?.trim() || null,
        taxId: parsed.data.taxId?.trim() || null,
        address: parsed.data.address?.trim() || null,
        phone: parsed.data.phone?.trim() || null,
        ownerId,
      },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Customer",
      action: "update",
      recordId: customer.id,
      before: existing,
      after: customer,
    });

    revalidatePath("/customers");
    revalidatePath(`/customers/${customer.id}`);
    return { success: true, message: "客户已更新" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}
