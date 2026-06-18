import { prisma } from "@/lib/prisma";

/**
 * 更新所有现有用户，初始化年假相关字段
 */
async function updateExistingUsers() {
  console.log("开始更新现有用户，初始化年假相关字段...");

  try {
    // 获取所有用户
    const users = await prisma.user.findMany();

    console.log(`找到 ${users.length} 个用户进行更新`);

    // 更新每个用户的年假相关字段
    for (const user of users) {
      await prisma.user.update({
        where: { id: user.id },
        data: {
          previousWorkYears: user.previousWorkYears || 0,
          currentTotalWorkYears: user.currentTotalWorkYears || 0,
          annualLeaveQuota: user.annualLeaveQuota || 0,
          annualLeaveBalance: user.annualLeaveBalance || 0,
        }
      });
      console.log(`已更新用户: ${user.name} (${user.id})`);
    }

    console.log(`成功更新 ${users.length} 个用户`);
  } catch (error) {
    console.error("更新现有用户时发生错误:", error);
    throw error;
  }
}

// 如果直接运行此脚本，则执行更新
if (require.main === module) {
  updateExistingUsers()
    .catch(console.error)
    .finally(() => {
      // 关闭 Prisma 客户端连接
      prisma.$disconnect();
    });
}

export { updateExistingUsers };