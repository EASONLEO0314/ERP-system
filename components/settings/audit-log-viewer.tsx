"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  LabeledSelectValue,
  SelectTrigger,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { buildSelectItems } from "@/lib/utils";
import type { getAuditLogs } from "@/lib/actions/audit";

type AuditLogViewerProps = {
  logs: Awaited<ReturnType<typeof getAuditLogs>>;
  resources: string[];
  initialFilter: { resource?: string; from?: string; to?: string };
};

export function AuditLogViewer({ logs, resources, initialFilter }: AuditLogViewerProps) {
  const router = useRouter();
  const [resource, setResource] = useState(initialFilter.resource ?? "");
  const [from, setFrom] = useState(initialFilter.from ?? "");
  const [to, setTo] = useState(initialFilter.to ?? "");
  const [isPending, startTransition] = useTransition();

  const resourceItems = buildSelectItems([
    ["", "全部资源"] as [string, string],
    ...resources.map((r) => [r, r] as [string, string]),
  ]);

  function applyFilter() {
    const params = new URLSearchParams();
    if (resource) params.set("resource", resource);
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    startTransition(() => {
      router.push(
        params.toString() ? `/settings/audit-log?${params}` : "/settings/audit-log",
      );
    });
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">筛选</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-2">
              <Label>资源</Label>
              <Select value={resource} items={resourceItems} onValueChange={(v) => setResource(v ?? "")}>
                <SelectTrigger className="w-40">
                  <LabeledSelectValue items={resourceItems} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">全部资源</SelectItem>
                  {resources.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>开始日期</Label>
              <Input
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="w-40"
              />
            </div>
            <div className="space-y-2">
              <Label>结束日期</Label>
              <Input
                type="date"
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="w-40"
              />
            </div>
            <Button type="button" onClick={applyFilter} disabled={isPending}>
              查询
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="overflow-x-auto pt-6">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>时间</TableHead>
                <TableHead>操作人</TableHead>
                <TableHead>资源</TableHead>
                <TableHead>动作</TableHead>
                <TableHead>记录 ID</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground">
                    暂无日志
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell>
                      {log.createdAt.toLocaleString("zh-CN")}
                    </TableCell>
                    <TableCell>{log.User.name}</TableCell>
                    <TableCell>{log.resource}</TableCell>
                    <TableCell>{log.action}</TableCell>
                    <TableCell className="font-mono text-xs">
                      {log.recordId ?? "-"}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
