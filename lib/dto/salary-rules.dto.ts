import { z } from "zod";

// 薪资规则配置 DTO
export const salaryRuleConfigSchema = z.object({
  id: z.string().optional(), // ID是可选的，用于更新操作
  projectId: z.string().optional().nullable(), // 项目ID，为空表示全局规则
  userId: z.string().optional().nullable(),    // 用户ID，为空表示全局规则
  hourlyRatePercentage: z.number().min(0).max(100).default(100.0), // 项目工时计薪比例
  annualLeavePayPercentage: z.number().min(0).max(100).default(100.0), // 年假计薪比例
  compTimePayPercentage: z.number().min(0).max(100).default(100.0), // 调休假计薪比例
  personalLeavePayPercentage: z.number().min(0).max(100).default(0.0), // 事假计薪比例
  standardDailyHours: z.number().min(1).max(24).default(8.0), // 每日标准工时
  effectiveFrom: z.string().datetime(), // 生效日期
  effectiveTo: z.string().datetime().optional().nullable(), // 失效日期（可选）
});

// 用于验证薪资记录快照的 DTO
export const salaryRecordSnapshotSchema = z.object({
  userId: z.string(),
  period: z.string(), // 期间格式如 "YYYY-MM"
  totalHours: z.number().min(0).default(0),
  annualLeaveHours: z.number().min(0).default(0),
  compTimeHours: z.number().min(0).default(0),
  personalLeaveHours: z.number().min(0).default(0),
  overtimeHours: z.number().min(0).default(0),
  salaryDetails: z.any(), // JSON格式的薪资详情
  ruleSnapshot: z.any(),  // JSON格式的规则快照
  calculatedBy: z.string(), // 计算人ID
  confirmedAt: z.string().datetime().optional().nullable(), // 确认时间
  confirmedBy: z.string().optional().nullable(), // 确认人ID
});