"use client";

import { Plus, Trash2 } from "lucide-react";
import { useMemo } from "react";
import { DailyReportItemSource, WorkScheduleType } from "@prisma/client";
import {
  getHoursWarning,
  sumCountableHours,
  type ReportItemInput,
} from "@/lib/report-validation";
import { buildSelectItems, setSelectValue } from "@/lib/utils";
import { PlannedProjectBadge } from "@/components/ui/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  LabeledSelectValue,
  SelectTrigger,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

export type ReportItemDraft = {
  key: string;
  id?: string;
  projectId: string;
  workStatusId: string;
  hours: string;
  content: string;
  source?: DailyReportItemSource;
  locked?: boolean;
  lockedReason?: string | null;
  sourceRef?: string | null;
};

export type ProjectOption = {
  id: string;
  name: string;
  code: string | null;
  leader: { name: string };
};

export type WorkStatusOption = {
  id: string;
  name: string;
  countHours: boolean;
};

type ReportItemsEditorProps = {
  items: ReportItemDraft[];
  projects: ProjectOption[];
  plannedProjectIds?: string[];
  workStatuses: WorkStatusOption[];
  userName: string;
  departmentName: string | null;
  standardDailyHours?: number;
  workScheduleType?: WorkScheduleType;
  disabled?: boolean;
  onChange: (items: ReportItemDraft[]) => void;
};

function formatProjectLabel(project: ProjectOption) {
  return `${project.name}${project.code ? `（${project.code}）` : ""}`;
}

function getProjectLeader(projects: ProjectOption[], projectId: string) {
  return projects.find((p) => p.id === projectId)?.leader.name ?? "-";
}

function getWorkStatus(
  workStatuses: WorkStatusOption[],
  workStatusId: string,
): WorkStatusOption | undefined {
  return workStatuses.find((ws) => ws.id === workStatusId);
}

export function createEmptyItem(
  projects: ProjectOption[],
  workStatuses: WorkStatusOption[],
  index: number,
): ReportItemDraft {
  return {
    key: `item-${Date.now()}-${index}`,
    projectId: projects[0]?.id ?? "",
    workStatusId: workStatuses[0]?.id ?? "",
    hours: "0",
    content: "",
    source: DailyReportItemSource.MANUAL,
    locked: false,
    lockedReason: null,
    sourceRef: null,
  };
}

export function createItemsFromPlanned(
  projects: ProjectOption[],
  workStatuses: WorkStatusOption[],
  plannedProjectIds: string[],
): ReportItemDraft[] {
  const plannedProjects = plannedProjectIds
    .map((id) => projects.find((project) => project.id === id))
    .filter((project): project is ProjectOption => Boolean(project));

  if (plannedProjects.length === 0) {
    return [createEmptyItem(projects, workStatuses, 0)];
  }

  return plannedProjects.map((project, index) => ({
    key: `planned-${project.id}-${index}`,
    projectId: project.id,
    workStatusId: workStatuses[0]?.id ?? "",
    hours: "0",
    content: "",
    source: DailyReportItemSource.MANUAL,
    locked: false,
    lockedReason: null,
    sourceRef: null,
  }));
}

export function draftsToInputs(items: ReportItemDraft[]): ReportItemInput[] {
  return items.map((item) => ({
    id: item.id,
    projectId: item.projectId,
    workStatusId: item.workStatusId,
    hours: Number(item.hours),
    content: item.content.trim(),
    source: item.source ?? DailyReportItemSource.MANUAL,
    locked: item.locked ?? false,
    lockedReason: item.lockedReason ?? null,
    sourceRef: item.sourceRef ?? null,
  }));
}

export function inputsToDrafts(
  items: ReportItemInput[],
  projects: ProjectOption[],
  workStatuses: WorkStatusOption[],
): ReportItemDraft[] {
  if (items.length === 0) {
    return [createEmptyItem(projects, workStatuses, 0)];
  }

  return items.map((item, index) => ({
    key: `item-${index}-${item.projectId}`,
    id: item.id,
    projectId: item.projectId,
    workStatusId: item.workStatusId,
    hours: String(item.hours),
    content: item.content,
    source: item.source ?? DailyReportItemSource.MANUAL,
    locked: item.locked ?? false,
    lockedReason: item.lockedReason ?? null,
    sourceRef: item.sourceRef ?? null,
  }));
}

export function ReportItemsEditor({
  items,
  projects,
  plannedProjectIds = [],
  workStatuses,
  userName,
  departmentName,
  standardDailyHours = 8,
  workScheduleType = WorkScheduleType.FIXED,
  disabled,
  onChange,
}: ReportItemsEditorProps) {
  const plannedSet = useMemo(() => new Set(plannedProjectIds), [plannedProjectIds]);
  const sortedProjects = useMemo(() => {
    const planned = projects.filter((project) => plannedSet.has(project.id));
    const others = projects.filter((project) => !plannedSet.has(project.id));
    return [...planned, ...others];
  }, [projects, plannedSet]);

  const projectItems = buildSelectItems(
    sortedProjects.map((project) => [project.id, formatProjectLabel(project)]),
  );
  const projectNameItems = buildSelectItems(
    sortedProjects.map((project) => [project.id, project.name]),
  );
  const workStatusItems = buildSelectItems(
    workStatuses.map((ws) => [ws.id, ws.name]),
  );
  const parsedItems = draftsToInputs(items);
  const totalHours = parsedItems.reduce(
    (sum, item) => sum + (Number.isFinite(item.hours) ? item.hours : 0),
    0,
  );
  const countableHours = sumCountableHours(parsedItems, workStatuses);
  const hoursWarning = getHoursWarning(totalHours);
  const hoursDeviation =
    workScheduleType === WorkScheduleType.FIXED &&
    Math.abs(countableHours - standardDailyHours) > 0.001;

  const duplicateProjects = items
    .map((item) => item.projectId)
    .filter(Boolean)
    .filter((id, index, arr) => arr.indexOf(id) !== index);

  function updateItem(index: number, patch: Partial<ReportItemDraft>) {
    onChange(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  }

  function addItem() {
    onChange([...items, createEmptyItem(projects, workStatuses, items.length)]);
  }

  function removeItem(index: number) {
    if (items.length <= 1) return;
    onChange(items.filter((_, i) => i !== index));
  }

  function handleWorkStatusChange(index: number, value: string) {
    const ws = getWorkStatus(workStatuses, value);
    updateItem(index, {
      workStatusId: value,
      hours: ws && !ws.countHours ? "0" : items[index]?.hours || "0",
    });
  }

  
  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg border bg-muted/20 p-4 sm:grid-cols-2">
        <div>
          <p className="text-xs text-muted-foreground">人员</p>
          <p className="font-medium">{userName}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">部门</p>
          <p className="font-medium">{departmentName ?? "未设置"}</p>
        </div>
      </div>

      {items.map((item, index) => {
        const ws = getWorkStatus(workStatuses, item.workStatusId);
        const skipPolish = ws && !ws.countHours;
        const itemDisabled = disabled || item.locked;

        return (
          <div
            key={item.key}
            className={`space-y-3 rounded-lg border bg-muted/30 p-4 ${
              plannedSet.has(item.projectId) ? "border-l-4 border-l-primary" : ""
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-muted-foreground">
                  明细 {index + 1}
                </span>
                {plannedSet.has(item.projectId) ? <PlannedProjectBadge /> : null}
                {item.locked ? (
                  <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                    锁定
                  </span>
                ) : null}
              </div>
              {item.locked ? (
                <p className="text-xs text-amber-700 dark:text-amber-300">
                  {item.lockedReason || "该明细由系统或审批生成，普通员工不能修改"}
                </p>
              ) : null}
              {items.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={disabled || item.locked}
                  onClick={() => removeItem(index)}
                  className="h-8 text-destructive hover:text-destructive"
                >
                  <Trash2 className="mr-1 h-4 w-4" />
                  删除
                </Button>
              ) : null}
            </div>

            <div className="grid gap-3">
              <div className="min-w-0 space-y-2">
                <Label>项目名称</Label>
                <Select
                  value={item.projectId}
                  items={projectItems}
                  onValueChange={setSelectValue((value) =>
                    updateItem(index, { projectId: value }),
                  )}
                  disabled={itemDisabled}
                >
                  <SelectTrigger className="h-auto min-h-10 w-full items-start whitespace-normal py-2 [&_[data-slot=select-value]]:line-clamp-none [&_[data-slot=select-value]]:items-start [&_[data-slot=select-value]]:whitespace-normal [&_[data-slot=select-value]]:break-words">
                    <LabeledSelectValue
                      items={projectNameItems}
                      placeholder="选择项目"
                      className="min-w-0 whitespace-normal break-words"
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {sortedProjects.map((project) => (
                      <SelectItem key={project.id} value={project.id}>
                        {plannedSet.has(project.id)
                          ? `【本周计划】${formatProjectLabel(project)}`
                          : formatProjectLabel(project)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {duplicateProjects.includes(item.projectId) ? (
                  <p className="text-xs text-destructive">该项目已添加，请勿重复</p>
                ) : null}
              </div>

              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <div className="min-w-0 space-y-2">
                  <Label>项目负责人</Label>
                  <Input
                    value={getProjectLeader(projects, item.projectId)}
                    readOnly
                    className="h-10 bg-muted"
                  />
                </div>

                <div className="min-w-0 space-y-2">
                  <Label>工作状态</Label>
                  <Select
                    value={item.workStatusId}
                    items={workStatusItems}
                    onValueChange={setSelectValue((value) =>
                      handleWorkStatusChange(index, value),
                    )}
                    disabled={itemDisabled}
                  >
                    <SelectTrigger className="h-10 w-full">
                      <LabeledSelectValue items={workStatusItems} placeholder="选择状态" />
                    </SelectTrigger>
                    <SelectContent>
                      {workStatuses.map((status) => (
                        <SelectItem key={status.id} value={status.id}>
                          {status.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="min-w-0 space-y-2">
                <Label>工时（小时）</Label>
                <Input
                  type="number"
                  step="0.5"
                  min="0"
                  value={item.hours}
                  onChange={(event) => updateItem(index, { hours: event.target.value })}
                  disabled={itemDisabled}
                  className="h-10"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>工作内容</Label>
              <Textarea
                value={item.content}
                onChange={(event) => updateItem(index, { content: event.target.value })}
                placeholder={
                  skipPolish ? "请说明请假/休息原因" : "请描述今日完成的工作"
                }
                rows={3}
                disabled={itemDisabled}
                className="min-h-[80px]"
                required
              />
            </div>
          </div>
        );
      })}

      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        onClick={addItem}
        className="w-full sm:w-auto"
      >
        <Plus className="mr-2 h-4 w-4" />
        添加项目明细
      </Button>

      <div
        className={`rounded-lg border px-4 py-3 ${
          hoursDeviation ? "border-l-4 border-l-amber-500 bg-amber-50/50 dark:bg-amber-950/20" : ""
        }`}
      >
        <p className="text-sm">
          合计工时：
          <span className="ml-1 text-lg font-semibold">{totalHours.toFixed(1)}</span>
          <span className="ml-1 text-muted-foreground">小时</span>
          {workScheduleType === WorkScheduleType.FIXED ? (
            <span className="ml-2 text-muted-foreground">
              （计工时 {countableHours.toFixed(1)}h / 标准 {standardDailyHours}h）
            </span>
          ) : null}
        </p>
        {hoursWarning ? (
          <p
            className={`mt-1 text-sm ${
              hoursWarning.level === "error" ? "text-destructive" : "text-amber-600"
            }`}
          >
            {hoursWarning.message}
          </p>
        ) : null}
        {hoursDeviation ? (
          <p className="mt-1 text-sm text-amber-700 dark:text-amber-300">
            计工时与标准 {standardDailyHours} 小时不一致，提交时将要求确认
          </p>
        ) : null}
      </div>
    </div>
  );
}
