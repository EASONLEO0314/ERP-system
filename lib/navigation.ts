import {
  BarChart3,
  Bell,
  Building2,
  CalendarClock,
  Calculator,
  ClipboardCheck,
  ClipboardList,
  FileCheck,
  FolderKanban,
  LayoutDashboard,
  PenSquare,
  ScrollText,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";

export type NavigationItem = {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: boolean;
  relatedHrefs?: string[];
};

export type NavigationSection = {
  title: string;
  items: NavigationItem[];
};

export const navigationSections: NavigationSection[] = [
  {
    title: "工作台",
    items: [
      { title: "工作台", href: "/", icon: LayoutDashboard },
      { title: "消息中心", href: "/messages", icon: Bell },
    ],
  },
  {
    title: "日报中心",
    items: [
      { title: "填写日报", href: "/reports/new", icon: PenSquare },
      { title: "我的日报", href: "/reports/mine", icon: ClipboardList },
      {
        title: "周报确认",
        href: "/reports/mine/weekly-confirmation",
        icon: ClipboardCheck,
      },
      { title: "团队工时确认", href: "/team/reviews", icon: ClipboardCheck },
    ],
  },
  {
    title: "项目管理",
    items: [
      { title: "项目列表", href: "/projects", icon: FolderKanban, matchPrefix: true },
      { title: "团队管理", href: "/team", icon: Users },
      { title: "统计看板", href: "/analytics", icon: BarChart3 },
    ],
  },
  {
    title: "客户管理",
    items: [
      { title: "客户列表", href: "/customers", icon: Building2, matchPrefix: true },
      { title: "供应商列表", href: "/suppliers", icon: Building2, matchPrefix: true },
    ],
  },
  {
    title: "薪资管理",
    items: [
      { title: "薪资计算器", href: "/salary-calculator", icon: Calculator },
      { title: "薪资快照", href: "/salary-snapshots", icon: ScrollText },
      { title: "薪资规则", href: "/settings/salary-rules", icon: Settings },
      { title: "员工计薪规则", href: "/settings/employee-pay-rules", icon: Settings },
    ],
  },
  {
    title: "假勤管理",
    items: [
      {
        title: "假勤规则总览",
        href: "/settings/leave-rules",
        icon: CalendarClock,
        relatedHrefs: [
          "/settings/annual-leave-rules",
          "/settings/sick-leave-rules",
          "/hr/annual-leave-management",
        ],
      },
      { title: "年假规则", href: "/settings/annual-leave-rules", icon: CalendarClock },
      { title: "病假规则", href: "/settings/sick-leave-rules", icon: CalendarClock },
      { title: "假期余额", href: "/hr/annual-leave-management", icon: CalendarClock },
    ],
  },
  {
    title: "审批中心",
    items: [{ title: "飞书审批数据", href: "/approvals", icon: FileCheck }],
  },
  {
    title: "系统设置",
    items: [
      { title: "个人设置", href: "/settings", icon: Settings },
      { title: "用户管理", href: "/users", icon: Users },
      { title: "权限配置", href: "/settings/permissions", icon: ShieldCheck },
      { title: "字典配置", href: "/settings/dictionaries", icon: Settings },
      { title: "部门管理", href: "/departments", icon: Building2 },
      { title: "分类业务规则", href: "/categories", icon: LayoutDashboard },
      { title: "操作日志", href: "/settings/audit-log", icon: ScrollText },
    ],
  },
];

export function isNavigationItemActive(item: NavigationItem, pathname: string) {
  if (item.matchPrefix) {
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  }

  return pathname === item.href || Boolean(item.relatedHrefs?.includes(pathname));
}

export function getVisibleNavigationSections(allowedHrefs: string[]) {
  const allowed = new Set(allowedHrefs);
  return navigationSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => allowed.has(item.href)),
    }))
    .filter((section) => section.items.length > 0);
}

export function getMobileNavigationItems(allowedHrefs: string[]) {
  return getVisibleNavigationSections(allowedHrefs).map((section) => {
    const primaryItem = section.items[0];
    const sectionHrefs = section.items
      .map((item) => item.href)
      .filter((href) => href !== primaryItem.href);
    return {
      ...primaryItem,
      title: section.title,
      relatedHrefs: [
        ...(primaryItem.relatedHrefs ?? []),
        ...sectionHrefs,
      ],
    };
  });
}
