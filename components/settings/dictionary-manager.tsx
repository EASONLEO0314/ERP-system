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
  LabeledSelectValue,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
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

function toggleValue(values: string[], value: string) {
  return values.includes(value)
    ? values.filter((item) => item !== value)
    : [...values, value];
}

export function DictionaryManager({ data }: { data: DictionaryData }) {
  const [isPending, startTransition] = useTransition();
  const [categoryName, setCategoryName] = useState("");
  const [templateKey, setTemplateKey] = useState<"BUSINESS" | "RND">("RND");

  const [roleId, setRoleId] = useState<string | undefined>();
  const [roleName, setRoleName] = useState("");
  const [roleCode, setRoleCode] = useState("");
  const [roleSort, setRoleSort] = useState("0");
  const [roleEnabled, setRoleEnabled] = useState(true);
  const [roleIsDefault, setRoleIsDefault] = useState(false);
  const [roleRemark, setRoleRemark] = useState("");
  const [roleCategoryIds, setRoleCategoryIds] = useState<string[]>([]);
  const [rolePermissionTemplateIds, setRolePermissionTemplateIds] = useState<string[]>([]);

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

  function resetRoleForm() {
    setRoleId(undefined);
    setRoleName("");
    setRoleCode("");
    setRoleSort("0");
    setRoleEnabled(true);
    setRoleIsDefault(false);
    setRoleRemark("");
    setRoleCategoryIds([]);
    setRolePermissionTemplateIds([]);
  }

  function editRole(role: DictionaryData["roles"][number]) {
    setRoleId(role.id);
    setRoleName(role.name);
    setRoleCode(role.code ?? "");
    setRoleSort(String(role.sort ?? 0));
    setRoleEnabled(role.enabled);
    setRoleIsDefault(role.ProjectRoleCategory.some((item) => item.isDefault));
    setRoleRemark(role.remark ?? "");
    setRoleCategoryIds(role.ProjectRoleCategory.map((item) => item.categoryId));
    setRolePermissionTemplateIds(
      role.ProjectRolePermissionTemplate.map((item) => item.permissionTemplateId),
    );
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
              onChange={(event) => setCategoryName(event.target.value)}
              className="max-w-xs"
            />
            <Select
              value={templateKey}
              items={TEMPLATE_KEY_ITEMS}
              onValueChange={(value) => setTemplateKey(value as "BUSINESS" | "RND")}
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
              {data.categories.map((category) => (
                <TableRow key={category.id}>
                  <TableCell>{category.name}</TableCell>
                  <TableCell>{category.templateKey}</TableCell>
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
          <div className="grid gap-3 md:grid-cols-4">
            <div className="space-y-1">
              <Label>角色名称</Label>
              <Input value={roleName} onChange={(event) => setRoleName(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>角色编码</Label>
              <Input value={roleCode} onChange={(event) => setRoleCode(event.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>排序</Label>
              <Input
                type="number"
                value={roleSort}
                onChange={(event) => setRoleSort(event.target.value)}
              />
            </div>
            <div className="flex items-end gap-4">
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={roleEnabled} onCheckedChange={setRoleEnabled} />
                启用
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={roleIsDefault} onCheckedChange={setRoleIsDefault} />
                默认角色
              </label>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-2">
              <Label>适用项目类型</Label>
              <div className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
                {data.categories.map((category) => (
                  <label key={category.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={roleCategoryIds.includes(category.id)}
                      onChange={() =>
                        setRoleCategoryIds((current) => toggleValue(current, category.id))
                      }
                    />
                    {category.name}
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <Label>关联权限模板</Label>
              <div className="grid gap-2 rounded-md border p-3 sm:grid-cols-2">
                {data.permissionTemplates.map((template) => (
                  <label key={template.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={rolePermissionTemplateIds.includes(template.id)}
                      onChange={() =>
                        setRolePermissionTemplateIds((current) =>
                          toggleValue(current, template.id),
                        )
                      }
                    />
                    {template.name}
                  </label>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <Label>备注</Label>
            <Textarea
              value={roleRemark}
              onChange={(event) => setRoleRemark(event.target.value)}
              rows={2}
            />
          </div>

          <div className="flex gap-2">
            <Button
              disabled={isPending || !roleName.trim() || roleCategoryIds.length === 0}
              onClick={() =>
                run(async () => {
                  const result = await upsertProjectRole({
                    id: roleId,
                    name: roleName.trim(),
                    code: roleCode.trim() || null,
                    enabled: roleEnabled,
                    isDefault: roleIsDefault,
                    sort: Number.parseInt(roleSort, 10) || 0,
                    remark: roleRemark.trim() || null,
                    categoryIds: roleCategoryIds,
                    permissionTemplateIds: rolePermissionTemplateIds,
                  });
                  if (result.success) resetRoleForm();
                  return result;
                })
              }
            >
              {roleId ? "保存角色" : "新增角色"}
            </Button>
            {roleId ? (
              <Button type="button" variant="outline" onClick={resetRoleForm}>
                取消编辑
              </Button>
            ) : null}
          </div>

          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>名称</TableHead>
                <TableHead>编码</TableHead>
                <TableHead>适用项目类型</TableHead>
                <TableHead>权限模板</TableHead>
                <TableHead>状态</TableHead>
                <TableHead className="text-right">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.roles.map((role) => {
                const categoryNames = role.ProjectRoleCategory.map((item) => {
                  const category = data.categories.find((entry) => entry.id === item.categoryId);
                  return `${category?.name ?? item.categoryId}${item.isDefault ? "（默认）" : ""}`;
                });
                const templateNames = role.ProjectRolePermissionTemplate.map((item) => {
                  const template = data.permissionTemplates.find(
                    (entry) => entry.id === item.permissionTemplateId,
                  );
                  return template?.name ?? item.permissionTemplateId;
                });

                return (
                  <TableRow key={role.id}>
                    <TableCell>{role.name}</TableCell>
                    <TableCell>{role.code ?? "-"}</TableCell>
                    <TableCell>{categoryNames.join("、") || "-"}</TableCell>
                    <TableCell>{templateNames.join("、") || "-"}</TableCell>
                    <TableCell>{role.enabled ? "启用" : "停用"}</TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" onClick={() => editRole(role)}>
                        编辑
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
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
            <Input
              placeholder="代码 P1"
              value={jobCode}
              onChange={(event) => setJobCode(event.target.value)}
              className="w-28"
            />
            <Input
              placeholder="名称"
              value={jobName}
              onChange={(event) => setJobName(event.target.value)}
              className="max-w-xs"
            />
            <Button
              disabled={isPending || !jobCode.trim() || !jobName.trim()}
              onClick={() =>
                run(() => upsertJobLevel({ code: jobCode.trim(), name: jobName.trim() }))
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
              {data.jobLevels.map((jobLevel) => (
                <TableRow key={jobLevel.id}>
                  <TableCell>{jobLevel.code}</TableCell>
                  <TableCell>{jobLevel.name}</TableCell>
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
              <Input
                value={wsName}
                onChange={(event) => setWsName(event.target.value)}
                className="max-w-xs"
              />
            </div>
            <div>
              <Label>计工时</Label>
              <Select
                value={wsCountHours ? "yes" : "no"}
                items={COUNT_HOURS_ITEMS}
                onValueChange={(value) => setWsCountHours(value === "yes")}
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
              {data.workStatuses.map((workStatus) => (
                <TableRow key={workStatus.id}>
                  <TableCell>{workStatus.name}</TableCell>
                  <TableCell>{workStatus.countHours ? "是" : "否"}</TableCell>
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
              {data.phaseTemplates.map((phase) => (
                <TableRow key={phase.id}>
                  <TableCell>{phase.templateKey}</TableCell>
                  <TableCell>{phase.phaseCode}</TableCell>
                  <TableCell>{phase.phaseName}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
