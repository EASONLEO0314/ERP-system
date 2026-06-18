"use client";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TeamWorkloadRow } from "@/lib/insights/team-workload";

type TeamWorkloadPanelProps = {
  rows: TeamWorkloadRow[];
};

function statusVariant(status: TeamWorkloadRow["status"]) {
  if (status === "high") return "destructive" as const;
  if (status === "idle" || status === "low") return "outline" as const;
  return "secondary" as const;
}

export function TeamWorkloadPanel({ rows }: TeamWorkloadPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">团队负荷（本周）</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        {rows.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">暂无成员数据</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>姓名</TableHead>
                <TableHead>部门</TableHead>
                <TableHead>本周工时</TableHead>
                <TableHead>填报天数</TableHead>
                <TableHead>日均工时</TableHead>
                <TableHead>状态</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.userId}>
                  <TableCell className="font-medium">{row.name}</TableCell>
                  <TableCell>{row.department ?? "-"}</TableCell>
                  <TableCell>{row.weekHours} 小时</TableCell>
                  <TableCell>
                    {row.filledDays}/{row.workdays}
                  </TableCell>
                  <TableCell>{row.avgHours} 小时</TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(row.status)}>{row.statusLabel}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
