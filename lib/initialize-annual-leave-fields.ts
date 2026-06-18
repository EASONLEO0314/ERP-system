import { prisma } from "@/lib/prisma";

/**
 * 更新所有现有用户，设置年假相关字段的初始值
 */
async function initializeAnnualLeaveFields() {
  console.log("开始初始化用户年假相关字段...");

  try {
    // 获取所有用户
    const users = await prisma.user.findMany();

    console.log(`找到 ${users.length} 个用户进行初始化`);

    // 初始化每个用户的年假相关字段
    for (const user of users) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          joinedCompanyAt: user.joinedCompanyAt || new Date(), // 如果没有入职日期，则设为今天
          previousWorkYears: user.previousWorkYears ?? 0, // 如果没有之前工作年限，则设为0
          currentTotalWorkYears: 0, // 总工作年限先设为0，稍后通过计算函数更新
          annualLeaveQuota: 0, // 年假额度先设为0，稍后通过计算函数更新
          annualLeaveBalance: 0, // 年假余额先设为0
        }
      });
      console.log(`已初始化用户: ${user.name} (${user.id}) 的年假字段`);
    }

    console.log(`成功初始化 ${users.length} 个用户的年假相关字段`);

    // 重新计算每个用户的年假信息
    for (const user of users) {
      // 计算总工作年限
      const totalWorkYears = calculateTotalWorkYears(
        user.previousWorkYears || 0,
        user.joinedCompanyAt,
        new Date()
      );

      // 根据默认规则计算年假天数
      const annualLeaveDays = getAnnualLeaveDaysForYears(totalWorkYears);

      // 更新用户表中的相关字段
      await prisma.user.update({
        where: { id: user.id },
        data: {
          currentTotalWorkYears: totalWorkYears,
          annualLeaveQuota: annualLeaveDays,
          annualLeaveBalance: annualLeaveDays * 8, // 假设每天8小时
        }
      });

      console.log(`已计算用户: ${user.name} (${user.id}) 的年假信息`);
    }

    console.log("所有用户的年假信息已计算完成");
  } catch (error) {
    console.error("初始化用户年假字段时发生错误:", error);
    throw error;
  }
}

/**
 * 计算员工总工作年限
 * @param previousWorkYears 加入公司前累计工作年限
 * @param joinedCompanyAt 加入公司日期
 * @param calculateDate 计算日期（默认为当前日期）
 * @returns 总工作年限
 */
function calculateTotalWorkYears(
  previousWorkYears: number,
  joinedCompanyAt: Date | null,
  calculateDate: Date = new Date()
): number {
  if (!joinedCompanyAt) {
    return previousWorkYears;
  }

  // 计算从入职到计算日期的年限
  const diffMs = calculateDate.getTime() - joinedCompanyAt.getTime();
  const diffYears = diffMs / (1000 * 60 * 60 * 24 * 365.25); // 考虑闰年

  return Math.floor(previousWorkYears + diffYears);
}

/**
 * 根据工作年限获取年假天数（使用默认规则）
 * @param totalWorkYears 总工作年限
 * @returns 年假天数
 */
function getAnnualLeaveDaysForYears(totalWorkYears: number): number {
  // 默认规则：工作满1年不满10年5天，满10年不满20年10天，满20年15天
  if (totalWorkYears >= 20) {
    return 15;
  } else if (totalWorkYears >= 10) {
    return 10;
  } else if (totalWorkYears >= 1) {
    return 5;
  } else {
    return 0;
  }
}

// 如果直接运行此脚本，则执行初始化
if (require.main === module) {
  initializeAnnualLeaveFields()
    .catch(console.error)
    .finally(() => {
      // 关闭 Prisma 客户端连接
      prisma.$disconnect();
    });
}

export { initializeAnnualLeaveFields };