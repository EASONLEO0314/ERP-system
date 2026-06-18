/**
 * 病假分段计薪计算工具类
 * 提供病假按累计天数分段计算薪资的功能
 */

export interface SickLeaveBracket {
  from: number;      // 起始天数（包含）
  to: number | null; // 结束天数（包含），如果为null表示无限制
  percentage: number; // 计薪比例(%)
}

export class SickLeavePayCalculator {
  /**
   * 根据病假累计天数计算适用的计薪比例
   * @param cumulativeDays 累计病假天数
   * @param brackets 病假分段规则数组
   * @returns 适用的计薪比例
   */
  static calculatePayPercentage(cumulativeDays: number, brackets: SickLeaveBracket[]): number {
    // 按照from字段排序，确保区间顺序正确
    const sortedBrackets = [...brackets].sort((a, b) => a.from - b.from);

    // 遍历区间找到适用的计薪比例
    for (const bracket of sortedBrackets) {
      // 如果累计天数在当前区间内
      if (cumulativeDays >= bracket.from) {
        if (bracket.to === null || cumulativeDays <= bracket.to) {
          return bracket.percentage;
        }
      }
    }

    // 如果没有找到适用区间，返回0
    return 0;
  }

  /**
   * 根据多个病假时间段计算整个期间的平均计薪比例
   * @param previousCumulativeDays 当前期间之前累计的病假天数
   * @param leaveDuration 本次病假天数
   * @param brackets 病假分段规则数组
   * @returns 平均计薪比例
   */
  static calculateAveragePayPercentage(
    previousCumulativeDays: number,
    leaveDuration: number,
    brackets: SickLeaveBracket[]
  ): number {
    let totalWeightedPercentage = 0;
    let totalDays = 0;

    // 对每一天计算其适用的计薪比例
    for (let dayOffset = 0; dayOffset < leaveDuration; dayOffset++) {
      const cumulativeDay = previousCumulativeDays + dayOffset + 1;
      const percentage = this.calculatePayPercentage(cumulativeDay, brackets);
      totalWeightedPercentage += percentage;
      totalDays++;
    }

    return totalDays > 0 ? totalWeightedPercentage / totalDays : 0;
  }

  /**
   * 验证病假分段规则的合法性
   * @param brackets 病假分段规则数组
   * @returns 验证结果
   */
  static validateBrackets(brackets: SickLeaveBracket[]): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (brackets.length === 0) {
      errors.push("至少需要配置一个病假分段规则");
      return { valid: false, errors };
    }

    // 按照from字段排序
    const sortedBrackets = [...brackets].sort((a, b) => a.from - b.from);

    // 检查规则的有效性
    for (let i = 0; i < sortedBrackets.length; i++) {
      const bracket = sortedBrackets[i];

      // 验证字段值
      if (bracket.from < 1) {
        errors.push(`第${i + 1}个区间的起始天数必须大于0`);
      }

      if (bracket.to !== null && bracket.to < bracket.from) {
        errors.push(`第${i + 1}个区间的结束天数不能小于起始天数`);
      }

      if (bracket.percentage < 0 || bracket.percentage > 100) {
        errors.push(`第${i + 1}个区间的计薪比例必须在0-100之间`);
      }

      // 检查区间重叠
      if (i > 0) {
        const prevBracket = sortedBrackets[i - 1];

        if (prevBracket.to !== null && prevBracket.to >= bracket.from) {
          errors.push(`第${i}个区间(${prevBracket.from}-${prevBracket.to})与第${i + 1}个区间(${bracket.from}-${bracket.to ?? '∞'})存在重叠`);
        }

        if (prevBracket.to === null) {
          errors.push(`第${i}个区间没有设置结束天数，但后面还有其他区间`);
        }
      }
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}