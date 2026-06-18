import { prisma } from "@/lib/prisma";

/**
 * 初始化默认薪资规则配置
 * 为系统创建默认的全局薪资规则
 */
async function initializeDefaultSalaryRules() {
  console.log("开始初始化默认薪资规则...");

  try {
    // 检查是否已存在全局规则
    const existingGlobalRule = await prisma.salaryRuleConfig.findFirst({
      where: {
        userId: null,
        projectId: null,
      }
    });

    if (existingGlobalRule) {
      console.log("默认全局薪资规则已存在，跳过初始化");
      return;
    }

    // 创建默认全局薪资规则，包含空的病假分段计薪规则
    const defaultRule = await prisma.salaryRuleConfig.create({
      data: {
        hourlyRatePercentage: 100.0, // 项目工时计薪比例
        annualLeavePayPercentage: 100.0, // 年假计薪比例
        compTimePayPercentage: 100.0, // 调休假计薪比例
        personalLeavePayPercentage: 0.0, // 事假计薪比例
        sickLeavePayPercentages: [], // 病假分段计薪比例 - 初始为空数组
        standardDailyHours: 8.0, // 每日标准工时
        effectiveFrom: new Date("2024-01-01"), // 生效日期
        effectiveTo: null, // 永久有效
      }
    });

    console.log(`默认薪资规则已创建，ID: ${defaultRule.id}`);

    // 如果系统中已有用户或项目，可以询问是否为其创建初始规则
    const userCount = await prisma.user.count();
    const projectCount = await prisma.project.count();

    if (userCount > 0 || projectCount > 0) {
      console.log(`检测到系统中有 ${userCount} 个用户和 ${projectCount} 个项目`);
      console.log("可以根据需要为特定用户或项目创建薪资规则");
    }

    console.log("默认薪资规则初始化完成");
  } catch (error) {
    console.error("初始化默认薪资规则时发生错误:", error);
    throw error;
  }
}

// 如果直接运行此脚本，则执行初始化
if (require.main === module) {
  initializeDefaultSalaryRules()
    .catch(console.error)
    .finally(() => {
      // 关闭 Prisma 客户端连接
      prisma.$disconnect();
    });
}

export { initializeDefaultSalaryRules };