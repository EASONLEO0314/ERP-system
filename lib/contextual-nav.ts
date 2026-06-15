export type ContextualNavItem = {
  id: string;
  title: string;
  href: string;
  match?: string;
};

export function getProjectSubNav(projectId: string, canManage: boolean): ContextualNavItem[] {
  const base = `/projects/${projectId}`;
  const items: ContextualNavItem[] = [
    { id: "overview", title: "项目概览", href: `${base}#overview` },
    { id: "weekly-plan", title: "本周计划", href: `${base}#weekly-plan` },
    { id: "phases", title: "阶段里程碑", href: `${base}#phases` },
    { id: "insights", title: "背景与风险", href: `${base}#insights` },
    { id: "notes", title: "成员说明", href: `${base}#notes` },
    { id: "ai-brief", title: "AI 简报", href: `${base}#ai-brief` },
  ];

  if (canManage) {
    items.push(
      { id: "members", title: "项目成员", href: `${base}#members` },
      { id: "reports", title: "日报流水", href: `${base}#reports` },
    );
  }

  return items;
}
