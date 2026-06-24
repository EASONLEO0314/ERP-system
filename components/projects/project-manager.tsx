"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { PhaseStatus, ProjectStatus, SystemRole } from "@prisma/client";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import { PROJECT_STATUS_LABELS, PHASE_STATUS_LABELS } from "@/lib/config";
import { buildSelectItems, mergeSelectItems, setSelectValue } from "@/lib/utils";
import { getProjectColorStyle } from "@/lib/project-colors";
import { formatDate } from "@/lib/dates";
import {
  BUDGET_STATUS_OPTIONS,
  CUSTOMER_TYPE_OPTIONS,
  HORIZONTAL_STATUS_OPTIONS,
  REQUIREMENT_CLARITY_OPTIONS,
  SALES_STAGE_OPTIONS,
} from "@/lib/project-business-info-options";
import { ProjectEditDialog } from "@/components/projects/project-edit-dialog";
import { BusinessStagePanel } from "@/components/projects/business-stage-panel";
import {
  addProjectMember,
  archiveProject,
  removeProjectMember,
  updateProjectMemberRole,
} from "@/lib/actions/projects";
import type { ProjectListFilter, ProjectDetailData } from "@/lib/actions/projects";
import type { ProjectHealthResult } from "@/lib/insights/project-health";

type LeaderOption = { id: string; name: string; username: string };
type CategoryOption = { id: string; name: string; templateKey: string };
type CustomerOption = { id: string; name: string };
type ProjectRoleOption = { id: string; name: string; code?: string | null; categoryDefault?: boolean };

type ProjectRow = {
  id: string;
  name: string;
  code: string | null;
  status: ProjectStatus;
  category: { id: string; name: string };
  leader: { id: string; name: string };
  description: string | null;
  externalProjectName: string | null;
  customerNameSnapshot: string | null;
  customerType: string | null;
  requirementClarity: string | null;
  budgetStatus: string | null;
  salesStage: string | null;
  horizontalStatus: string | null;
  customer: { id: string; name: string } | null;
  currentStage: {
    phaseCode: string;
    phaseName: string;
    status: PhaseStatus;
  } | null;
  _count: { members: number; phases: number; reportItems: number };
};

type ProjectListProps = {
  projects: ProjectRow[];
  total?: number;
  page?: number;
  pageSize?: number;
  systemRole?: SystemRole;
  leaders: LeaderOption[];
  categories: CategoryOption[];
  customers?: CustomerOption[];
  initialFilters: ProjectListFilter;
};

// ─── 项目列表 ────────────────────────────────────────────

export function ProjectList({
  projects,
  total = 0,
  page = 1,
  pageSize = 20,
  leaders,
  categories,
  initialFilters,
}: ProjectListProps) {
  const router = useRouter();
  const [filters, setFilters] = useState<ProjectListFilter>(initialFilters);

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const categoryItems = mergeSelectItems(
    { all: "全部分类" },
    buildSelectItems(categories.map((c) => [c.id, c.name] as [string, string]))
  );

  const statusItems = mergeSelectItems(
    { all: "全部状态" },
    buildSelectItems(Object.entries(PROJECT_STATUS_LABELS))
  );

  const leaderItems = mergeSelectItems(
    { all: "全部负责人" },
    buildSelectItems(leaders.map((l) => [l.id, l.name] as [string, string]))
  );
  const customerTypeItems = mergeSelectItems(
    { all: "全部客户类型" },
    buildSelectItems(CUSTOMER_TYPE_OPTIONS.map((value) => [value, value] as [string, string])),
  );
  const requirementClarityItems = mergeSelectItems(
    { all: "全部需求清晰度" },
    buildSelectItems(REQUIREMENT_CLARITY_OPTIONS.map((value) => [value, value] as [string, string])),
  );
  const budgetStatusItems = mergeSelectItems(
    { all: "全部预算状态" },
    buildSelectItems(BUDGET_STATUS_OPTIONS.map((value) => [value, value] as [string, string])),
  );
  const salesStageItems = mergeSelectItems(
    { all: "全部销售阶段" },
    buildSelectItems(SALES_STAGE_OPTIONS.map((value) => [value, value] as [string, string])),
  );
  const horizontalStatusItems = mergeSelectItems(
    { all: "全部横向状态" },
    buildSelectItems(HORIZONTAL_STATUS_OPTIONS.map((value) => [value, value] as [string, string])),
  );

  function updateFilter(key: keyof ProjectListFilter, value: string | undefined) {
    const next = { ...filters, [key]: value || undefined, page: 1 };
    setFilters(next);
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v !== undefined && v !== null && v !== "") {
        params.set(k, String(v));
      }
    }
    router.push("/projects?" + params.toString());
  }

  function goPage(p: number) {
    const next = { ...filters, page: p };
    setFilters(next);
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) {
      if (v !== undefined && v !== null && v !== "") {
        params.set(k, String(v));
      }
    }
    router.push("/projects?" + params.toString());
  }

  return (
    <div className="p-6 space-y-4">
      {/* 筛选栏 */}
      <div className="flex flex-wrap gap-3 items-end">
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">分类</Label>
          <Select
            value={filters.categoryId ?? "all"}
            onValueChange={setSelectValue((v) => updateFilter("categoryId", v === "all" ? undefined : v))}
          >
            <SelectTrigger className="w-[140px]">
              <LabeledSelectValue items={categoryItems} placeholder="全部分类" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部分类</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">状态</Label>
          <Select
            value={filters.status ?? "all"}
            onValueChange={setSelectValue((v) => updateFilter("status", v === "all" ? undefined : v))}
          >
            <SelectTrigger className="w-[120px]">
              <LabeledSelectValue items={statusItems} placeholder="全部状态" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部状态</SelectItem>
              {Object.entries(PROJECT_STATUS_LABELS).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {leaders.length > 0 && (
          <div className="space-y-1">
            <Label className="text-xs text-muted-foreground">负责人</Label>
            <Select
              value={filters.leaderId ?? "all"}
              onValueChange={setSelectValue((v) => updateFilter("leaderId", v === "all" ? undefined : v))}
            >
              <SelectTrigger className="w-[140px]">
                <LabeledSelectValue items={leaderItems} placeholder="全部负责人" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">全部负责人</SelectItem>
                {leaders.map((l) => (
                  <SelectItem key={l.id} value={l.id}>{l.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">客户类型</Label>
          <Select
            value={filters.customerType ?? "all"}
            onValueChange={setSelectValue((v) => updateFilter("customerType", v === "all" ? undefined : v))}
          >
            <SelectTrigger className="w-[220px]">
              <LabeledSelectValue items={customerTypeItems} placeholder="全部客户类型" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部客户类型</SelectItem>
              {CUSTOMER_TYPE_OPTIONS.map((value) => (
                <SelectItem key={value} value={value}>{value}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">需求清晰度</Label>
          <Select
            value={filters.requirementClarity ?? "all"}
            onValueChange={setSelectValue((v) => updateFilter("requirementClarity", v === "all" ? undefined : v))}
          >
            <SelectTrigger className="w-[190px]">
              <LabeledSelectValue items={requirementClarityItems} placeholder="全部需求清晰度" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部需求清晰度</SelectItem>
              {REQUIREMENT_CLARITY_OPTIONS.map((value) => (
                <SelectItem key={value} value={value}>{value}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">客户预算状态</Label>
          <Select
            value={filters.budgetStatus ?? "all"}
            onValueChange={setSelectValue((v) => updateFilter("budgetStatus", v === "all" ? undefined : v))}
          >
            <SelectTrigger className="w-[160px]">
              <LabeledSelectValue items={budgetStatusItems} placeholder="全部预算状态" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部预算状态</SelectItem>
              {BUDGET_STATUS_OPTIONS.map((value) => (
                <SelectItem key={value} value={value}>{value}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">销售阶段</Label>
          <Select
            value={filters.salesStage ?? "all"}
            onValueChange={setSelectValue((v) => updateFilter("salesStage", v === "all" ? undefined : v))}
          >
            <SelectTrigger className="w-[180px]">
              <LabeledSelectValue items={salesStageItems} placeholder="全部销售阶段" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部销售阶段</SelectItem>
              {SALES_STAGE_OPTIONS.map((value) => (
                <SelectItem key={value} value={value}>{value}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">横向状态</Label>
          <Select
            value={filters.horizontalStatus ?? "all"}
            onValueChange={setSelectValue((v) => updateFilter("horizontalStatus", v === "all" ? undefined : v))}
          >
            <SelectTrigger className="w-[150px]">
              <LabeledSelectValue items={horizontalStatusItems} placeholder="全部横向状态" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">全部横向状态</SelectItem>
              {HORIZONTAL_STATUS_OPTIONS.map((value) => (
                <SelectItem key={value} value={value}>{value}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* 表格 */}
      <Card>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>项目名称</TableHead>
              <TableHead>业务项目名称</TableHead>
              <TableHead>客户</TableHead>
              <TableHead className="w-[120px]">负责人</TableHead>
              <TableHead>客户类型</TableHead>
              <TableHead>销售阶段</TableHead>
              <TableHead>当前阶段</TableHead>
              <TableHead>横向状态</TableHead>
              <TableHead className="w-[80px]">状态</TableHead>
              <TableHead className="w-[96px] text-right">操作</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {projects.length === 0 && (
              <TableRow>
                <TableCell colSpan={10} className="text-center py-12 text-muted-foreground">
                  暂无项目数据
                </TableCell>
              </TableRow>
            )}
            {projects.map((p) => (
              <TableRow key={p.id} className="hover:bg-muted/50">
                <TableCell>
                  <Link
                    href={"/projects/" + p.id}
                    className="font-medium hover:underline"
                  >
                    {p.name}
                  </Link>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {p.category.name} · 成员 {p._count.members}
                  </div>
                </TableCell>
                <TableCell className="max-w-[14rem] whitespace-normal break-words text-sm">
                  {p.externalProjectName ?? "-"}
                </TableCell>
                <TableCell className="max-w-[12rem] whitespace-normal break-words text-sm">
                  {p.customer?.name ?? p.customerNameSnapshot ?? "-"}
                </TableCell>
                <TableCell className="text-sm">{p.leader.name}</TableCell>
                <TableCell className="max-w-[13rem] whitespace-normal break-words text-sm">
                  {p.customerType ?? "-"}
                </TableCell>
                <TableCell className="text-sm">{p.salesStage ?? "-"}</TableCell>
                <TableCell className="text-sm">
                  {p.currentStage ? (
                    <div className="space-y-1">
                      <Badge variant="secondary" className="text-xs">
                        {p.currentStage.phaseCode}
                      </Badge>
                      <div className="max-w-[8rem] truncate text-xs text-muted-foreground">
                        {p.currentStage.phaseName}
                      </div>
                    </div>
                  ) : (
                    "-"
                  )}
                </TableCell>
                <TableCell className="text-sm">{p.horizontalStatus ?? "-"}</TableCell>
                <TableCell>
                  <Badge variant="outline" className="text-xs">
                    {PROJECT_STATUS_LABELS[p.status]}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  <Link
                    href={"/projects/" + p.id}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    查看
                  </Link>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">
            共 {total} 个项目，第 {page}/{totalPages} 页
          </span>
          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => goPage(page - 1)}
            >
              上一页
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => goPage(page + 1)}
            >
              下一页
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── 项目详情 ────────────────────────────────────────────

type ProjectDetailViewProps = {
  project: ProjectDetailData;
  currentUserId: string;
  reports: Array<{
    id: string;
    date: Date;
    submittedAt: Date;
    hours: number;
    content: string;
    workStatus: string;
    user: { id: string; name: string; department: string | null };
  }>;
  availableMembers: Array<{ id: string; name: string }>;
  systemRole: SystemRole;
  leaders: LeaderOption[];
  projectRoles: ProjectRoleOption[];
  health: ProjectHealthResult | null;
  customers: CustomerOption[];
  planMembers: Array<{ userId: string; name: string }>;
  fillableProjectsForPlan: Array<{ id: string; name: string }>;
  categories: CategoryOption[];
};

export function ProjectDetailView({
  project,
  currentUserId,
  availableMembers,
  systemRole,
  projectRoles,
  categories,
}: ProjectDetailViewProps) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [memberUserId, setMemberUserId] = useState("");
  const [memberRoleId, setMemberRoleId] = useState("");
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [confirmationName, setConfirmationName] = useState("");
  const [isPending, startTransition] = useTransition();
  const businessStages =
    project.category.templateKey === "BUSINESS"
      ? project.phases.filter((phase) => /^S([1-9]|1[0-2])$/.test(phase.phaseCode))
      : [];

  const isArchived = project.status === ProjectStatus.ARCHIVED;
  const canEdit =
    !isArchived && (systemRole === SystemRole.SUPER_ADMIN || systemRole === SystemRole.LEADER);
  const canSubmitStage =
    !isArchived && (canEdit || project.members.some((member) => member.userId === currentUserId));
  const canArchive = systemRole === SystemRole.SUPER_ADMIN && !isArchived;
  const memberItems = buildSelectItems(
    availableMembers.map((member) => [member.id, member.name] as [string, string]),
  );
  const roleItems = buildSelectItems(
    projectRoles.map((role) => [
      role.id,
      `${role.name}${role.categoryDefault ? "（默认）" : ""}`,
    ] as [string, string]),
  );

  function runMemberAction(action: () => Promise<{ success: boolean; message: string }>) {
    startTransition(async () => {
      const result = await action();
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        setMemberUserId("");
        setMemberRoleId("");
        router.refresh();
      }
    });
  }

  function handleArchiveProject() {
    startTransition(async () => {
      const result = await archiveProject({
        projectId: project.id,
        confirmationName,
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        setArchiveOpen(false);
        setConfirmationName("");
        router.push("/projects");
      }
    });
  }

  return (
    <div className="p-6 space-y-6">
      {/* 项目基本信息 */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <div>
            <CardTitle className="text-xl">{project.name}</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">
              {project.category.name} · {project.leader.name}
              {project.leader.department ? " (" + project.leader.department + ")" : ""}
            </p>
          </div>
          {canEdit && (
            <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
              编辑
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {isArchived ? (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              项目已归档/已删除，不会出现在正常业务列表、日报填写和团队项目分配中；历史日报和统计数据会保留。
            </div>
          ) : null}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-muted-foreground">状态</span>
              <div className="mt-1">
                <Badge variant="outline">{PROJECT_STATUS_LABELS[project.status]}</Badge>
              </div>
            </div>
            <div>
              <span className="text-muted-foreground">分类</span>
              <div className="mt-1">
                <Badge
                  variant="secondary"
                  style={getProjectColorStyle(project.category.name)}
                >
                  {project.category.name}
                </Badge>
              </div>
            </div>
            {project.startDate && (
              <div>
                <span className="text-muted-foreground">开始日期</span>
                <div className="mt-1">{formatDate(project.startDate)}</div>
              </div>
            )}
            {project.endDate && (
              <div>
                <span className="text-muted-foreground">结束日期</span>
                <div className="mt-1">{formatDate(project.endDate)}</div>
              </div>
            )}
          </div>
          {project.description && (
            <div className="text-sm">
              <span className="text-muted-foreground">描述</span>
              <p className="mt-1">{project.description}</p>
            </div>
          )}
          <div className="grid gap-4 border-t pt-4 text-sm md:grid-cols-2">
            <div>
              <span className="text-muted-foreground">业务项目名称</span>
              <div className="mt-1">{project.externalProjectName ?? "-"}</div>
            </div>
            <div>
              <span className="text-muted-foreground">客户</span>
              <div className="mt-1">{project.customer?.name ?? project.customerNameSnapshot ?? "-"}</div>
            </div>
            <div>
              <span className="text-muted-foreground">客户类型</span>
              <div className="mt-1">{project.customerType ?? "-"}</div>
            </div>
            <div>
              <span className="text-muted-foreground">需求清晰度</span>
              <div className="mt-1">{project.requirementClarity ?? "-"}</div>
            </div>
            <div>
              <span className="text-muted-foreground">客户预算状态</span>
              <div className="mt-1">{project.budgetStatus ?? "-"}</div>
            </div>
            <div>
              <span className="text-muted-foreground">销售阶段</span>
              <div className="mt-1">{project.salesStage ?? "-"}</div>
            </div>
            <div>
              <span className="text-muted-foreground">横向状态</span>
              <div className="mt-1">{project.horizontalStatus ?? "-"}</div>
            </div>
          </div>
        </CardContent>
      </Card>

      {businessStages.length > 0 ? (
        <BusinessStagePanel
          stages={businessStages}
          canEdit={canEdit}
          canSubmit={canSubmitStage}
          onSaved={() => router.refresh()}
        />
      ) : null}

      {/* 项目阶段 */}
      {businessStages.length === 0 && project.phases.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">项目阶段</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {project.phases.map((phase) => (
                <Badge
                  key={phase.id}
                  variant="secondary"
                  className="text-sm px-3 py-1"
                >
                  {phase.phaseName}
                  <span className="ml-2 text-xs opacity-60">
                    {PHASE_STATUS_LABELS[phase.status]}
                  </span>
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {businessStages.length === 0 && project.phases.length === 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">项目阶段</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">暂无阶段信息</p>
          </CardContent>
        </Card>
      )}

      {/* 成员列表 */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            项目成员 ({project.members.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {canEdit ? (
            <div className="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
              <Select
                value={memberUserId}
                items={memberItems}
                onValueChange={setSelectValue(setMemberUserId)}
              >
                <SelectTrigger className="w-full">
                  <LabeledSelectValue items={memberItems} placeholder="选择成员" />
                </SelectTrigger>
                <SelectContent>
                  {availableMembers
                    .filter((member) => !project.members.some((item) => item.userId === member.id))
                    .map((member) => (
                      <SelectItem key={member.id} value={member.id}>
                        {member.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
              <Select
                value={memberRoleId}
                items={roleItems}
                onValueChange={setSelectValue(setMemberRoleId)}
              >
                <SelectTrigger className="w-full">
                  <LabeledSelectValue items={roleItems} placeholder="选择项目角色" />
                </SelectTrigger>
                <SelectContent>
                  {projectRoles.map((role) => (
                    <SelectItem key={role.id} value={role.id}>
                      {role.name}
                      {role.categoryDefault ? "（默认）" : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                disabled={isPending || !memberUserId || !memberRoleId || projectRoles.length === 0}
                onClick={() =>
                  runMemberAction(() =>
                    addProjectMember({
                      projectId: project.id,
                      userId: memberUserId,
                      projectRoleId: memberRoleId,
                    }),
                  )
                }
              >
                添加成员
              </Button>
            </div>
          ) : null}

          {canEdit && projectRoles.length === 0 ? (
            <p className="text-sm text-destructive">
              当前项目类型未配置可选项目角色，请先到字典配置维护项目角色。
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {project.members.map((m) => (
              <span
                key={m.userId}
                className="inline-flex items-center gap-2 rounded-md border px-3 py-1 text-sm"
              >
                {m.user.name}
                {canEdit ? (
                  <Select
                    value={m.projectRole.id}
                    onValueChange={(value) => {
                      if (!value) return;
                      runMemberAction(() =>
                        updateProjectMemberRole({
                          projectId: project.id,
                          userId: m.userId,
                          projectRoleId: value,
                        }),
                      );
                    }}
                  >
                    <SelectTrigger className="h-7 w-[160px]">
                      <span className="truncate text-xs">{m.projectRole.name}</span>
                    </SelectTrigger>
                    <SelectContent>
                      {projectRoles.some((role) => role.id === m.projectRole.id) ? null : (
                        <SelectItem value={m.projectRole.id}>
                          {m.projectRole.name}（不适用于当前项目类型）
                        </SelectItem>
                      )}
                      {projectRoles.map((role) => (
                        <SelectItem key={role.id} value={role.id}>
                          {role.name}
                          {role.categoryDefault ? "（默认）" : ""}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <span className="text-xs text-muted-foreground">{m.projectRole.name}</span>
                )}
                {canEdit ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={isPending}
                    onClick={() =>
                      runMemberAction(() =>
                        removeProjectMember({
                          projectId: project.id,
                          userId: m.userId,
                        }),
                      )
                    }
                  >
                    移除
                  </Button>
                ) : null}
              </span>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 编辑对话框 */}
      <ProjectEditDialog
        open={editOpen}
        onOpenChange={setEditOpen}
        project={{
          id: project.id,
          name: project.name,
          description: project.description,
          categoryId: project.category.id,
          status: project.status,
          externalProjectName: project.externalProjectName,
          customerNameSnapshot: project.customerNameSnapshot,
          customerType: project.customerType,
          requirementClarity: project.requirementClarity,
          budgetStatus: project.budgetStatus,
          salesStage: project.salesStage,
          horizontalStatus: project.horizontalStatus,
        }}
        categories={categories}
        onSuccess={() => router.refresh()}
      />

      {systemRole === SystemRole.SUPER_ADMIN ? (
        <Card className="border-destructive/40">
          <CardHeader className="pb-3">
            <CardTitle className="text-base text-destructive">危险操作</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1 text-sm">
              <p className="font-medium">删除项目</p>
              <p className="text-muted-foreground">
                删除后项目不会出现在正常业务列表中，历史日报、项目成员关系和统计数据会保留。
              </p>
            </div>
            <Button
              variant="destructive"
              disabled={!canArchive || isPending}
              onClick={() => setArchiveOpen(true)}
            >
              删除项目
            </Button>
          </CardContent>
        </Card>
      ) : null}

      <Dialog open={archiveOpen} onOpenChange={setArchiveOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>确认删除项目</DialogTitle>
            <DialogDescription>
              删除后项目不会出现在正常业务列表中，也不会出现在日报填写、团队项目分配等入口。
              历史日报、项目成员、客户关联和统计数据会保留。此操作仅超级管理员可执行。
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>输入项目名称确认</Label>
            <Input
              value={confirmationName}
              onChange={(event) => setConfirmationName(event.target.value)}
              placeholder={project.name}
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => setArchiveOpen(false)}
            >
              取消
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={isPending || confirmationName.trim() !== project.name}
              onClick={handleArchiveProject}
            >
              确认删除
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default ProjectList;
