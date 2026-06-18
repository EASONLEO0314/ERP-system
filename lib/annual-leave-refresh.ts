import { refreshAnnualLeaveQuotas } from "@/lib/actions/annual-leave-rules";

/**
 * 自动年假额度刷新服务
 * 每年1月1日运行，更新所有员工的年假额度
 */
export async function runAnnualLeaveQuotaRefresh() {
  console.log("开始执行年假额度自动刷新任务...");

  try {
    const now = new Date();

    // 检查是否为1月1日
    if (now.getMonth() === 0 && now.getDate() === 1) { // 0 = January
      console.log(`正在刷新日期: ${now.toISOString()}`);

      const result = await refreshAnnualLeaveQuotas();

      if (result.success) {
        console.log(`年假额度刷新成功: ${result.message}`);
        return { success: true, message: result.message };
      } else {
        console.error(`年假额度刷新失败: ${result.message}`);
        return { success: false, message: result.message };
      }
    } else {
      const nextRefresh = new Date(now.getFullYear() + 1, 0, 1); // 下一年的1月1日
      console.log(`今天不是1月1日，下次刷新将在: ${nextRefresh.toISOString()}`);
      return {
        success: true,
        message: `今天不是1月1日，跳过年假额度刷新任务，下次刷新: ${nextRefresh.getFullYear()}-01-01`
      };
    }
  } catch (error) {
    console.error("执行年假额度刷新任务时发生错误:", error);
    return {
      success: false,
      message: `执行年假额度刷新任务时发生错误: ${(error as Error).message}`
    };
  }
}

/**
 * 手动触发年假额度刷新
 * 用于调试或特殊情况下的手动执行
 */
export async function manualRefreshAnnualLeaveQuotas() {
  console.log("手动触发年假额度刷新...");

  try {
    const result = await refreshAnnualLeaveQuotas();

    console.log(`手动刷新结果: ${result.message}`);
    return result;
  } catch (error) {
    console.error("手动刷新年假额度时发生错误:", error);
    return {
      success: false,
      message: `手动刷新年假额度时发生错误: ${(error as Error).message}`
    };
  }
}