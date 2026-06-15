"use client";

import { useState } from "react";
import Link from "next/link";
import { 
  AlertTriangle, 
  CheckCircle2, 
  ClipboardList, 
  Clock, 
  FolderKanban,
  Bell,
  Inbox
} from "lucide-react";
import type { LoginTodoItem } from "@/lib/actions/todos";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type MessageCenterProps = {
  todos: LoginTodoItem[];
};

type TabKey = "all" | "report" | "hours" | "project";

const TAB_CONFIG: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: "all", label: "全部", icon: Bell },
  { key: "report", label: "日报", icon: ClipboardList },
  { key: "hours", label: "工时", icon: Clock },
  { key: "project", label: "项目", icon: FolderKanban },
];

function getTabFilter(tab: TabKey): (todo: LoginTodoItem) => boolean {
  switch (tab) {
    case "report":
      return (t) => t.type === "unfilled_report";
    case "hours":
      return (t) => t.type === "pending_review" || t.type === "weekly_summary" || t.type === "monthly_summary";
    case "project":
      return (t) => t.type === "work_issue";
    default:
      return () => true;
  }
}

function getLevelBadge(level: LoginTodoItem["level"]) {
  switch (level) {
    case "danger":
      return { label: "紧急", className: "bg-red-100 text-red-700 border-red-200" };
    case "warning":
      return { label: "待处理", className: "bg-amber-100 text-amber-700 border-amber-200" };
    default:
      return { label: "通知", className: "bg-blue-100 text-blue-700 border-blue-200" };
  }
}

function getLevelIcon(level: LoginTodoItem["level"]) {
  switch (level) {
    case "danger":
      return <AlertTriangle className="h-5 w-5 text-red-500" />;
    case "warning":
      return <AlertTriangle className="h-5 w-5 text-amber-500" />;
    default:
      return <CheckCircle2 className="h-5 w-5 text-blue-500" />;
  }
}

export function MessageCenter({ todos }: MessageCenterProps) {
  const [activeTab, setActiveTab] = useState<TabKey>("all");
  
  const filtered = todos.filter(getTabFilter(activeTab));

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">消息中心</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          查看和处理您的待办事项与系统通知
        </p>
      </div>

      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as TabKey)}>
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 bg-muted/60 p-1">
          {TAB_CONFIG.map((tab) => {
            const count = todos.filter(getTabFilter(tab.key)).length;
            return (
              <TabsTrigger key={tab.key} value={tab.key} className="gap-1.5">
                <tab.icon className="h-4 w-4" />
                {tab.label}
                {count > 0 && (
                  <Badge variant="secondary" className="ml-1 h-5 min-w-[20px] px-1 text-xs">
                    {count}
                  </Badge>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      {filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Inbox className="h-12 w-12 text-muted-foreground/50" />
            <p className="mt-4 text-sm text-muted-foreground">暂无消息</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {filtered.map((todo) => {
            const badge = getLevelBadge(todo.level);
            const icon = getLevelIcon(todo.level);
            
            return (
              <Card 
                key={todo.id} 
                className={cn(
                  "transition-shadow hover:shadow-md",
                  todo.level === "danger" && "border-l-4 border-l-red-500",
                  todo.level === "warning" && "border-l-4 border-l-amber-500",
                )}
              >
                <CardContent className="flex items-start gap-4 p-4">
                  <div className="mt-0.5 shrink-0">
                    {icon}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-medium">{todo.title}</h3>
                      <Badge variant="outline" className={cn("text-xs", badge.className)}>
                        {badge.label}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {todo.description}
                    </p>
                  </div>
                  <Link href={todo.href} className="shrink-0">
                    <Button size="sm" variant="outline">
                      去处理
                    </Button>
                  </Link>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
