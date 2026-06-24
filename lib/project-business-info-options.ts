export const CUSTOMER_TYPE_OPTIONS = [
  "C个人用户 / 消费者型客户",
  "G央国企 / 政府 / 事业单位型客户",
  "B1大 B 企业客户",
  "B3科研组织 / 课题组 / 小型机构客户",
  "B2中小 B 企业客户",
] as const;

export const REQUIREMENT_CLARITY_OPTIONS = [
  "D3可方案化/可报价",
  "D0需求未成型/泛兴趣",
  "D2任务边界明确",
  "D1场景/痛点出现",
] as const;

export const BUDGET_STATUS_OPTIONS = [
  "M2小预算",
  "M1预算未知",
  "M3项目预算",
  "M4战略预算",
] as const;

export const SALES_STAGE_OPTIONS = [
  "S0目标客户",
  "S1已触达",
  "S4预算报价 / 谈判",
  "S5立项",
  "S6采购",
  "S2明确需求",
  "S8交付",
  "S3方案匹配",
  "S11售后 / 续约",
] as const;

export const HORIZONTAL_STATUS_OPTIONS = [
  "无异常状态",
  "Dx-L",
  "Dx-P",
] as const;
