"use client";

import { useState } from "react";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { toast } from "sonner";
import * as XLSX from "xlsx";
import {
  confirmProjectImport,
  previewProjectImport,
  ProjectImportCommitResult,
} from "@/lib/actions/bulk-project-import";
import {
  parseImportCSV,
  ProjectImportPlan,
  ProjectImportRow,
  rowsFromObjects,
  TEMPLATE_HEADERS,
} from "@/lib/import-project-members";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

export function BulkProjectImportDialog() {
  const [open, setOpen] = useState(false);
  const [fileName, setFileName] = useState("");
  const [rows, setRows] = useState<ProjectImportRow[]>([]);
  const [preview, setPreview] = useState<ProjectImportPlan | null>(null);
  const [result, setResult] = useState<ProjectImportCommitResult | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  const reset = () => {
    setFileName("");
    setRows([]);
    setPreview(null);
    setResult(null);
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    reset();
    if (!file) return;

    setIsParsing(true);
    try {
      const parsedRows = await parseUploadFile(file);
      setFileName(file.name);
      setRows(parsedRows);
      toast.success(`已读取 ${parsedRows.length} 行数据`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "文件解析失败");
    } finally {
      setIsParsing(false);
      event.target.value = "";
    }
  };

  const handlePreview = async () => {
    if (rows.length === 0) {
      toast.error("请先上传 CSV 或 Excel 文件");
      return;
    }

    setIsPreviewing(true);
    setResult(null);
    try {
      const nextPreview = await previewProjectImport(rows);
      setPreview(nextPreview);
      toast.success("预览校验完成");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "预览失败");
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleConfirmImport = async () => {
    if (!preview) {
      toast.error("请先校验并预览导入结果");
      return;
    }

    setIsImporting(true);
    try {
      const nextResult = await confirmProjectImport(rows);
      setResult(nextResult);
      if (nextResult.success) {
        toast.success(nextResult.message);
      } else {
        toast.error(nextResult.message);
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "导入失败");
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      if (!nextOpen) reset();
    }}>
      <DialogTrigger render={<Button variant="outline" size="sm" />}>
        <Upload className="h-4 w-4 mr-2" />
        批量导入项目人员
      </DialogTrigger>
      <DialogContent className="max-w-5xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>项目人员批量导入</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <FileSpreadsheet className="h-4 w-4" />
              <span>{fileName || "支持 CSV、XLS、XLSX 文件"}</span>
            </div>
            <Button variant="outline" size="sm" onClick={downloadTemplate}>
              <Download className="h-4 w-4 mr-2" />
              下载导入模板
            </Button>
          </div>

          <Input
            type="file"
            accept=".csv,.xls,.xlsx"
            onChange={handleFileChange}
            disabled={isParsing || isPreviewing || isImporting}
          />

          <div className="rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
            字段：{TEMPLATE_HEADERS.join("、")}。项目名称必填；日期、项目阶段、项目编号可为空；上传后必须先预览校验，再确认导入。
          </div>

          {rows.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">已读取 {rows.length} 行</Badge>
              <Button
                size="sm"
                onClick={handlePreview}
                disabled={isPreviewing || isImporting}
              >
                {isPreviewing ? "校验中..." : "校验并预览"}
              </Button>
            </div>
          )}

          {preview && <PreviewPanel preview={preview} />}

          {result && <ResultPanel result={result} />}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setOpen(false)} disabled={isImporting}>
              取消
            </Button>
            <Button
              onClick={handleConfirmImport}
              disabled={!preview || preview.summary.importableCount === 0 || isImporting}
            >
              {isImporting ? "导入中..." : "确认导入"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function PreviewPanel({ preview }: { preview: ProjectImportPlan }) {
  const visibleErrors = preview.errors.slice(0, 20);

  return (
    <div className="space-y-3">
      <div className="grid gap-2 sm:grid-cols-5">
        <Metric label="总行数" value={preview.summary.totalRows} />
        <Metric label="可导入" value={preview.summary.importableCount} />
        <Metric label="新建项目" value={preview.summary.newProjectCount} />
        <Metric label="重复" value={preview.summary.duplicateCount} />
        <Metric label="错误" value={preview.summary.errorCount} />
      </div>

      {visibleErrors.length > 0 && (
        <div className="rounded-md border border-destructive/30 bg-destructive/5 p-3">
          <div className="mb-2 text-sm font-medium text-destructive">错误原因</div>
          <div className="max-h-44 space-y-1 overflow-y-auto text-sm">
            {visibleErrors.map((error) => (
              <div key={`${error.rowNumber}-${error.reason}`}>
                第{error.rowNumber}行：{error.reason}
              </div>
            ))}
            {preview.errors.length > visibleErrors.length && (
              <div className="text-muted-foreground">
                还有 {preview.errors.length - visibleErrors.length} 条错误未显示
              </div>
            )}
          </div>
        </div>
      )}

      <div className="max-h-64 overflow-auto rounded-md border">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="bg-muted text-xs">
            <tr>
              <th className="px-2 py-2">行号</th>
              <th className="px-2 py-2">状态</th>
              <th className="px-2 py-2">项目名称</th>
              <th className="px-2 py-2">阶段</th>
              <th className="px-2 py-2">项目人员</th>
              <th className="px-2 py-2">原因</th>
            </tr>
          </thead>
          <tbody>
            {preview.items.slice(0, 100).map((item) => (
              <tr key={`${item.rowNumber}-${item.projectName}`} className="border-t">
                <td className="px-2 py-2">{item.rowNumber}</td>
                <td className="px-2 py-2">
                  <StatusBadge status={item.status} />
                </td>
                <td className="px-2 py-2">{item.projectName || "-"}</td>
                <td className="px-2 py-2">{item.projectPhase || "-"}</td>
                <td className="px-2 py-2">{item.projectMembers.join("、") || "-"}</td>
                <td className="px-2 py-2 text-muted-foreground">{item.reason || "-"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function ResultPanel({ result }: { result: ProjectImportCommitResult }) {
  return (
    <div className="rounded-md border bg-muted/20 p-3 text-sm">
      <div className="font-medium">{result.message}</div>
      {result.errors.length > 0 && (
        <div className="mt-2 max-h-32 overflow-y-auto text-destructive">
          {result.errors.slice(0, 20).map((error) => (
            <div key={error}>{error}</div>
          ))}
        </div>
      )}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border bg-background p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-semibold">{value}</div>
    </div>
  );
}

function StatusBadge({ status }: { status: ProjectImportPlan["items"][number]["status"] }) {
  if (status === "importable") return <Badge>可导入</Badge>;
  if (status === "duplicate") return <Badge variant="outline">重复</Badge>;
  return <Badge variant="destructive">错误</Badge>;
}

async function parseUploadFile(file: File): Promise<ProjectImportRow[]> {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (extension === "csv") {
    return parseImportCSV(await file.text());
  }

  if (extension === "xls" || extension === "xlsx") {
    const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", cellDates: false });
    const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!firstSheet) return [];
    const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
      defval: "",
      raw: false,
    });
    return rowsFromObjects(records);
  }

  throw new Error("仅支持 CSV、XLS、XLSX 文件");
}

function downloadTemplate() {
  const csv = `\uFEFF${TEMPLATE_HEADERS.join(",")}\n`;
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "项目人员导入模板.csv";
  link.click();
  URL.revokeObjectURL(url);
}
