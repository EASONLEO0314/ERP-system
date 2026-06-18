"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import {
  upsertJobLevel,
  upsertProjectCategory,
  upsertProjectRole,
  upsertWorkStatus,
} from "@/lib/actions/dictionaries";
import { buildSelectItems } from "@/lib/utils";
import { Button } from "@/components/ui/button";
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

type DictionaryData = Awaited<
  ReturnType<typeof import("@/lib/actions/dictionaries").getDictionaryData>
>;

const TEMPLATE_KEY_ITEMS = buildSelectItems([
  ["BUSINESS", "业务模板"] as [string, string],
  ["RND", "研发模板"] as [string, string],
]);

const COUNT_HOURS_ITEMS = buildSelectItems([
  ["yes", "是"] as [string, string],
  ["no", "否"] as [string, string],
]);

export function DictionaryManager({ data }: { data: DictionaryData }) {
  const [isPending, startTransition] = useTransition();
  const [categoryName, setCategoryName] = useState("");
  const [templateKey, setTemplateKey] = useState<"BUSINESS" | "RND">("RND");
  const [roleName, setRoleName] = useState("");
  const [jobCode, setJobCode] = useState("");
  const [jobName, setJobName] = useState("");
  const [wsName, setWsName] = useState("");
  const [wsCountHours, setWsCountHours] = useState(true);

  function run(action: () => Promise<{ success: boolean; message: string }>) {
    startTransition(async () => {
      const result = await action();
      toast[result.success ? "success" : "error"](result.message);
    });
  }

  return (
    <div className="space-y-6 p-4 sm:p-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">项目分类</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input
              placeholder="分类名称"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              className="max-w-xs"
            />
            <Select
              value={templateKey}
              items={TEMPLATE_KEY_ITEMS}
              onValueChange={(v) => setTemplateKey(v as "BUSINESS" | "RND")}
            >
              <SelectTrigger className="w-40">
                <LabeledSelectValue items={TEMPLATE_KEY_ITEMS} placeholder="模板" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="BUSINESS">业务模板</SelectItem>
                <SelectItem value="RND">研发模板</SelectItem>
              </SelectContent>
            </Select>
            <Button
              disabled={isPending || !categoryName.trim()}
              onClick={() =>
                run(() => upsertProjectCategory({ name: categoryName.trim(), templateKey }))
              }
            >
              添加/更新
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名称</TableHead>
                <TableHead>模板</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.categories.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>{c.name}</TableCell>
                  <TableCell>{c.templateKey}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">项目角色</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              placeholder="角色名称"
              value={roleName}
              onChange={(e) => setRoleName(e.target.value)}
              className="max-w-xs"
            />
            <Button
              disabled={isPending || !roleName.trim()}
              onClick={() => run(() => upsertProjectRole({ name: roleName.trim() }))}
            >
              添加/更新
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名称</TableHead>
                <TableHead>排序</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.roles.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{r.name}</TableCell>
                  <TableCell>{r.sort}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">职级</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <Input placeholder="代码 P1" value={jobCode} onChange={(e) => setJobCode(e.target.value)} className="w-28" />
            <Input placeholder="名称" value={jobName} onChange={(e) => setJobName(e.target.value)} className="max-w-xs" />
            <Button
              disabled={isPending || !jobCode.trim() || !jobName.trim()}
              onClick={() =>
                run(() =>
                  upsertJobLevel({ code: jobCode.trim(), name: jobName.trim() }),
                )
              }
            >
              添加/更新
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>代码</TableHead>
                <TableHead>名称</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.jobLevels.map((j) => (
                <TableRow key={j.id}>
                  <TableCell>{j.code}</TableCell>
                  <TableCell>{j.name}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">工作状态</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <Label>名称</Label>
              <Input value={wsName} onChange={(e) => setWsName(e.target.value)} className="max-w-xs" />
            </div>
            <div>
              <Label>计工时</Label>
              <Select
                value={wsCountHours ? "yes" : "no"}
                items={COUNT_HOURS_ITEMS}
                onValueChange={(v) => setWsCountHours(v === "yes")}
              >
                <SelectTrigger className="w-28">
                  <LabeledSelectValue items={COUNT_HOURS_ITEMS} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="yes">是</SelectItem>
                  <SelectItem value="no">否</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              disabled={isPending || !wsName.trim()}
              onClick={() =>
                run(() =>
                  upsertWorkStatus({
                    name: wsName.trim(),
                    countHours: wsCountHours,
                  }),
                )
              }
            >
              添加/更新
            </Button>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名称</TableHead>
                <TableHead>计工时</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.workStatuses.map((w) => (
                <TableRow key={w.id}>
                  <TableCell>{w.name}</TableCell>
                  <TableCell>{w.countHours ? "是" : "否"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">阶段模板（只读）</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>模板</TableHead>
                <TableHead>代码</TableHead>
                <TableHead>名称</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.phaseTemplates.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>{p.templateKey}</TableCell>
                  <TableCell>{p.phaseCode}</TableCell>
                  <TableCell>{p.phaseName}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
