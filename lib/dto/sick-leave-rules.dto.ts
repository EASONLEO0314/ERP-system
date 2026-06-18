import { z } from "zod";
import { salaryRuleConfigSchema } from "@/lib/dto/salary-rules.dto";

export const sickLeaveBracketSchema = z.object({
  from: z.number().int().min(1),
  to: z.number().int().min(1).optional(),
  percentage: z.number().min(0).max(100),
});

export const sickLeaveRuleSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(1).default("Sick leave template"),
  userId: z.string().optional().nullable(),
  projectId: z.string().optional().nullable(),
  brackets: z.array(sickLeaveBracketSchema).min(1),
  effectiveFrom: z.string().min(1),
  effectiveTo: z.string().optional().nullable(),
  enabled: z.boolean().default(true),
  remark: z.string().optional().nullable(),
});

export const salaryRuleConfigWithSickLeaveSchema = salaryRuleConfigSchema.extend({
  sickLeavePayPercentages: z.array(sickLeaveBracketSchema).optional().default([]),
});
