import { z } from "zod";

// 项目类别业务规则 DTO
export const ProjectCategoryBusinessRuleDto = z.object({
  categoryId: z.string().min(1, "类别ID不能为空"),
  requiredHoursPerDay: z.number().positive("每日工时必须大于0").nullable().optional(),
  maxOvertimeHours: z.number().nonnegative("加班工时不能为负数").nullable().optional(),
  requiresApproval: z.boolean().default(false),
  approvalLevel: z.enum(["BASIC", "MEDIUM", "ADVANCED"]).nullable().optional(),
  budgetControlEnabled: z.boolean().default(false),
  hourlyRate: z.number().positive("小时费率必须大于0").nullable().optional(),
  workflowType: z.string().nullable().optional(),
  reportFrequency: z.enum(["DAILY", "WEEKLY", "MONTHLY", "QUARTERLY"]).default("WEEKLY"),
  allowTimeModification: z.boolean().default(true),
});

export type ProjectCategoryBusinessRuleInput = z.infer<typeof ProjectCategoryBusinessRuleDto>;

// 用户类别业务规则 DTO
export const UserCategoryBusinessRuleDto = z.object({
  categoryId: z.string().min(1, "类别ID不能为空"),
  salaryCalculationMethod: z.enum(["FIXED_MONTHLY", "HOURLY_RATE", "COMMISSION_BASED", "HYBRID"]).default("FIXED_MONTHLY"),
  baseSalary: z.number().positive("基础工资必须大于0").nullable().optional(),
  overtimeRate: z.number().positive("加班费率必须大于0").default(1.5),
  commissionRate: z.number().min(0).max(1, "提成比例应在0-1之间").nullable().optional(),
  defaultPermissions: z.string().nullable().optional(), // JSON格式的权限字符串
  maxProjectAccessCount: z.number().int().positive("最大项目访问数量必须为正整数").nullable().optional(),
  maxConcurrentProjects: z.number().int().positive("最大并发项目数必须为正整数").nullable().optional(),
  workScheduleType: z.enum(["FIXED", "FLEXIBLE"]).nullable().optional(),
  standardDailyHours: z.number().positive("标准每日工时必须大于0").nullable().optional(),
  allowedFeatures: z.string().nullable().optional(), // JSON格式的功能列表
  restrictedFeatures: z.string().nullable().optional(), // JSON格式的限制功能列表
});

export type UserCategoryBusinessRuleInput = z.infer<typeof UserCategoryBusinessRuleDto>;

// 创建/更新 DTO 验证器
export const CreateProjectCategoryBusinessRuleDto = ProjectCategoryBusinessRuleDto;
export const UpdateProjectCategoryBusinessRuleDto = ProjectCategoryBusinessRuleDto.extend({
  id: z.string().min(1, "规则ID不能为空"),
});

export const CreateUserCategoryBusinessRuleDto = UserCategoryBusinessRuleDto;
export const UpdateUserCategoryBusinessRuleDto = UserCategoryBusinessRuleDto.extend({
  id: z.string().min(1, "规则ID不能为空"),
});