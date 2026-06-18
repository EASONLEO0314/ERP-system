"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type MemberDashboardPreviewProps = {
  weekTotalHours: number;
  dailyTrend: Array<{ date: string; hours: number }>;
  alerts: string[];
};

export function MemberDashboardPreview({
  weekTotalHours,
  dailyTrend,
  alerts,
}: MemberDashboardPreviewProps) {
  return (
    <div className="space-y-4 p-4 sm:p-6">
      {alerts.length > 0 ? (
        <Card className="border-l-4 border-l-amber-500">
          <CardHeader>
            <CardTitle className="text-base">提醒</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            {alerts.map((alert) => (
              <p key={alert} className="text-amber-700 dark:text-amber-400">
                {alert}
              </p>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">本周工时合计</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-semibold">{weekTotalHours} 小时</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">本周每日工时</CardTitle>
          </CardHeader>
          <CardContent className="h-56">
            {dailyTrend.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickFormatter={(v) => String(v).slice(5)} />
                  <YAxis />
                  <Tooltip formatter={(value) => [`${value} 小时`, "工时"]} />
                  <Bar dataKey="hours" fill="#2563eb" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">本周暂无工时记录</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
