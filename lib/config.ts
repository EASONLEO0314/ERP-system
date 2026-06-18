/** 允许编辑多少天以前的日报，null 表示不限制 */
export const REPORT_EDIT_DAYS: number | null = null;

/** 单份日报合计工时上限 */
export const MAX_DAILY_HOURS = Number(process.env.MAX_DAILY_HOURS ?? 16);

/** 允许往前补填的天数（0 = 仅今天） */
export const REPORT_BACKFILL_DAYS = Number(process.env.REPORT_BACKFILL_DAYS ?? 1);

/** 合计工时黄色提醒阈值（不拦截） */
export const HOURS_WARNING_THRESHOLD = 12;

/** 按天坐班标准日工时 */
export const STANDARD_DAILY_HOURS = 8;

/** 未填报提醒统计的工作日（0=周日 … 6=周六） */
export const WORKDAYS = [1, 2, 3, 4, 5] as const;

export const ROLE_LABELS = {
  SUPER_ADMIN: "超级管理员",
  LEADER: "项目负责人",
  MEMBER: "执行人",
  SALES: "销售",
} as const;

export const WORK_SCHEDULE_LABELS = {
  FIXED: "按天坐班",
  FLEXIBLE: "灵活工作",
  REMOTE: "远程办公",
} as const;

export const EMPLOYEE_TYPE_LABELS = {
  FULL_TIME: "全职",
  INTERN: "实习",
  PART_TIME: "兼职",
  CONTRACTOR: "合同工",
} as const;

export const REVIEW_STATUS_LABELS = {
  PENDING: "待确认",
  CONFIRMED: "已确认",
  APPROVED: "已审批",
} as const;

export const ROLE_BADGE_VARIANTS = {
  SUPER_ADMIN: "chart-1",
  LEADER: "chart-2",
  MEMBER: "chart-3",
  SALES: "chart-4",
} as const;

export const PROJECT_PHASE_LABELS = {
  PLANNING: "立项",
  IN_PROGRESS: "进行中",
  ACCEPTANCE: "验收",
  CLOSED: "结项",
} as const;

export const PROJECT_STATUS_LABELS = {
  ACTIVE: "活跃",
  PAUSED: "暂停",
  ARCHIVED: "归档",
  COMPLETED: "已完成",
} as const;

export const PHASE_STATUS_LABELS = {
  NOT_STARTED: "未开始",
  IN_PROGRESS: "进行中",
  DONE: "已完成",
  CANCELLED: "已取消",
} as const;

export const REPORT_TYPE_LABELS = {
  WORK: "正常工作",
  LEAVE: "请假",
  REST: "休息/调休",
} as const;

/** 日报分类（对齐 Excel「分类」列） */
export const REPORT_CATEGORY_OPTIONS = [
  "业务",
  "管理",
  "研发",
  "销售",
  "宣传",
] as const;

/** 日报状态（对齐 Excel「状态」列） */
export const REPORT_WORK_STATUS_OPTIONS = [
  "坐班",
  "居家办公",
  "出差",
  "驻场",
  "实验室坐班",
  "请假",
] as const;

/** 日报项目阶段（对齐 Excel「项目阶段」列，行级） */
export const REPORT_ITEM_PHASE_OPTIONS = [
  "履约/售中",
  "售前",
  "售后",
  "管理",
  "销售",
  "售中",
  "探索研究阶段",
  "开发阶段",
  "测试阶段",
  "案例阶段",
  "benchmark阶段",
  "病假",
] as const;

export type ReportCategory = (typeof REPORT_CATEGORY_OPTIONS)[number];
export type ReportWorkStatus = (typeof REPORT_WORK_STATUS_OPTIONS)[number];
export type ReportItemPhase = (typeof REPORT_ITEM_PHASE_OPTIONS)[number];

/** DeepSeek API */
export const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY ?? "";
export const DEEPSEEK_MODEL = process.env.DEEPSEEK_MODEL ?? "deepseek-chat";
export const DEEPSEEK_BASE_URL = process.env.DEEPSEEK_BASE_URL ?? "https://api.deepseek.com/v1";
export const AI_DAILY_LIMIT_PER_USER = Number(process.env.AI_DAILY_LIMIT_PER_USER ?? 10);
export const AI_INSIGHT_TTL_HOURS = Number(process.env.AI_INSIGHT_TTL_HOURS ?? 24);

export const WORKLOAD_STATUS_LABELS = {
  idle: "疑似空闲",
  low: "偏低",
  normal: "正常",
  high: "饱和",
} as const;
