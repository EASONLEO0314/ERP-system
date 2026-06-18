import { prisma } from "@/lib/prisma";
import { ProjectCategoryBusinessRule, UserCategoryBusinessRule } from "@prisma/client";
import { getValidSalaryRuleForUser } from "@/lib/salary-rules-utils";

/**
 * 项目类别业务规则引擎
 * 处理基于项目类别的业务逻辑
 */
export class ProjectCategoryBusinessRuleEngine {
  /**
   * 根据项目类别获取业务规则
   */
  static async getRulesForCategory(categoryId: string): Promise<ProjectCategoryBusinessRule | null> {
    try {
      const rule = await prisma.projectCategoryBusinessRule.findUnique({
        where: { categoryId },
      });
      return rule;
    } catch (error) {
      console.error(`获取项目类别 ${categoryId} 的业务规则时出错:`, error);
      return null;
    }
  }

  /**
   * 检查某项目类别是否需要审批
   */
  static async requiresApproval(categoryId: string): Promise<boolean> {
    const rule = await this.getRulesForCategory(categoryId);
    return rule?.requiresApproval ?? false;
  }

  /**
   * 获取项目类别的审批级别
   */
  static async getApprovalLevel(categoryId: string): Promise<string | null> {
    const rule = await this.getRulesForCategory(categoryId);
    return rule?.approvalLevel ?? null;
  }

  /**
   * 获取项目类别的工时要求
   */
  static async getHoursRequirements(categoryId: string): Promise<{
    requiredHoursPerDay: number | null;
    maxOvertimeHours: number | null;
  }> {
    const rule = await this.getRulesForCategory(categoryId);
    return {
      requiredHoursPerDay: rule?.requiredHoursPerDay ?? null,
      maxOvertimeHours: rule?.maxOvertimeHours ?? null,
    };
  }

  /**
   * 检查项目类别是否启用预算控制
   */
  static async hasBudgetControl(categoryId: string): Promise<boolean> {
    const rule = await this.getRulesForCategory(categoryId);
    return rule?.budgetControlEnabled ?? false;
  }

  /**
   * 获取项目类别的小时费率
   */
  static async getHourlyRate(categoryId: string): Promise<number | null> {
    const rule = await this.getRulesForCategory(categoryId);
    return rule?.hourlyRate ?? null;
  }

  /**
   * 检查项目类别是否允许修改时间记录
   */
  static async allowsTimeModification(categoryId: string): Promise<boolean> {
    const rule = await this.getRulesForCategory(categoryId);
    return rule?.allowTimeModification ?? true;
  }

  /**
   * 获取项目类别的报告频率
   */
  static async getReportFrequency(categoryId: string): Promise<string> {
    const rule = await this.getRulesForCategory(categoryId);
    return rule?.reportFrequency ?? "WEEKLY";
  }

  /**
   * 获取项目类别的工作流类型
   */
  static async getWorkflowType(categoryId: string): Promise<string | null> {
    const rule = await this.getRulesForCategory(categoryId);
    return rule?.workflowType ?? null;
  }
}

/**
 * 用户类别业务规则引擎
 * 处理基于用户类别的业务逻辑
 */
export class UserCategoryBusinessRuleEngine {
  /**
   * 根据用户类别获取业务规则
   */
  static async getRulesForCategory(categoryId: string): Promise<UserCategoryBusinessRule | null> {
    try {
      const rule = await prisma.userCategoryBusinessRule.findUnique({
        where: { categoryId },
      });
      return rule;
    } catch (error) {
      console.error(`获取用户类别 ${categoryId} 的业务规则时出错:`, error);
      return null;
    }
  }

  /**
   * 获取用户的薪资计算方法
   */
  static async getSalaryCalculationMethod(userId: string): Promise<string> {
    // 优先使用薪资规则配置，如果没有则使用用户类别设置
    const salaryRule = await getValidSalaryRuleForUser(userId, new Date());

    if (salaryRule) {
      // 这里我们假设薪资规则配置中的某个属性对应计算方法
      // 由于薪资规则配置不直接包含计算方法，这里返回一个标识
      return "SALARY_RULE_BASED"; // 使用薪资规则计算
    }

    // 如果没有薪资规则配置，使用用户类别设置
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { userCategoryId: true }
    });

    if (!user?.userCategoryId) {
      return "FIXED_MONTHLY"; // 默认薪资计算方法
    }

    const rule = await this.getRulesForCategory(user.userCategoryId);
    return rule?.salaryCalculationMethod ?? "FIXED_MONTHLY";
  }

  /**
   * 获取用户的基础工资
   */
  static async getBaseSalary(userId: string): Promise<number | null> {
    // 优先使用薪资规则配置
    const salaryRule = await getValidSalaryRuleForUser(userId, new Date());

    if (salaryRule) {
      // 这里我们可以结合其他因素（如项目）来确定基础工资
      // 暂时返回一个计算值或默认值
      return null; // 由薪资规则中的百分比决定
    }

    // 如果没有薪资规则配置，使用用户类别设置
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { userCategoryId: true }
    });

    if (!user?.userCategoryId) {
      return null;
    }

    const rule = await this.getRulesForCategory(user.userCategoryId);
    return rule?.baseSalary ?? null;
  }

  /**
   * 获取用户的加班费率
   */
  static async getOvertimeRate(userId: string): Promise<number> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { userCategoryId: true }
    });

    if (!user?.userCategoryId) {
      return 1.5; // 默认加班费率
    }

    const rule = await this.getRulesForCategory(user.userCategoryId);
    return rule?.overtimeRate ?? 1.5;
  }

  /**
   * 获取用户的提成比例
   */
  static async getCommissionRate(userId: string): Promise<number | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { userCategoryId: true }
    });

    if (!user?.userCategoryId) {
      return null;
    }

    const rule = await this.getRulesForCategory(user.userCategoryId);
    return rule?.commissionRate ?? null;
  }

  /**
   * 获取用户的最大项目访问数量
   */
  static async getMaxProjectAccessCount(userId: string): Promise<number | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { userCategoryId: true }
    });

    if (!user?.userCategoryId) {
      return null;
    }

    const rule = await this.getRulesForCategory(user.userCategoryId);
    return rule?.maxProjectAccessCount ?? null;
  }

  /**
   * 获取用户的最大并发项目数
   */
  static async getMaxConcurrentProjects(userId: string): Promise<number | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { userCategoryId: true }
    });

    if (!user?.userCategoryId) {
      return null;
    }

    const rule = await this.getRulesForCategory(user.userCategoryId);
    return rule?.maxConcurrentProjects ?? null;
  }

  /**
   * 获取用户的工作排班类型
   */
  static async getWorkScheduleType(userId: string): Promise<string | null> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { userCategoryId: true, workScheduleType: true }
    });

    // 优先使用用户个人设置，如果没有则使用类别设置
    if (user?.workScheduleType) {
      return user.workScheduleType;
    }

    if (!user?.userCategoryId) {
      return null;
    }

    const rule = await this.getRulesForCategory(user.userCategoryId);
    return rule?.workScheduleType ?? null;
  }

  /**
   * 获取用户的标准每日工时
   */
  static async getStandardDailyHours(userId: string): Promise<number | null> {
    // 优先使用薪资规则配置中的标准工时
    const salaryRule = await getValidSalaryRuleForUser(userId, new Date());

    if (salaryRule) {
      return salaryRule.standardDailyHours;
    }

    // 如果没有薪资规则配置，使用用户个人设置或类别设置
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { userCategoryId: true, standardDailyHours: true }
    });

    // 优先使用用户个人设置，如果没有则使用类别设置
    if (user?.standardDailyHours && user.standardDailyHours > 0) {
      return user.standardDailyHours;
    }

    if (!user?.userCategoryId) {
      return null;
    }

    const rule = await this.getRulesForCategory(user.userCategoryId);
    return rule?.standardDailyHours ?? null;
  }

  /**
   * 检查用户是否有权访问特定功能
   */
  static async canAccessFeature(userId: string, feature: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { userCategoryId: true }
    });

    if (!user?.userCategoryId) {
      return true; // 没有类别信息的用户，默认允许访问
    }

    const rule = await this.getRulesForCategory(user.userCategoryId);

    // 检查是否在限制功能列表中
    if (rule?.restrictedFeatures) {
      try {
        const restrictedFeatures = JSON.parse(rule.restrictedFeatures);
        if (Array.isArray(restrictedFeatures) && restrictedFeatures.includes(feature)) {
          return false;
        }
      } catch (e) {
        console.warn("解析受限功能列表失败:", e);
      }
    }

    // 检查是否在允许功能列表中
    if (rule?.allowedFeatures) {
      try {
        const allowedFeatures = JSON.parse(rule.allowedFeatures);
        if (Array.isArray(allowedFeatures)) {
          return allowedFeatures.includes(feature);
        }
      } catch (e) {
        console.warn("解析允许功能列表失败:", e);
      }
    }

    // 如果没有明确的允许列表，则默认允许访问
    return true;
  }
}

/**
 * 通用业务规则引擎
 * 整合项目和用户类别的业务规则处理
 */
export class CategoryBusinessRuleEngine {
  static project = ProjectCategoryBusinessRuleEngine;
  static user = UserCategoryBusinessRuleEngine;

  /**
   * 检查某项目基于其类别是否需要审批
   */
  static async projectRequiresApproval(projectId: string): Promise<boolean> {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { categoryId: true }
    });

    if (!project?.categoryId) {
      return false;
    }

    return await this.project.requiresApproval(project.categoryId);
  }

  /**
   * 检查某用户基于其类别是否有权访问特定功能
   */
  static async userCanAccessFeature(userId: string, feature: string): Promise<boolean> {
    return await this.user.canAccessFeature(userId, feature);
  }
}
