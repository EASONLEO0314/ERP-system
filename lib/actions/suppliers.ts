"use server";

import { revalidatePath } from "next/cache";
import { PermissionLevel, PermissionResource } from "@prisma/client";
import { z } from "zod";
import { writeAuditLog } from "@/lib/audit";
import { requireSessionUser } from "@/lib/auth";
import { getErrorMessage, ValidationError, ForbiddenError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { hasPermission } from "@/lib/permission-service";
import type { ActionResult } from "@/lib/actions/users";

const supplierSchema = z.object({
  name: z.string().min(1, "请输入公司全称"),
  bankAccountName: z.string().optional(),
  bankAccountNumber: z.string().optional(),
  bankName: z.string().optional(),
  address: z.string().optional(),
  contactName: z.string().optional(),
  phone: z.string().optional(),
  companyEntity: z.string().optional(),
});

const supplierUpdateSchema = supplierSchema.extend({
  id: z.string(),
});

async function assertCanReadSuppliers() {
  const user = await requireSessionUser();
  const allowed = await hasPermission(user, PermissionResource.CUSTOMER, PermissionLevel.READ);
  if (!allowed) throw new ForbiddenError("无权查看供应商");
  return user;
}

async function assertCanManageSuppliers() {
  const user = await requireSessionUser();
  const allowed = await hasPermission(user, PermissionResource.CUSTOMER, PermissionLevel.MANAGE);
  if (!allowed) throw new ForbiddenError("无权管理供应商");
  return user;
}

export async function getSuppliers() {
  await assertCanReadSuppliers();
  return prisma.supplier.findMany({
    orderBy: { updatedAt: "desc" },
  });
}

export async function createSupplier(
  input: z.infer<typeof supplierSchema>,
): Promise<ActionResult> {
  try {
    const user = await assertCanManageSuppliers();
    const parsed = supplierSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const supplier = await prisma.supplier.create({
      data: {
        name: parsed.data.name.trim(),
        bankAccountName: parsed.data.bankAccountName?.trim() || null,
        bankAccountNumber: parsed.data.bankAccountNumber?.trim() || null,
        bankName: parsed.data.bankName?.trim() || null,
        address: parsed.data.address?.trim() || null,
        contactName: parsed.data.contactName?.trim() || null,
        phone: parsed.data.phone?.trim() || null,
        companyEntity: parsed.data.companyEntity?.trim() || null,
      },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Supplier",
      action: "create",
      recordId: supplier.id,
      after: supplier,
    });

    revalidatePath("/suppliers");
    return { success: true, message: "供应商已创建" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}

export async function updateSupplier(
  input: z.infer<typeof supplierUpdateSchema>,
): Promise<ActionResult> {
  try {
    const user = await assertCanManageSuppliers();
    const existing = await prisma.supplier.findUnique({ where: { id: input.id } });
    if (!existing) {
      throw new ValidationError("供应商不存在");
    }

    const parsed = supplierUpdateSchema.safeParse(input);
    if (!parsed.success) {
      throw new ValidationError(parsed.error.issues[0]?.message ?? "输入无效");
    }

    const supplier = await prisma.supplier.update({
      where: { id: parsed.data.id },
      data: {
        name: parsed.data.name.trim(),
        bankAccountName: parsed.data.bankAccountName?.trim() || null,
        bankAccountNumber: parsed.data.bankAccountNumber?.trim() || null,
        bankName: parsed.data.bankName?.trim() || null,
        address: parsed.data.address?.trim() || null,
        contactName: parsed.data.contactName?.trim() || null,
        phone: parsed.data.phone?.trim() || null,
        companyEntity: parsed.data.companyEntity?.trim() || null,
      },
    });

    await writeAuditLog({
      userId: user.id,
      resource: "Supplier",
      action: "update",
      recordId: supplier.id,
      before: existing,
      after: supplier,
    });

    revalidatePath("/suppliers");
    return { success: true, message: "供应商已更新" };
  } catch (error) {
    return { success: false, message: getErrorMessage(error) };
  }
}
