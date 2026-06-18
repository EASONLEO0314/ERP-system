import { z } from "zod";

// 定义项目数据的验证模式
export const ProjectDataSchema = z.object({
  projectNumber: z.string().optional(), // 项目编号
  projectName: z.string().min(1, "项目名称不能为空"),
  projectLeader: z.string().min(1, "项目负责人不能为空"),
  projectCategory: z.string().min(1, "项目分类不能为空"),
  projectPhase: z.string().optional(), // 项目阶段
  projectMembers: z.string().optional(), // 项目人员，以逗号分隔
  subPhase: z.string().optional(), // 子阶段
  startDate: z.string().optional(), // 开始日期
  endDate: z.string().optional(), // 结束日期
  status: z.string().optional(), // 状态
});

export type ProjectData = z.infer<typeof ProjectDataSchema>;

// 解析项目成员字符串
export function parseProjectMembers(membersStr: string | undefined): string[] {
  if (!membersStr) return [];
  return membersStr.split(',')
    .map(member => member.trim())
    .filter(member => member.length > 0);
}

// 日期格式转换
export function parseDate(dateStr: string | undefined): Date | null {
  if (!dateStr) return null;
  // 尝试解析多种日期格式
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) {
    // 如果直接解析失败，尝试其他格式
    if (dateStr.includes('/')) {
      // 尝试 MM/DD/YYYY 或 MM/DD/YY 格式
      const parts = dateStr.split('/');
      if (parts.length === 3) {
        const [month, day, year] = parts;
        const fullYear = year.length === 2 ? `20${year}` : year;
        return new Date(`${fullYear}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`);
      }
    } else if (dateStr.includes('-')) {
      // 尝试 YYYY-MM-DD 格式
      return new Date(dateStr);
    }
  }
  return date;
}

// 状态映射
export function mapStatus(status: string | undefined): 'ACTIVE' | 'PAUSED' | 'ARCHIVED' {
  if (!status) return 'ACTIVE';

  const normalizedStatus = status.toLowerCase().trim();
  if (normalizedStatus.includes('履约') || normalizedStatus.includes('售中') || normalizedStatus.includes('开发') ||
      normalizedStatus.includes('测试') || normalizedStatus.includes('探索研究') || normalizedStatus.includes('案例')) {
    return 'ACTIVE';
  } else if (normalizedStatus.includes('暂停') || normalizedStatus.includes('预售') || normalizedStatus.includes('前期')) {
    return 'PAUSED';
  } else {
    return 'ARCHIVED';
  }
}