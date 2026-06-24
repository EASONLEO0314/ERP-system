"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { WorkScheduleType } from "@prisma/client";
import { toast } from "sonner";
import {
  getFillableProjects,
  getReportCapacityForDate,
  getReportByDate,
  getReportFormContext,
  getYesterdayReportDraft,
  submitReport,
  updateReport,
  type ProxyFillableUser,
  type WorkStatusOption,
} from "@/lib/actions/reports";
import { getPlannedProjectIdsForUser } from "@/lib/actions/weekly-plans";
import { formatDate } from "@/lib/dates";
import { buildSelectItems, setSelectValue } from "@/lib/utils";
import {
  getHoursConfirmationMessage,
  mapDbItemToInput,
  needsHoursConfirmation,
  sumCountableHours,
  validateReportItemsClient,
} from "@/lib/report-validation";
import {
  ReportItemsEditor,
  createEmptyItem,
  createItemsFromPlanned,
  draftsToInputs,
  inputsToDrafts,
  type ProjectOption,
  type ReportItemDraft,
} from "@/components/reports/report-items-editor";
import { Button } from "@/components/ui/button";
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

type ReportFormConfig = {
  minDate: string;
  maxDate: string;
  dateLocked: boolean;
  backfillDays: number;
};

type ReportFormProps = {
  projects: ProjectOption[];
  workStatuses: WorkStatusOption[];
  proxyUsers: ProxyFillableUser[];
  formConfig: ReportFormConfig;
  userName: string;
  departmentName: string | null;
  workScheduleType?: WorkScheduleType;
  standardDailyHours?: number;
  actorUserId: string;
  initialDate?: string;
};

type ReportCapacityView = {
  standardDailyHours: number;
  occupiedHours: number;
  remainingManualHours: number;
};

export function ReportForm({
  projects: initialProjects,
  workStatuses,
  proxyUsers,
  formConfig,
  userName: initialUserName,
  departmentName: initialDepartmentName,
  workScheduleType: initialWorkScheduleType = WorkScheduleType.FIXED,
  standardDailyHours: initialStandardDailyHours = 8,
  actorUserId,
  initialDate,
}: ReportFormProps) {
  const today = formatDate(new Date());
  const [date, setDate] = useState(initialDate ?? today);
  const [targetUserId, setTargetUserId] = useState(actorUserId);
  const [projects, setProjects] = useState(initialProjects);
  const [plannedProjectIds, setPlannedProjectIds] = useState<string[]>([]);
  const [userName, setUserName] = useState(initialUserName);
  const [departmentName, setDepartmentName] = useState(initialDepartmentName);
  const [workScheduleType, setWorkScheduleType] = useState(initialWorkScheduleType);
  const [standardDailyHours, setStandardDailyHours] = useState(initialStandardDailyHours);
  const [items, setItems] = useState<ReportItemDraft[]>([
    createEmptyItem(initialProjects, workStatuses, 0),
  ]);
  const [existingReportId, setExistingReportId] = useState<string | null>(null);
  const [capacity, setCapacity] = useState<ReportCapacityView>({
    standardDailyHours: initialStandardDailyHours,
    occupiedHours: 0,
    remainingManualHours: initialStandardDailyHours,
  });
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmMessage, setConfirmMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const [isCheckingDate, startCheckingDate] = useTransition();
  const [isCopying, startCopying] = useTransition();
  const [isLoadingTarget, startLoadingTarget] = useTransition();

  const isEditMode = !!existingReportId;
  const isProxy = targetUserId !== actorUserId;

  // Ref to avoid cascading effect re-runs when projects state changes
  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  useEffect(() => {
    if (projects.length === 0) return;
    setItems((current) =>
      current.map((item) =>
        item.projectId && projects.some((p) => p.id === item.projectId)
          ? item
          : { ...item, projectId: projects[0].id },
      ),
    );
  }, [projects]);

  useEffect(() => {
    if (!targetUserId) return;

    startLoadingTarget(async () => {
      const [nextProjects, context] = await Promise.all([
        getFillableProjects(targetUserId),
        getReportFormContext(targetUserId),
      ]);
      setProjects(nextProjects);
      setUserName(context.userName);
      setDepartmentName(context.departmentName);
      setWorkScheduleType(context.workScheduleType);
      setStandardDailyHours(context.standardDailyHours);
    });
  }, [targetUserId]);

  useEffect(() => {
    if (!date || !targetUserId || projectsRef.current.length === 0) return;

    startCheckingDate(async () => {
      const projects = projectsRef.current;
      const [existing, plannedIds] = await Promise.all([
        getReportByDate(date, targetUserId),
        getPlannedProjectIdsForUser(targetUserId, date),
      ]);
      const nextCapacity = await getReportCapacityForDate(date, targetUserId);
      setCapacity({
        standardDailyHours: nextCapacity.standardDailyHours,
        occupiedHours: nextCapacity.occupiedHours,
        remainingManualHours: nextCapacity.remainingManualHours,
      });
      setPlannedProjectIds(plannedIds);

      if (existing) {
        setExistingReportId(existing.id);
        setItems(
          inputsToDrafts(
            existing.items.map((item) => mapDbItemToInput(item)),
            projects,
            workStatuses,
          ),
        );
      } else {
        setExistingReportId(null);
        setItems(
          plannedIds.length > 0
            ? createItemsFromPlanned(projects, workStatuses, plannedIds)
            : [createEmptyItem(projects, workStatuses, 0)],
        );
      }
    });
  }, [date, targetUserId, workStatuses]);

  function handleCopyYesterday() {
    startCopying(async () => {
      const draft = await getYesterdayReportDraft(targetUserId);
      if (!draft) {
        toast.error("昨天没有日报可复制");
        return;
      }

      setItems(inputsToDrafts(draft.items, projects, workStatuses));
      toast.success("已复制昨天的明细，请修改后提交");
    });
  }

  
  function performSubmit() {
    const payload = {
      date,
      targetUserId: isProxy ? targetUserId : undefined,
      items: draftsToInputs(items),
    };

    startTransition(async () => {
      const result = isEditMode
        ? await updateReport({ id: existingReportId!, ...payload })
        : await submitReport(payload);

      toast[result.success ? "success" : "error"](result.message);

      if (result.success && !isEditMode) {
        const existing = await getReportByDate(date, targetUserId);
        if (existing) {
          setExistingReportId(existing.id);
        }
      }
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const payloadItems = draftsToInputs(items);
    const clientError = validateReportItemsClient(payloadItems, workStatuses);
    if (clientError) {
      toast.error(clientError);
      return;
    }

    const countableHours = sumCountableHours(payloadItems, workStatuses);
    const manualCountableHours = sumCountableHours(
      payloadItems.filter((item) => !item.locked),
      workStatuses,
    );
    if (capacity.occupiedHours > 0 && manualCountableHours > capacity.remainingManualHours) {
      toast.error(
        `请假/锁定明细已占用当天工时，剩余可填项目工时为 ${capacity.remainingManualHours.toFixed(1)} 小时`,
      );
      return;

      toast.error(
        `剩余可填项目工时为 ${capacity.remainingManualHours.toFixed(1)} 小时，超出部分需要走加班审批`,
      );
      return;
    }
    if (
      needsHoursConfirmation(countableHours, workScheduleType, standardDailyHours)
    ) {
      setConfirmMessage(getHoursConfirmationMessage(countableHours, standardDailyHours));
      setConfirmOpen(true);
      return;
    }

    performSubmit();
  }

  const proxyUserItems = buildSelectItems([
    [actorUserId, "本人"] as [string, string],
    ...proxyUsers.map((u) => [u.id, `${u.name}（代填）`] as [string, string]),
  ]);

  if (projects.length === 0 && !isLoadingTarget) {
    return (
      <Card className="mx-4 max-w-2xl sm:mx-6">
        <CardContent className="py-10 text-center text-muted-foreground">
          {isProxy
            ? "该成员当前没有可填报的活跃项目。"
            : "您当前没有可填报的活跃项目，请联系项目负责人分配。"}
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card className="mx-4 max-w-2xl border-l-4 border-l-primary sm:mx-6">
      <CardHeader>
        <CardTitle>
          {isEditMode ? "编辑日报" : isProxy ? "代填日报" : "填写日报"}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          每人每天一份日报，可包含多个项目明细
          {isEditMode ? (
            <>
              。正在编辑 {date} 的记录，
              <Link href="/reports/mine" className="ml-1 underline">
                查看全部
              </Link>
            </>
          ) : null}
        </p>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          {proxyUsers.length > 0 ? (
            <div className="space-y-2">
              <Label>填报对象</Label>
              <Select
                value={targetUserId}
                items={proxyUserItems}
                onValueChange={setSelectValue(setTargetUserId)}
                disabled={isPending || isCheckingDate || isLoadingTarget}
              >
                <SelectTrigger className="h-11 w-full sm:h-10">
                  <LabeledSelectValue
                    items={proxyUserItems}
                    placeholder="选择填报对象"
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={actorUserId}>本人</SelectItem>
                  {proxyUsers.map((user) => (
                    <SelectItem key={user.id} value={user.id}>
                      {user.name}（代填）
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="date">工作日期</Label>
            <Input
              id="date"
              type="date"
              value={date}
              min={formConfig.minDate}
              max={formConfig.maxDate}
              readOnly={formConfig.dateLocked}
              onChange={(event) => setDate(event.target.value)}
              required
              className="h-11 text-base sm:h-10"
            />
            {formConfig.dateLocked ? (
              <p className="text-xs text-muted-foreground">当前仅允许填报今天</p>
            ) : (
              <p className="text-xs text-muted-foreground">
                可选择 {formConfig.minDate} 至 {formConfig.maxDate}
              </p>
            )}
          </div>

          {!isEditMode ? (
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={isCopying || isCheckingDate || isLoadingTarget}
                onClick={handleCopyYesterday}
              >
                {isCopying ? "复制中..." : "复制昨天的明细"}
              </Button>
            </div>
          ) : null}

          <div className="grid gap-3 rounded-lg border bg-muted/20 p-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground">当天标准工时</p>
              <p className="text-lg font-semibold">{capacity.standardDailyHours.toFixed(1)}h</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">已占用工时</p>
              <p className="text-lg font-semibold">{capacity.occupiedHours.toFixed(1)}h</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">剩余可填工时</p>
              <p className="text-lg font-semibold">{capacity.remainingManualHours.toFixed(1)}h</p>
            </div>
          </div>

          <ReportItemsEditor
            items={items}
            projects={projects}
            plannedProjectIds={plannedProjectIds}
            workStatuses={workStatuses}
            userName={userName}
            departmentName={departmentName}
            standardDailyHours={standardDailyHours}
            workScheduleType={workScheduleType}
            disabled={isPending || isCheckingDate || isLoadingTarget}
            onChange={setItems}
          />

          <Button
            type="submit"
            disabled={isPending || isCheckingDate || isLoadingTarget}
            className="h-11 w-full text-base sm:w-auto"
          >
            {isPending ? "提交中..." : isEditMode ? "保存修改" : "提交日报"}
          </Button>
        </form>
      </CardContent>
    </Card>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="border-l-4 border-l-amber-500 sm:max-w-md">
          <DialogHeader>
            <DialogTitle>工时确认</DialogTitle>
            <DialogDescription>{confirmMessage}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              返回修改
            </Button>
            <Button
              onClick={() => {
                setConfirmOpen(false);
                performSubmit();
              }}
            >
              确认提交
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
