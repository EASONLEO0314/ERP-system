import { CategoryBusinessRuleEngine } from "@/lib/business-rules/category-business-rule-engine";
import { PermissionResource, PermissionLevel } from "@prisma/client";
import { hasPermission } from "@/lib/permission-service";
import { toSessionUser } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { SalaryCalculator } from "@/lib/salary-calculator";
import { SickLeavePayCalculator } from "@/lib/sick-leave-calculator";
import { AnnualLeaveCalculator } from "@/lib/annual-leave-calculator";

/**
 * 工时管理相关的业务规则检查
 */
export class HoursManagementBusinessRules {
  /**
   * 检查某项目是否超出每日最低工时要求
   */
  static async checkRequiredHoursPerDay(projectId: string, dailyHours: number): Promise<{ valid: boolean; message: string }> {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { categoryId: true }
    });

    if (!project?.categoryId) {
      return { valid: true, message: "项目类别未知，无法验证工时要求" };
    }

    const { requiredHoursPerDay } = await CategoryBusinessRuleEngine.project.getHoursRequirements(project.categoryId);

    if (requiredHoursPerDay && dailyHours < requiredHoursPerDay) {
      return {
        valid: false,
        message: `该项目类别要求每日最少${requiredHoursPerDay}小时，当前仅记录了${dailyHours}小时`
      };
    }

    return { valid: true, message: "" };
  }

  /**
   * 检查某项目是否超出最大加班工时
   */
  static async checkMaxOvertimeHours(projectId: string, overtimeHours: number): Promise<{ valid: boolean; message: string }> {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { categoryId: true }
    });

    if (!project?.categoryId) {
      return { valid: true, message: "项目类别未知，无法验证加班工时限制" };
    }

    const { maxOvertimeHours } = await CategoryBusinessRuleEngine.project.getHoursRequirements(project.categoryId);

    if (maxOvertimeHours && overtimeHours > maxOvertimeHours) {
      return {
        valid: false,
        message: `该项目类别要求最大加班时间为${maxOvertimeHours}小时，当前申请${overtimeHours}小时`
      };
    }

    return { valid: true, message: "" };
  }

  /**
   * 检查用户是否允许修改时间记录
   */
  static async checkAllowTimeModification(projectId: string): Promise<{ valid: boolean; message: string }> {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { categoryId: true }
    });

    if (!project?.categoryId) {
      return { valid: true, message: "项目类别未知，允许修改时间记录" };
    }

    const allowsModification = await CategoryBusinessRuleEngine.project.allowsTimeModification(project.categoryId);

    if (!allowsModification) {
      return {
        valid: false,
        message: "该项目类别不允许修改时间记录"
      };
    }

    return { valid: true, message: "" };
  }
}

/**
 * 审批流程相关的业务规则检查
 */
export class ApprovalBusinessRules {
  /**
   * 检查某项目是否需要审批
   */
  static async checkRequiresApproval(projectId: string): Promise<boolean> {
    return await CategoryBusinessRuleEngine.projectRequiresApproval(projectId);
  }

  /**
   * 获取某项目的审批级别
   */
  static async getApprovalLevel(projectId: string): Promise<string | null> {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { categoryId: true }
    });

    if (!project?.categoryId) {
      return null;
    }

    return await CategoryBusinessRuleEngine.project.getApprovalLevel(project.categoryId);
  }

  /**
   * 检查用户是否有足够权限进行审批
   */
  static async checkApprovalPermission(userId: string, approvalLevel: string): Promise<boolean> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        username: true,
        systemRole: true,
        departmentId: true,
        department: { select: { name: true } },
      },
    });

    if (!user) {
      return false;
    }

    const sessionUser = toSessionUser(user);

    // 根据审批级别检查用户权限
    switch (approvalLevel) {
      case "BASIC":
        // 基础审批：团队领导或项目经理
        return await hasPermission(
          sessionUser,
          PermissionResource.APPROVAL,
          PermissionLevel.EDIT
        );
      case "MEDIUM":
        // 中级审批：部门领导或高级管理人员
        return await hasPermission(
          sessionUser,
          PermissionResource.APPROVAL,
          PermissionLevel.MANAGE
        );
      case "ADVANCED":
        // 高级审批：系统管理员或高层管理者
        return await hasPermission(
          sessionUser,
          PermissionResource.APPROVAL,
          PermissionLevel.MANAGE
        );
      default:
        return false;
    }
  }
}

/**
 * 预算控制相关的业务规则检查
 */
export class BudgetControlBusinessRules {
  /**
   * 检查某项目是否启用预算控制
   */
  static async hasBudgetControl(projectId: string): Promise<boolean> {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { categoryId: true }
    });

    if (!project?.categoryId) {
      return false;
    }

    return await CategoryBusinessRuleEngine.project.hasBudgetControl(project.categoryId);
  }

  /**
   * 获取某项目的小时费率
   */
  static async getProjectHourlyRate(projectId: string): Promise<number | null> {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { categoryId: true }
    });

    if (!project?.categoryId) {
      return null;
    }

    return await CategoryBusinessRuleEngine.project.getHourlyRate(project.categoryId);
  }

  /**
   * 计算基于项目类别的预算
   */
  static async calculateProjectBudget(projectId: string, hours: number): Promise<number> {
    const hourlyRate = await this.getProjectHourlyRate(projectId);
    if (hourlyRate === null) {
      return 0;
    }
    return hourlyRate * hours;
  }
}

/**
 * 薪资计算相关的业务规则检查
 */
export class SalaryBusinessRules {
  /**
   * 获取用户的薪资计算方法
   */
  static async getSalaryCalculationMethod(userId: string): Promise<string> {
    return await CategoryBusinessRuleEngine.user.getSalaryCalculationMethod(userId);
  }

  /**
   * 获取用户的基础工资
   */
  static async getBaseSalary(userId: string): Promise<number | null> {
    return await CategoryBusinessRuleEngine.user.getBaseSalary(userId);
  }

  /**
   * 获取用户的加班费率
   */
  static async getOvertimeRate(userId: string): Promise<number> {
    return await CategoryBusinessRuleEngine.user.getOvertimeRate(userId);
  }

  /**
   * 获取用户的提成比例
   */
  static async getCommissionRate(userId: string): Promise<number | null> {
    return await CategoryBusinessRuleEngine.user.getCommissionRate(userId);
  }

  /**
   * 获取用户特定日期的薪资规则
   */
  static async getUserSalaryRuleForDate(userId: string, date: Date) {
    const { getEffectiveSalaryRuleForUser } = await import("@/lib/actions/salary-rules");
    const result = await getEffectiveSalaryRuleForUser(userId, date);
    return result.data;
  }

  /**
   * 获取项目特定日期的薪资规则
   */
  static async getProjectSalaryRuleForDate(projectId: string, date: Date) {
    const { getEffectiveSalaryRuleForProject } = await import("@/lib/actions/salary-rules");
    const result = await getEffectiveSalaryRuleForProject(projectId, date);
    return result.data;
  }

  /**
   * 计算病假根据分段规则的薪资比例
   */
  static async calculateSickLeavePayPercentage(
    userId: string,
    currentLeaveStartDate: Date,
    currentLeaveEndDate: Date
  ): Promise<number> {
    const { calculateSickLeavePayPercentage } = await import("@/lib/actions/sick-leave-rules");
    return await calculateSickLeavePayPercentage(userId, currentLeaveStartDate, currentLeaveEndDate);
  }

  /**
   * 计算用户的年假额度
   */
  static async calculateAnnualLeaveQuota(userId: string): Promise<number> {
    // 获取用户信息
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        previousWorkYears: true,
        joinedCompanyAt: true,
        currentTotalWorkYears: true,
        annualLeaveQuota: true,
      }
    });

    if (!user) {
      throw new Error("用户不存在");
    }

    // 如果已经有计算好的年假额度，直接返回
    if (user.annualLeaveQuota !== null) {
      return user.annualLeaveQuota;
    }

    // 计算总工作年限
    const totalWorkYears = AnnualLeaveCalculator.calculateTotalWorkYears(
      user.previousWorkYears || 0,
      user.joinedCompanyAt,
      new Date()
    );

    // 获取年假规则
    const { getAnnualLeaveRules } = await import("@/lib/actions/annual-leave-rules");
    const rulesResult = await getAnnualLeaveRules({ effectiveDate: new Date().toISOString() });

    if (rulesResult.success && rulesResult.data) {
      // 根据工作年限获取年假天数
      const annualLeaveDays = AnnualLeaveCalculator.getAnnualLeaveDaysForYears(totalWorkYears, rulesResult.data);

      // 更新用户表中的总工作年限和年假额度
      await prisma.user.update({
        where: { id: userId },
        data: {
          currentTotalWorkYears: totalWorkYears,
          annualLeaveQuota: annualLeaveDays,
        }
      });

      return annualLeaveDays;
    } else {
      // 如果无法获取规则，使用默认规则
      const annualLeaveDays = AnnualLeaveCalculator.getAnnualLeaveDaysForYears(totalWorkYears, []);

      // 更新用户表中的总工作年限和年假额度
      await prisma.user.update({
        where: { id: userId },
        data: {
          currentTotalWorkYears: totalWorkYears,
          annualLeaveQuota: annualLeaveDays,
        }
      });

      return annualLeaveDays;
    }
  }

  /**
   * 计算用户的总薪资（基于工时和规则）
   */
  static async calculateTotalSalary(
    userId: string,
    workHours: number,
    annualLeaveHours: number,
    compTimeHours: number,
    personalLeaveHours: number,
    sickLeaveHours: number, // 新增病假小时数参数
    overtimeHours: number,
    baseHourlyRate: number,
    date: Date
  ): Promise<number> {
    // 获取用户在指定日期的薪资规则
    const salaryRule = await this.getUserSalaryRuleForDate(userId, date);

    if (!salaryRule) {
      // 如果没有找到特定规则，使用默认值
      const defaultRule = {
        hourlyRatePercentage: 100.0,
        annualLeavePayPercentage: 100.0,
        compTimePayPercentage: 100.0,
        personalLeavePayPercentage: 0.0,
        standardDailyHours: 8.0,
        effectiveFrom: new Date("1970-01-01"),
        effectiveTo: null,
        id: "default"
      };

      const calculation = SalaryCalculator.calculateSalary(
        workHours,
        annualLeaveHours,
        compTimeHours,
        personalLeaveHours + sickLeaveHours, // 简化处理，病假合并到个人事假
        overtimeHours,
        baseHourlyRate,
        defaultRule
      );

      return calculation.netSalary;
    }

    // 计算病假薪资（使用分段规则）
    let sickLeavePayPercentage = 0;
    if (sickLeaveHours > 0) {
      // 需要确定病假的起止日期
      // 这里简化处理，实际应用中需要更复杂逻辑
      const leaveDuration = sickLeaveHours / salaryRule.standardDailyHours; // 根据标准每日工时计算天数
      const fakeLeaveStart = new Date(date);
      const fakeLeaveEnd = new Date(fakeLeaveStart);
      fakeLeaveEnd.setDate(fakeLeaveStart.getDate() + Math.floor(leaveDuration));

      // 获取病假分段规则
      const sickLeavePayPercentages = Array.isArray(salaryRule.sickLeavePayPercentages)
        ? salaryRule.sickLeavePayPercentages
        : [];

      if (sickLeavePayPercentages.length > 0) {
        const previousSickDays = 0; // 实际应用中应从数据库获取本年度已休病假天数

        sickLeavePayPercentage = SickLeavePayCalculator.calculateAveragePayPercentage(
          previousSickDays,
          leaveDuration,
          sickLeavePayPercentages
        );
      } else {
        sickLeavePayPercentage = 0; // 默认病假无薪
      }
    }

    // 创建包含病假规则的薪资计算参数
    const calculation = SalaryCalculator.calculateSalary(
      workHours,
      annualLeaveHours,
      compTimeHours,
      personalLeaveHours + sickLeaveHours, // 合并病假和事假
      overtimeHours,
      baseHourlyRate,
      {
        ...salaryRule,
        personalLeavePayPercentage: salaryRule.personalLeavePayPercentage,
        sickLeavePayPercentage: sickLeavePayPercentage
      }
    );

    return calculation.netSalary;
  }
}

/**
 * 权限控制相关的业务规则检查
 */
export class PermissionBusinessRules {
  /**
   * 检查用户是否有权访问特定功能
   */
  static async canAccessFeature(userId: string, feature: string): Promise<boolean> {
    return await CategoryBusinessRuleEngine.userCanAccessFeature(userId, feature);
  }

  /**
   * 检查用户是否有权访问特定项目
   */
  static async canAccessProject(userId: string, projectId: string): Promise<boolean> {
    void projectId;

    // 首先检查用户类别限制
    const maxAccessCount = await CategoryBusinessRuleEngine.user.getMaxProjectAccessCount(userId);

    if (maxAccessCount !== null) {
      // 获取用户已访问的项目数量
      const userProjectCount = await prisma.projectMember.count({
        where: { userId }
      });

      if (userProjectCount >= maxAccessCount) {
        return false;
      }
    }

    // 检查是否超过并发项目限制
    const maxConcurrent = await CategoryBusinessRuleEngine.user.getMaxConcurrentProjects(userId);

    if (maxConcurrent !== null) {
      // 这里简化处理，实际上需要更复杂的逻辑来判断活跃项目
      const activeProjectCount = await prisma.projectMember.count({
        where: {
          userId,
          project: {
            status: "ACTIVE" // 假设有项目状态字段
          }
        }
      });

      if (activeProjectCount >= maxConcurrent) {
        return false;
      }
    }

    return true;
  }
}
