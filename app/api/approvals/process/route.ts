import { NextRequest, NextResponse } from "next/server";
import { FeishuApprovalProcessStatus, PermissionLevel, PermissionResource } from "@prisma/client";
import { requireSessionUser } from "@/lib/auth";
import { ValidationError } from "@/lib/errors";
import {
  ensureApprovalProcessRecord,
  processFeishuLeaveApproval,
  processFeishuOvertimeApproval,
} from "@/lib/feishu-approval-processing";
import { hasPermission } from "@/lib/permission-service";

async function assertCanManageApprovals() {
  const user = await requireSessionUser();
  const canManageApprovals = await hasPermission(
    user,
    PermissionResource.APPROVAL,
    PermissionLevel.MANAGE,
  );
  const canManageUsers = await hasPermission(
    user,
    PermissionResource.USER,
    PermissionLevel.MANAGE,
  );

  if (!canManageApprovals && !canManageUsers) {
    throw new ValidationError("无权处理审批联动");
  }

  return user;
}

export async function POST(request: NextRequest) {
  try {
    await assertCanManageApprovals();
    const body = await request.json();
    const approval = {
      type: String(body.type ?? ""),
      instance_id: String(body.instance_id ?? ""),
      serial_number: body.serial_number ? String(body.serial_number) : null,
      applicant_id: body.applicant_id ? String(body.applicant_id) : null,
      applicant_name: body.applicant_name ? String(body.applicant_name) : null,
      status: body.status ? String(body.status) : null,
      detail: body.detail ?? null,
    };

    if (!approval.type || !approval.instance_id) {
      throw new ValidationError("审批类型和实例 ID 不能为空");
    }

    const record =
      approval.type === "leave"
        ? await processFeishuLeaveApproval(approval)
        : approval.type === "overtime"
          ? await processFeishuOvertimeApproval(approval)
          : await ensureApprovalProcessRecord(
              approval,
              FeishuApprovalProcessStatus.PENDING,
            );

    return NextResponse.json({ code: 0, data: record });
  } catch (error) {
    return NextResponse.json(
      {
        code: -1,
        msg: error instanceof Error ? error.message : "审批处理失败",
      },
      { status: 400 },
    );
  }
}
