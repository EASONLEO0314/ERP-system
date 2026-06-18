import { z } from "zod";

export const annualLeaveRuleSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).default("Annual leave rule"),
  yearsOfServiceMin: z.number().min(0),
  yearsOfServiceMax: z.number().nullable().optional(),
  annualLeaveDays: z.number().int().min(0),
  effectiveFrom: z.string().min(1),
  effectiveTo: z.string().optional().nullable(),
  enabled: z.boolean().default(true),
  remark: z.string().optional().nullable(),
});

export const annualLeaveQuotaConfigSchema = z.object({
  id: z.string().optional(),
  userId: z.string(),
  quotaDays: z.number().int().min(0),
  year: z.number().int().min(2000).max(2100),
  createdAt: z.string().datetime().optional(),
});
