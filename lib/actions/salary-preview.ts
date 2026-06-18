"use server";

import { endOfWeek } from "date-fns";
import { PermissionLevel, PermissionResource } from "@prisma/client";
import { requireSessionUser } from "@/lib/auth";
import { getWeekStartForDate } from "@/lib/dates";
import { ValidationError } from "@/lib/errors";
import { hasPermission } from "@/lib/permission-service";
import {
  calculatePayrollForWeek,
  type PayrollCalculationResult,
} from "@/lib/payroll-calculation-service";

/**
 * 为特定日期获取薪资统计预览
 *
 * @param userId 用户ID
 * @param date 日期
 * @returns 薪资统计结果
 */
export async function getSalaryPreviewForDate(
  userId: string,
  date: Date
): Promise<{ success: boolean; message: string; data?: PayrollCalculationResult }> {
  try {
    const user = await requireSessionUser();

    // 验证权限：用户只能查看自己的薪资预览，或者具有管理权限
    if (userId !== user.id) {
      // 检查是否具有管理权限
      const hasManagePermission = await hasPermission(
        user,
        PermissionResource.USER,
        PermissionLevel.MANAGE
      );

      if (!hasManagePermission) {
        throw new ValidationError("无权查看其他用户的薪资预览");
      }
    }

    // 获取用户在该日期的周范围
    const weekStart = getWeekStartForDate(date);
    const weekEnd = endOfWeek(date, { weekStartsOn: 1 });

    // 使用薪资计算器计算周薪资
    const result = await calculatePayrollForWeek(userId, weekStart, weekEnd);

    return {
      success: true,
      message: "薪资预览计算成功",
      data: result
    };
  } catch (error) {
    if (error instanceof ValidationError) {
      return { success: false, message: error.message };
    }
    return { success: false, message: "薪资预览计算失败" };
  }
}

/**
 * 为特定周获取薪资统计预览
 *
 * @param userId 用户ID
 * @param weekStartStr 周开始日期字符串（格式：YYYY-MM-DD）
 * @returns 薪资统计结果
 */
export async function getSalaryPreviewForWeek(
  userId: string,
  weekStartStr: string
): Promise<{ success: boolean; message: string; data?: PayrollCalculationResult }> {
  try {
    const user = await requireSessionUser();

    // 验证权限
    if (userId !== user.id) {
      const hasManagePermission = await hasPermission(
        user,
        PermissionResource.USER,
        PermissionLevel.MANAGE
      );

      if (!hasManagePermission) {
        throw new ValidationError("无权查看其他用户的薪资预览");
      }
    }

    const weekStart = new Date(weekStartStr);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6); // 一周7天

    // 使用薪资计算器计算周薪资
    const result = await calculatePayrollForWeek(userId, weekStart, weekEnd);

    return {
      success: true,
      message: "周薪资预览计算成功",
      data: result
    };
  } catch (error) {
    if (error instanceof ValidationError) {
      return { success: false, message: error.message };
    }
    return { success: false, message: "周薪资预览计算失败" };
  }
}
