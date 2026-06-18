import { prisma } from "@/lib/prisma";

/**
 * 更新所有的薪资规则配置以确保包含病假分段规则
 */
async function updateAllSalaryRules() {
  console.log("开始更新所有薪资规则配置以确保包含病假分段规则...");

  try {
    // 查找所有薪资规则配置
    const existingRules = await prisma.salaryRuleConfig.findMany();

    if (existingRules.length === 0) {
      console.log("没有找到任何薪资规则配置");
      return;
    }

    console.log(`找到 ${existingRules.length} 个薪资规则配置`);

    let updatedCount = 0;

    // 为每个规则检查并更新病假规则（如果不存在）
    for (const rule of existingRules) {
      // 检查当前规则是否已经有病假分段规则（可能为空数组）
      // 我们需要更新所有记录以确保字段被正确初始化
      await prisma.salaryRuleConfig.update({
        where: { id: rule.id },
        data: {
          sickLeavePayPercentages: rule.sickLeavePayPercentages || []  // 如果字段为null或undefined，则设置为空数组
        }
      });

      updatedCount++;
      console.log(`已处理规则: ${rule.id} (已处理 ${updatedCount}/${existingRules.length})`);
    }

    console.log(`所有 ${updatedCount} 个薪资规则配置已更新完毕`);
  } catch (error) {
    console.error("更新薪资规则时发生错误:", error);
    throw error;
  }
}

// 如果直接运行此脚本，则执行更新
if (require.main === module) {
  updateAllSalaryRules()
    .catch(console.error)
    .finally(() => {
      // 关闭 Prisma 客户端连接
      prisma.$disconnect();
    });
}

export { updateAllSalaryRules };