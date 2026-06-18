type AnnualLeaveRuleConfig = {
  yearsOfServiceMin: number;
  yearsOfServiceMax: number | null;
  annualLeaveDays: number;
};

/**
 * 为员工计算年假额度的工具类
 */
export class AnnualLeaveCalculator {
  /**
   * 计算员工总工作年限
   * @param previousWorkYears 加入公司前累计工作年限
   * @param joinedCompanyAt 加入公司日期
   * @param calculateDate 计算日期（默认为当前日期）
   * @returns 总工作年限
   */
  static calculateTotalWorkYears(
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
   * 根据工作年限获取年假天数
   * @param totalWorkYears 总工作年限
   * @param annualLeaveRules 年假规则配置
   * @returns 年假天数
   */
  static getAnnualLeaveDaysForYears(
    totalWorkYears: number,
    annualLeaveRules: AnnualLeaveRuleConfig[],
  ): number {
    if (!annualLeaveRules || annualLeaveRules.length === 0) {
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

    // 按照自定义规则查找
    for (const rule of [...annualLeaveRules].sort((a, b) => b.yearsOfServiceMin - a.yearsOfServiceMin)) {
      if (totalWorkYears >= rule.yearsOfServiceMin) {
        if (rule.yearsOfServiceMax === null || totalWorkYears <= rule.yearsOfServiceMax) {
          return rule.annualLeaveDays;
        }
      }
    }

    // 如果没有匹配的规则，返回0天
    return 0;
  }
}
