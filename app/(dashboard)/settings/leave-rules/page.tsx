import Link from "next/link";
import { CalendarClock, FileClock, WalletCards } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const entries = [
  {
    title: "年假规则配置",
    description: "维护工龄范围、年假天数、生效日期、启用状态和备注。",
    href: "/settings/annual-leave-rules",
    icon: CalendarClock,
  },
  {
    title: "病假规则配置",
    description: "维护病假模板和分段计薪比例，供统一计薪引擎使用。",
    href: "/settings/sick-leave-rules",
    icon: FileClock,
  },
  {
    title: "假期余额管理",
    description: "查看并手动调整员工年假、调休余额，记录来源流水。",
    href: "/hr/annual-leave-management",
    icon: WalletCards,
  },
];

export default function LeaveRulesPage() {
  return (
    <div className="space-y-6 p-4 sm:p-6">
      <div>
        <h1 className="text-2xl font-bold">假勤管理</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          集中维护假期规则、病假模板和员工假期余额。
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {entries.map((entry) => {
          const Icon = entry.icon;
          return (
            <Card key={entry.href}>
              <CardHeader className="space-y-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <CardTitle className="text-base">{entry.title}</CardTitle>
                  <CardDescription className="mt-2 leading-relaxed">
                    {entry.description}
                  </CardDescription>
                </div>
              </CardHeader>
              <CardContent>
                <Button variant="outline" className="w-full" render={<Link href={entry.href} />}>
                  进入
                </Button>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
