import {
  PermissionLevel,
  PermissionResource,
  PermissionScope,
  SystemRole,
} from "@prisma/client";

export const PERMISSION_LEVEL_ORDER: Record<PermissionLevel, number> = {
  [PermissionLevel.NONE]: 0,
  [PermissionLevel.READ]: 1,
  [PermissionLevel.EDIT]: 2,
  [PermissionLevel.MANAGE]: 3,
};

export const PERMISSION_SCOPE_ORDER: Record<PermissionScope, number> = {
  [PermissionScope.NONE]: 0,
  [PermissionScope.OWN]: 1,
  [PermissionScope.RELATED]: 2,
  [PermissionScope.TEAM]: 3,
  [PermissionScope.ALL]: 4,
};

export const PERMISSION_LEVEL_LABELS: Record<PermissionLevel, string> = {
  [PermissionLevel.NONE]: "无权限",
  [PermissionLevel.READ]: "仅可阅读",
  [PermissionLevel.EDIT]: "可编辑",
  [PermissionLevel.MANAGE]: "可管理",
};

export const PERMISSION_SCOPE_LABELS: Record<PermissionScope, string> = {
  [PermissionScope.NONE]: "无数据",
  [PermissionScope.OWN]: "本人相关",
  [PermissionScope.RELATED]: "参与/负责项目相关",
  [PermissionScope.TEAM]: "部门树范围",
  [PermissionScope.ALL]: "全部记录",
};

export const PERMISSION_RESOURCE_LABELS: Record<PermissionResource, string> = {
  [PermissionResource.PROJECT]: "项目",
  [PermissionResource.CUSTOMER]: "客户",
  [PermissionResource.REPORT]: "日报",
  [PermissionResource.ANALYTICS]: "汇总看板",
  [PermissionResource.TEAM]: "团队",
  [PermissionResource.USER]: "用户",
  [PermissionResource.DICTIONARY]: "字典",
  [PermissionResource.AUDIT_LOG]: "操作日志",
  [PermissionResource.EXPORT]: "Excel 导出",
  [PermissionResource.AI]: "AI 功能",
  [PermissionResource.PERMISSION_TEMPLATE]: "权限模板",
 [PermissionResource.PROJECT_HEALTH]: "项目健康",
  [PermissionResource.APPROVAL]: "审批中心",
};

export const PERMISSION_RESOURCE_GROUPS = [
  {
    key: "data",
    label: "数据权限",
    resources: [
      PermissionResource.PROJECT,
      PermissionResource.CUSTOMER,
      PermissionResource.REPORT,
      PermissionResource.TEAM,
      PermissionResource.USER,
      PermissionResource.DICTIONARY,
      PermissionResource.AUDIT_LOG,
      PermissionResource.APPROVAL,
    ],
  },
  {
    key: "dashboard",
    label: "看板权限",
    resources: [
      PermissionResource.ANALYTICS,
      PermissionResource.PROJECT_HEALTH,
      PermissionResource.EXPORT,
    ],
  },
  {
    key: "other",
    label: "其他功能权限",
    resources: [
      PermissionResource.AI,
      PermissionResource.PERMISSION_TEMPLATE,
    ],
  },
] as const;

export type PermissionRuleSeed = {
  resource: PermissionResource;
  level: PermissionLevel;
  scope: PermissionScope;
  actions?: string[];
};

export type DefaultPermissionTemplateSeed = {
  key: string;
  name: string;
  description: string;
  systemRole: SystemRole;
  sort: number;
  rules: PermissionRuleSeed[];
};

export const DEFAULT_PERMISSION_TEMPLATES: DefaultPermissionTemplateSeed[] = [
  {
    key: "system-super-admin",
    name: "超级管理员",
    description: "系统默认模板：拥有全部模块和全部数据权限。",
    systemRole: SystemRole.SUPER_ADMIN,
    sort: 0,
    rules: [
      { resource: PermissionResource.PROJECT, level: PermissionLevel.MANAGE, scope: PermissionScope.ALL, actions: ["create", "edit", "delete", "member", "milestone"] },
      { resource: PermissionResource.CUSTOMER, level: PermissionLevel.MANAGE, scope: PermissionScope.ALL, actions: ["create", "edit", "delete"] },
      { resource: PermissionResource.REPORT, level: PermissionLevel.MANAGE, scope: PermissionScope.ALL, actions: ["fill", "proxy", "export"] },
      { resource: PermissionResource.ANALYTICS, level: PermissionLevel.MANAGE, scope: PermissionScope.ALL, actions: ["view"] },
      { resource: PermissionResource.TEAM, level: PermissionLevel.MANAGE, scope: PermissionScope.ALL, actions: ["view", "edit"] },
      { resource: PermissionResource.USER, level: PermissionLevel.MANAGE, scope: PermissionScope.ALL, actions: ["create", "edit", "delete"] },
      { resource: PermissionResource.DICTIONARY, level: PermissionLevel.MANAGE, scope: PermissionScope.ALL, actions: ["edit"] },
      { resource: PermissionResource.AUDIT_LOG, level: PermissionLevel.READ, scope: PermissionScope.ALL, actions: ["view"] },
      { resource: PermissionResource.EXPORT, level: PermissionLevel.MANAGE, scope: PermissionScope.ALL, actions: ["reports"] },
      { resource: PermissionResource.AI, level: PermissionLevel.MANAGE, scope: PermissionScope.ALL, actions: ["use"] },
      { resource: PermissionResource.PERMISSION_TEMPLATE, level: PermissionLevel.MANAGE, scope: PermissionScope.ALL, actions: ["create", "edit", "delete", "member"] },
      { resource: PermissionResource.PROJECT_HEALTH, level: PermissionLevel.MANAGE, scope: PermissionScope.ALL, actions: ["view"] },
      { resource: PermissionResource.APPROVAL, level: PermissionLevel.READ, scope: PermissionScope.ALL, actions: ["view"] },
    ],
  },
  {
    key: "system-leader",
    name: "项目负责人",
    description: "系统默认模板：管理自己负责项目和团队范围数据。",
    systemRole: SystemRole.LEADER,
    sort: 1,
    rules: [
      { resource: PermissionResource.PROJECT, level: PermissionLevel.EDIT, scope: PermissionScope.RELATED, actions: ["edit", "member", "milestone"] },
      { resource: PermissionResource.CUSTOMER, level: PermissionLevel.READ, scope: PermissionScope.RELATED, actions: ["view"] },
      { resource: PermissionResource.REPORT, level: PermissionLevel.EDIT, scope: PermissionScope.RELATED, actions: ["fill", "proxy"] },
      { resource: PermissionResource.ANALYTICS, level: PermissionLevel.READ, scope: PermissionScope.TEAM, actions: ["view"] },
      { resource: PermissionResource.TEAM, level: PermissionLevel.READ, scope: PermissionScope.TEAM, actions: ["view"] },
      { resource: PermissionResource.USER, level: PermissionLevel.EDIT, scope: PermissionScope.TEAM, actions: ["edit"] },
      { resource: PermissionResource.EXPORT, level: PermissionLevel.READ, scope: PermissionScope.TEAM, actions: ["reports"] },
      { resource: PermissionResource.AI, level: PermissionLevel.READ, scope: PermissionScope.RELATED, actions: ["use"] },
      { resource: PermissionResource.PROJECT_HEALTH, level: PermissionLevel.READ, scope: PermissionScope.RELATED, actions: ["view"] },
      { resource: PermissionResource.APPROVAL, level: PermissionLevel.READ, scope: PermissionScope.TEAM, actions: ["view"] },
    ],
  },
  {
    key: "system-member",
    name: "执行人",
    description: "系统默认模板：填报日报并查看本人相关项目。",
    systemRole: SystemRole.MEMBER,
    sort: 2,
    rules: [
      { resource: PermissionResource.PROJECT, level: PermissionLevel.READ, scope: PermissionScope.RELATED, actions: ["view"] },
      { resource: PermissionResource.REPORT, level: PermissionLevel.EDIT, scope: PermissionScope.OWN, actions: ["fill"] },
      { resource: PermissionResource.AI, level: PermissionLevel.READ, scope: PermissionScope.OWN, actions: ["use"] },
    ],
  },
  {
    key: "system-sales",
    name: "销售",
    description: "系统默认模板：维护自己负责客户和相关业务项目。",
    systemRole: SystemRole.SALES,
    sort: 3,
    rules: [
      { resource: PermissionResource.PROJECT, level: PermissionLevel.READ, scope: PermissionScope.RELATED, actions: ["view"] },
      { resource: PermissionResource.CUSTOMER, level: PermissionLevel.EDIT, scope: PermissionScope.OWN, actions: ["create", "edit"] },
      { resource: PermissionResource.REPORT, level: PermissionLevel.EDIT, scope: PermissionScope.OWN, actions: ["fill"] },
      { resource: PermissionResource.AI, level: PermissionLevel.READ, scope: PermissionScope.OWN, actions: ["use"] },
    ],
  },
];

export function encodePermissionActions(actions?: string[]) {
  return actions && actions.length > 0 ? JSON.stringify(actions) : null;
}

export function decodePermissionActions(actions?: string | null): string[] {
  if (!actions) return [];
  try {
    const parsed = JSON.parse(actions);
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return actions
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
  }
}
