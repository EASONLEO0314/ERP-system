"use client";

import { useMemo, useState, useTransition } from "react";
import { PermissionLevel, PermissionResource, PermissionScope } from "@prisma/client";
import { toast } from "sonner";
import {
  addTemplateMembers,
  createPermissionTemplate,
  deletePermissionTemplate,
  removeTemplateMember,
  updatePermissionRules,
  updatePermissionTemplate,
  type getPermissionTemplates,
} from "@/lib/actions/permission-templates";
import {
  PERMISSION_LEVEL_LABELS,
  PERMISSION_RESOURCE_LABELS,
  PERMISSION_SCOPE_LABELS,
} from "@/lib/permission-template-config";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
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

type PermissionData = Awaited<ReturnType<typeof getPermissionTemplates>>;
type Template = PermissionData["templates"][number];
type Rule = Template["rules"][number];

const LEVELS = [
  PermissionLevel.MANAGE,
  PermissionLevel.EDIT,
  PermissionLevel.READ,
  PermissionLevel.NONE,
];

const SCOPES = [
  PermissionScope.ALL,
  PermissionScope.TEAM,
  PermissionScope.RELATED,
  PermissionScope.OWN,
  PermissionScope.NONE,
];

const RESOURCE_ACTIONS: Partial<Record<PermissionResource, Array<{ key: string; label: string }>>> = {
  PROJECT: [
    { key: "create", label: "新建" },
    { key: "edit", label: "编辑" },
    { key: "delete", label: "删除" },
    { key: "member", label: "成员" },
    { key: "milestone", label: "里程碑" },
  ],
  CUSTOMER: [
    { key: "create", label: "新建" },
    { key: "edit", label: "编辑" },
    { key: "delete", label: "删除" },
  ],
  REPORT: [
    { key: "fill", label: "填报" },
    { key: "proxy", label: "代填" },
    { key: "export", label: "导出" },
  ],
  PERMISSION_TEMPLATE: [
    { key: "create", label: "新建模板" },
    { key: "edit", label: "编辑模板" },
    { key: "delete", label: "删除模板" },
    { key: "member", label: "成员管理" },
  ],
  EXPORT: [{ key: "reports", label: "日报导出" }],
  AI: [{ key: "use", label: "使用 AI" }],
};

function emptyRule(resource: PermissionResource): Rule {
  return {
    id: `new-${resource}`,
    resource,
    level: PermissionLevel.NONE,
    scope: PermissionScope.NONE,
    actions: [],
  };
}

function normalizeRules(template: Template, resources: PermissionResource[]) {
  return resources.map((resource) => (
    template.rules.find((rule) => rule.resource === resource) ?? emptyRule(resource)
  ));
}

export function PermissionTemplateManager({ data }: { data: PermissionData }) {
  const [selectedTemplateId, setSelectedTemplateId] = useState(data.templates[0]?.id ?? "");
  const [activeGroupKey, setActiveGroupKey] = useState<string>(
    data.resourceGroups[0]?.key ?? "data",
  );
  const [newTemplateName, setNewTemplateName] = useState("");
  const [memberUserId, setMemberUserId] = useState("");
  const [isPending, startTransition] = useTransition();

  const selectedTemplate = data.templates.find((template) => template.id === selectedTemplateId)
    ?? data.templates[0];
  const activeGroup = data.resourceGroups.find((group) => group.key === activeGroupKey)
    ?? data.resourceGroups[0];
  const allResources = data.resourceGroups.flatMap((group) => group.resources);
  const [rules, setRules] = useState<Rule[]>(
    selectedTemplate ? normalizeRules(selectedTemplate, allResources) : [],
  );
  const [selectedResource, setSelectedResource] = useState<PermissionResource>(
    activeGroup?.resources[0] ?? PermissionResource.PROJECT,
  );
  const [templateName, setTemplateName] = useState(selectedTemplate?.name ?? "");
  const [templateDescription, setTemplateDescription] = useState(selectedTemplate?.description ?? "");

  function switchTemplate(template: Template) {
    setSelectedTemplateId(template.id);
    setRules(normalizeRules(template, allResources));
    setSelectedResource(activeGroup?.resources[0] ?? PermissionResource.PROJECT);
    setTemplateName(template.name);
    setTemplateDescription(template.description ?? "");
  }

  const currentRule = rules.find((rule) => rule.resource === selectedResource)
    ?? emptyRule(selectedResource);
  const availableMembers = useMemo(() => {
    const selectedIds = new Set(selectedTemplate?.members.map((member) => member.userId) ?? []);
    return data.users.filter((user) => !selectedIds.has(user.id));
  }, [data.users, selectedTemplate]);
  const userItems = Object.fromEntries(
    availableMembers.map((user) => [
      user.id,
      `${user.name}${user.departmentName ? ` (${user.departmentName})` : ""}`,
    ]),
  );

  function updateRule(resource: PermissionResource, patch: Partial<Rule>) {
    setRules((prev) =>
      prev.map((rule) =>
        rule.resource === resource
          ? {
              ...rule,
              ...patch,
              scope:
                patch.level === PermissionLevel.NONE
                  ? PermissionScope.NONE
                  : patch.scope ?? rule.scope,
            }
          : rule,
      ),
    );
  }

  function toggleAction(action: string) {
    const actions = new Set(currentRule.actions);
    if (actions.has(action)) {
      actions.delete(action);
    } else {
      actions.add(action);
    }
    updateRule(selectedResource, { actions: Array.from(actions) });
  }

  function run(action: () => Promise<{ success: boolean; message: string }>, onSuccess?: () => void) {
    startTransition(async () => {
      const result = await action();
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) onSuccess?.();
    });
  }

  function handleCreateTemplate() {
    if (!newTemplateName.trim()) return;
    run(
      () => createPermissionTemplate({ name: newTemplateName.trim() }),
      () => setNewTemplateName(""),
    );
  }

  function handleSaveTemplate() {
    if (!selectedTemplate) return;
    run(() =>
      updatePermissionTemplate({
        id: selectedTemplate.id,
        name: templateName,
        description: templateDescription || undefined,
      }),
    );
  }

  function handleSaveRules() {
    if (!selectedTemplate) return;
    run(() =>
      updatePermissionRules({
        templateId: selectedTemplate.id,
        rules: rules.map((rule) => ({
          resource: rule.resource,
          level: rule.level,
          scope: rule.scope,
          actions: rule.actions,
        })),
      }),
    );
  }

  function handleDeleteTemplate() {
    if (!selectedTemplate || selectedTemplate.isSystem) return;
    if (!window.confirm(`确定删除权限模板「${selectedTemplate.name}」吗？`)) return;
    run(() => deletePermissionTemplate(selectedTemplate.id));
  }

  function handleAddMember() {
    if (!selectedTemplate || !memberUserId) return;
    run(
      () => addTemplateMembers({ templateId: selectedTemplate.id, userIds: [memberUserId] }),
      () => setMemberUserId(""),
    );
  }

  function handleRemoveMember(userId: string) {
    if (!selectedTemplate) return;
    run(() => removeTemplateMember({ templateId: selectedTemplate.id, userId }));
  }

  if (!selectedTemplate || !activeGroup) {
    return (
      <div className="p-4 sm:p-6">
        <Card>
          <CardContent className="pt-6 text-sm text-muted-foreground">
            暂无权限模板，请先初始化默认模板。
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="grid min-h-[calc(100vh-5rem)] grid-cols-1 border-t bg-background lg:grid-cols-[280px_1fr]">
      <aside className="border-r bg-muted/20 p-4">
        <div className="space-y-5">
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">系统模板</p>
            <div className="space-y-1">
              {data.templates.filter((template) => template.isSystem).map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => switchTemplate(template)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm",
                    selectedTemplate.id === template.id
                      ? "bg-primary/10 text-primary"
                      : "hover:bg-muted",
                  )}
                >
                  <span>{template.name}</span>
                  <Badge variant="outline">{template.members.length}</Badge>
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">自定义模板</p>
            <div className="space-y-1">
              {data.templates.filter((template) => !template.isSystem).map((template) => (
                <button
                  key={template.id}
                  type="button"
                  onClick={() => switchTemplate(template)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm",
                    selectedTemplate.id === template.id
                      ? "bg-primary/10 text-primary"
                      : "hover:bg-muted",
                  )}
                >
                  <span>{template.name}</span>
                  <Badge variant="outline">{template.members.length}</Badge>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2 border-t pt-4">
            <Label htmlFor="new-template">添加模板</Label>
            <Input
              id="new-template"
              value={newTemplateName}
              onChange={(event) => setNewTemplateName(event.target.value)}
              placeholder="模板名称"
            />
            <Button
              onClick={handleCreateTemplate}
              disabled={isPending || !newTemplateName.trim()}
              className="w-full"
            >
              添加
            </Button>
          </div>
        </div>
      </aside>

      <main className="space-y-4 p-4 sm:p-6">
        <div className="grid gap-4 xl:grid-cols-[1fr_360px]">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">模板信息</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-[240px_1fr_auto]">
              <div className="space-y-2">
                <Label>模板名称</Label>
                <Input value={templateName} onChange={(event) => setTemplateName(event.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>说明</Label>
                <Input
                  value={templateDescription}
                  onChange={(event) => setTemplateDescription(event.target.value)}
                  placeholder="描述这个模板适用的人群"
                />
              </div>
              <div className="flex items-end gap-2">
                <Button onClick={handleSaveTemplate} disabled={isPending || !templateName.trim()}>
                  保存模板
                </Button>
                {!selectedTemplate.isSystem ? (
                  <Button variant="destructive" onClick={handleDeleteTemplate} disabled={isPending}>
                    删除
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">模板成员</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Select
                  value={memberUserId}
                  items={userItems}
                  onValueChange={(value) => value && setMemberUserId(value)}
                >
                  <SelectTrigger className="flex-1">
                    <LabeledSelectValue items={userItems} placeholder="选择成员" />
                  </SelectTrigger>
                  <SelectContent>
                    {availableMembers.map((user) => (
                      <SelectItem key={user.id} value={user.id}>
                        {user.name}
                        {user.departmentName ? ` (${user.departmentName})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button onClick={handleAddMember} disabled={isPending || !memberUserId}>
                  加入
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {selectedTemplate.members.length === 0 ? (
                  <p className="text-sm text-muted-foreground">暂无成员</p>
                ) : (
                  selectedTemplate.members.map((member) => (
                    <button
                      key={member.userId}
                      type="button"
                      onClick={() => handleRemoveMember(member.userId)}
                      className="rounded-full border px-3 py-1 text-xs hover:bg-muted"
                      disabled={isPending}
                      title="点击移出模板"
                    >
                      {member.name}
                    </button>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex flex-wrap gap-6 border-b">
          {data.resourceGroups.map((group) => (
            <button
              key={group.key}
              type="button"
              onClick={() => {
                setActiveGroupKey(group.key);
                setSelectedResource(group.resources[0]);
              }}
              className={cn(
                "border-b-2 px-1 py-3 text-sm",
                activeGroup.key === group.key
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {group.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 xl:grid-cols-[320px_1fr]">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{activeGroup.label}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {activeGroup.resources.map((resource) => {
                const rule = rules.find((item) => item.resource === resource) ?? emptyRule(resource);
                return (
                  <button
                    key={resource}
                    type="button"
                    onClick={() => setSelectedResource(resource)}
                    className={cn(
                      "flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm",
                      selectedResource === resource ? "bg-primary/10 text-primary" : "hover:bg-muted",
                    )}
                  >
                    <span>{PERMISSION_RESOURCE_LABELS[resource]}</span>
                    <span className="text-xs text-muted-foreground">
                      {PERMISSION_LEVEL_LABELS[rule.level]}
                    </span>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {PERMISSION_RESOURCE_LABELS[selectedResource]}权限
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {LEVELS.map((level) => (
                  <label key={level} className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm">
                    <input
                      type="radio"
                      name="level"
                      checked={currentRule.level === level}
                      onChange={() => updateRule(selectedResource, { level })}
                    />
                    {PERMISSION_LEVEL_LABELS[level]}
                  </label>
                ))}
              </div>

              <div>
                <p className="mb-3 text-sm font-medium">记录范围</p>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {SCOPES.map((scope) => (
                    <label
                      key={scope}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm",
                        currentRule.level === PermissionLevel.NONE && scope !== PermissionScope.NONE && "opacity-50",
                      )}
                    >
                      <input
                        type="radio"
                        name="scope"
                        checked={currentRule.scope === scope}
                        disabled={currentRule.level === PermissionLevel.NONE && scope !== PermissionScope.NONE}
                        onChange={() => updateRule(selectedResource, { scope })}
                      />
                      {PERMISSION_SCOPE_LABELS[scope]}
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-3 text-sm font-medium">操作项</p>
                <div className="flex flex-wrap gap-3">
                  {(RESOURCE_ACTIONS[selectedResource] ?? [{ key: "view", label: "查看" }]).map((action) => (
                    <label key={action.key} className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm">
                      <input
                        type="checkbox"
                        checked={currentRule.actions.includes(action.key)}
                        onChange={() => toggleAction(action.key)}
                      />
                      {action.label}
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={handleSaveRules} disabled={isPending}>
                  保存权限
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </main>
    </div>
  );
}
