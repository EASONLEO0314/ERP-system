import { NextRequest } from "next/server";
import { requireSessionUser } from "@/lib/auth";
import { refreshAnnualLeaveQuotas } from "@/lib/actions/annual-leave-rules";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    // 验证是否为系统内部调用或管理员调用
    // 在生产环境中，这可能来自定时任务或计划任务

    // 如果是来自计划任务，则跳过会话验证
    // 但在当前实现中，我们需要一个会话来验证权限
    const url = new URL(request.url);
    const internalCall = url.searchParams.get("internal") === "true";

    if (!internalCall) {
      // 非内部调用需要验证会话
      await requireSessionUser();
    }

    // 执行年假额度刷新
    const result = await refreshAnnualLeaveQuotas();

    return Response.json({
      success: result.success,
      message: result.message,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("刷新年假额度时发生错误:", error);
    return Response.json({
      success: false,
      message: "刷新年假额度失败: " + (error as Error).message,
      timestamp: new Date().toISOString(),
    }, { status: 500 });
  }
}
