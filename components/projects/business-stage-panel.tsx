"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { PhaseStatus } from "@prisma/client";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PHASE_STATUS_LABELS } from "@/lib/config";
import { updateProjectPhase } from "@/lib/actions/projects";

type BusinessStage = {
  id: string;
  phaseCode: string;
  phaseName: string;
  stageGoal: string | null;
  nextStageGoal: string | null;
  deliverables: string | null;
  arResponsibilities: string | null;
  collaborativeRoles: string | null;
  companyExperienceNotes: string | null;
  status: PhaseStatus;
  latestSubmission: {
    id: string;
    status: "PENDING" | "APPROVED" | "REJECTED";
    description: string | null;
    rejectReason: string | null;
    submittedAt: Date;
    reviewedAt: Date | null;
    submitter: { id: string; name: string };
    approver: { id: string; name: string } | null;
    attachments: Array<{
      id: string;
      fileName: string;
      fileUrl: string;
      storageKey: string | null;
      downloadUrl: string | null;
      fileSize: number | null;
      mimeType: string | null;
      uploadedAt: Date | string | null;
      uploadedBy: { id: string; name: string } | null;
    }>;
  } | null;
};

type BusinessStagePanelProps = {
  stages: BusinessStage[];
  canEdit: boolean;
  canSubmit: boolean;
  onSaved?: () => void;
};

type StageDraft = {
  phaseName: string;
  stageGoal: string;
  nextStageGoal: string;
  deliverables: string;
  arResponsibilities: string;
  collaborativeRoles: string;
  companyExperienceNotes: string;
  status: PhaseStatus;
};

const SUBMISSION_STATUS_LABELS = {
  PENDING: "待审批",
  APPROVED: "已通过",
  REJECTED: "已打回",
} as const;

export function BusinessStagePanel({ stages, canEdit, canSubmit, onSaved }: BusinessStagePanelProps) {
  const orderedStages = useMemo(
    () => [...stages].sort((a, b) => phaseSortValue(a.phaseCode) - phaseSortValue(b.phaseCode)),
    [stages],
  );
  const [selectedStageId, setSelectedStageId] = useState(orderedStages[0]?.id ?? "");
  const [draft, setDraft] = useState<StageDraft>(() => toDraft(orderedStages[0]));
  const [submitDescription, setSubmitDescription] = useState("");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [isPending, startTransition] = useTransition();

  const selectedStage =
    orderedStages.find((stage) => stage.id === selectedStageId) ?? orderedStages[0] ?? null;

  useEffect(() => {
    if (!selectedStage) return;
    setSelectedStageId(selectedStage.id);
    setDraft(toDraft(selectedStage));
    setSubmitDescription("");
    setSelectedFiles([]);
  }, [selectedStage]);

  function selectStage(stageId: string) {
    const nextStage = orderedStages.find((stage) => stage.id === stageId);
    if (!nextStage) return;
    setSelectedStageId(nextStage.id);
    setDraft(toDraft(nextStage));
  }

  function updateDraft(key: keyof StageDraft, value: string) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function saveStage() {
    if (!selectedStage) return;
    startTransition(async () => {
      const result = await updateProjectPhase({
        phaseId: selectedStage.id,
        phaseName: draft.phaseName,
        stageGoal: draft.stageGoal,
        nextStageGoal: draft.nextStageGoal,
        deliverables: draft.deliverables,
        arResponsibilities: draft.arResponsibilities,
        collaborativeRoles: draft.collaborativeRoles,
        companyExperienceNotes: draft.companyExperienceNotes,
        status: draft.status,
      });
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) onSaved?.();
    });
  }

  function submitStage() {
    if (!selectedStage) return;
    startTransition(async () => {
      const formData = new FormData();
      formData.append("phaseId", selectedStage.id);
      formData.append("description", submitDescription);
      for (const file of selectedFiles) {
        formData.append("attachments", file);
      }
      const response = await fetch("/api/project-stage-submissions", {
        method: "POST",
        body: formData,
      });
      const result = (await response.json()) as { success: boolean; message?: string };
      toast[result.success ? "success" : "error"](result.message);
      if (result.success) {
        setSubmitDescription("");
        setSelectedFiles([]);
        onSaved?.();
      }
    });
  }

  if (orderedStages.length === 0) {
    return null;
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">业务项目阶段</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {orderedStages.map((stage) => (
            <Button
              key={stage.id}
              type="button"
              variant={stage.id === selectedStage?.id ? "default" : "outline"}
              size="sm"
              onClick={() => selectStage(stage.id)}
              className="h-auto gap-2 px-3 py-2"
            >
              <span>{stage.phaseCode}</span>
              <span className="max-w-[7rem] truncate">{stage.phaseName}</span>
            </Button>
          ))}
        </div>

        {selectedStage ? (
          <div className="space-y-4 rounded-md border p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm text-muted-foreground">{selectedStage.phaseCode}</div>
                {canEdit ? (
                  <Input
                    value={draft.phaseName}
                    onChange={(event) => updateDraft("phaseName", event.target.value)}
                    className="mt-1 max-w-sm"
                  />
                ) : (
                  <h3 className="text-lg font-semibold">{selectedStage.phaseName}</h3>
                )}
              </div>
              <div className="flex items-center gap-2">
                {canEdit ? (
                  <Select
                    value={draft.status}
                    onValueChange={(value) => updateDraft("status", value as PhaseStatus)}
                  >
                    <SelectTrigger className="w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(PHASE_STATUS_LABELS).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : (
                  <Badge variant="outline">{PHASE_STATUS_LABELS[selectedStage.status]}</Badge>
                )}
              </div>
            </div>

            <StageTextarea
              label="阶段目标/需求清晰度"
              value={draft.stageGoal}
              readOnly={!canEdit}
              onChange={(value) => updateDraft("stageGoal", value)}
            />
            <StageTextarea
              label="进入下一阶段的目标"
              value={draft.nextStageGoal}
              readOnly={!canEdit}
              onChange={(value) => updateDraft("nextStageGoal", value)}
            />
            <StageTextarea
              label="阶段交付物"
              value={draft.deliverables}
              readOnly={!canEdit}
              onChange={(value) => updateDraft("deliverables", value)}
            />
            <StageTextarea
              label="A/R主责分工"
              value={draft.arResponsibilities}
              readOnly={!canEdit}
              onChange={(value) => updateDraft("arResponsibilities", value)}
            />
            <StageTextarea
              label="C协同角色"
              value={draft.collaborativeRoles}
              readOnly={!canEdit}
              onChange={(value) => updateDraft("collaborativeRoles", value)}
            />
            <StageTextarea
              label="公司经验：调用→新增沉淀"
              value={draft.companyExperienceNotes}
              readOnly={!canEdit}
              minRows={5}
              placeholder="由项目负责人填写调用经验、新增沉淀和复盘内容"
              onChange={(value) => updateDraft("companyExperienceNotes", value)}
            />

            <StageSubmissionBox
              stage={selectedStage}
              canSubmit={canSubmit}
              description={submitDescription}
              selectedFiles={selectedFiles}
              isPending={isPending}
              onDescriptionChange={setSubmitDescription}
              onFilesChange={setSelectedFiles}
              onSubmit={submitStage}
            />

            {canEdit ? (
              <div className="flex justify-end">
                <Button type="button" onClick={saveStage} disabled={isPending}>
                  {isPending ? "保存中..." : "保存阶段"}
                </Button>
              </div>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

function StageSubmissionBox({
  stage,
  canSubmit,
  description,
  selectedFiles,
  isPending,
  onDescriptionChange,
  onFilesChange,
  onSubmit,
}: {
  stage: BusinessStage;
  canSubmit: boolean;
  description: string;
  selectedFiles: File[];
  isPending: boolean;
  onDescriptionChange: (value: string) => void;
  onFilesChange: (files: File[]) => void;
  onSubmit: () => void;
}) {
  const latestSubmission = stage.latestSubmission;
  const hasPendingSubmission = latestSubmission?.status === "PENDING";
  const canSubmitCurrentStage =
    canSubmit &&
    !hasPendingSubmission &&
    (stage.status === PhaseStatus.IN_PROGRESS || stage.status === PhaseStatus.REJECTED);

  return (
    <div className="space-y-3 rounded-md border bg-muted/20 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="font-medium">阶段提交与审批</div>
        {latestSubmission ? (
          <Badge variant={latestSubmission.status === "REJECTED" ? "destructive" : "outline"}>
            {SUBMISSION_STATUS_LABELS[latestSubmission.status]}
          </Badge>
        ) : (
          <Badge variant="outline">未提交</Badge>
        )}
      </div>

      {latestSubmission ? (
        <div className="space-y-1 text-sm text-muted-foreground">
          <p>
            最近提交：{latestSubmission.submitter.name}
            {latestSubmission.description ? `，${latestSubmission.description}` : ""}
          </p>
          {latestSubmission.approver ? <p>审批人：{latestSubmission.approver.name}</p> : null}
          {latestSubmission.rejectReason ? (
            <p className="text-destructive">打回原因：{latestSubmission.rejectReason}</p>
          ) : null}
          {latestSubmission.attachments.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {latestSubmission.attachments.map((attachment) => (
                <a
                  key={attachment.id}
                  href={attachment.downloadUrl ?? attachment.fileUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-primary underline-offset-4 hover:underline"
                >
                  {attachment.fileName}
                  {attachment.fileSize ? ` (${formatFileSize(attachment.fileSize)})` : ""}
                </a>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      {hasPendingSubmission ? (
        <p className="text-sm text-muted-foreground">已有待审批记录，审批完成前不能重复提交。</p>
      ) : null}

      {canSubmitCurrentStage ? (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>提交说明</Label>
            <Textarea
              value={description}
              onChange={(event) => onDescriptionChange(event.target.value)}
              rows={3}
              placeholder="填写本阶段完成情况、交付说明或需要审批人关注的内容"
            />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5 md:col-span-2">
              <Label>上传附件</Label>
              <Input
                type="file"
                multiple
                accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.png,.jpg,.jpeg,.zip"
                onChange={(event) => {
                  const nextFiles = Array.from(event.target.files ?? []);
                  onFilesChange([...selectedFiles, ...nextFiles].slice(0, 10));
                  event.target.value = "";
                }}
              />
              <p className="text-xs text-muted-foreground">
                支持 PDF、Office 文档、图片和 ZIP，单个文件不超过 20MB，最多 10 个。
              </p>
            </div>
          </div>
          {selectedFiles.length > 0 ? (
            <div className="space-y-2">
              {selectedFiles.map((file, index) => (
                <div
                  key={`${file.name}-${file.lastModified}-${index}`}
                  className="flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm"
                >
                  <span className="min-w-0 break-words">
                    {file.name} ({formatFileSize(file.size)})
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onFilesChange(selectedFiles.filter((_, fileIndex) => fileIndex !== index))}
                  >
                    移除
                  </Button>
                </div>
              ))}
            </div>
          ) : null}
          <div className="flex justify-end">
            <Button type="button" onClick={onSubmit} disabled={isPending}>
              {isPending ? "提交中..." : "提交阶段审批"}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function StageTextarea({
  label,
  value,
  readOnly,
  onChange,
  minRows = 3,
  placeholder,
}: {
  label: string;
  value: string;
  readOnly: boolean;
  onChange: (value: string) => void;
  minRows?: number;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {readOnly ? (
        <div className="min-h-16 whitespace-pre-wrap rounded-md border bg-muted/30 px-3 py-2 text-sm">
          {value || "-"}
        </div>
      ) : (
        <Textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          rows={minRows}
          placeholder={placeholder}
          className="whitespace-pre-wrap"
        />
      )}
    </div>
  );
}

function toDraft(stage: BusinessStage | null | undefined): StageDraft {
  return {
    phaseName: stage?.phaseName ?? "",
    stageGoal: stage?.stageGoal ?? "",
    nextStageGoal: stage?.nextStageGoal ?? "",
    deliverables: stage?.deliverables ?? "",
    arResponsibilities: stage?.arResponsibilities ?? "",
    collaborativeRoles: stage?.collaborativeRoles ?? "",
    companyExperienceNotes: stage?.companyExperienceNotes ?? "",
    status: stage?.status ?? PhaseStatus.NOT_STARTED,
  };
}

function phaseSortValue(phaseCode: string) {
  const match = /^S(\d+)$/.exec(phaseCode);
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}
