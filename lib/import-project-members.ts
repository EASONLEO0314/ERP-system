import { ProjectStatus } from "@prisma/client";

export const TEMPLATE_HEADERS = [
  "项目编号",
  "项目名称",
  "项目负责人",
  "项目分类",
  "项目阶段",
  "项目人员",
  "子阶段",
  "开始日期",
  "结束日期",
  "状态",
] as const;

export type ProjectImportRow = {
  rowNumber: number;
  projectNumber?: string;
  projectName: string;
  projectLeader?: string;
  projectCategory?: string;
  projectPhase?: string;
  projectMembers: string[];
  subPhase?: string;
  startDate?: string;
  endDate?: string;
  status?: string;
};

export type ExistingProjectForImport = {
  id: string;
  code: string | null;
  name: string;
};

export type ExistingUserForImport = {
  id: string;
  name: string;
};

export type ExistingMembershipForImport = {
  projectId: string;
  userId: string;
};

export type ExistingPhaseForImport = {
  projectId: string;
  phaseName: string;
};

export type ProjectImportPlanInput = {
  existingProjects: ExistingProjectForImport[];
  existingUsers: ExistingUserForImport[];
  existingMemberships: ExistingMembershipForImport[];
  existingPhases: ExistingPhaseForImport[];
};

export type ProjectImportPlanItem = ProjectImportRow & {
  status: "importable" | "duplicate" | "error";
  reason?: string;
  projectKey: string;
  projectId?: string;
  memberIds: string[];
  leaderId?: string;
  willCreateProject: boolean;
  willCreatePhase: boolean;
  willCreateMembers: number;
};

export type ProjectImportPlan = {
  summary: {
    totalRows: number;
    importableCount: number;
    newProjectCount: number;
    duplicateCount: number;
    errorCount: number;
  };
  items: ProjectImportPlanItem[];
  errors: Array<{ rowNumber: number; reason: string }>;
};

const HEADER_ALIASES: Record<string, keyof ProjectImportRow> = {
  项目编号: "projectNumber",
  项目名称: "projectName",
  "项目名称（汇总表）": "projectName",
  项目负责人: "projectLeader",
  项目分类: "projectCategory",
  项目阶段: "projectPhase",
  项目人员: "projectMembers",
  子阶段: "subPhase",
  开始日期: "startDate",
  结束日期: "endDate",
  状态: "status",
};

export function parseImportCSV(csvText: string): ProjectImportRow[] {
  const lines = csvText.trim().split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];

  const headers = parseCSVLine(lines[0]).map((header) => normalizeHeader(header));
  return lines.slice(1).map((line, index) =>
    rowFromValues(headers, parseCSVLine(line), index + 2),
  );
}

export function rowsFromObjects(records: Array<Record<string, unknown>>): ProjectImportRow[] {
  return records.map((record, index) => {
    const normalized: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(record)) {
      const field = HEADER_ALIASES[normalizeHeader(key)];
      if (field) normalized[field] = value;
    }
    return normalizeRow(normalized, index + 2);
  });
}

export function buildProjectImportPlan(
  rows: ProjectImportRow[],
  input: ProjectImportPlanInput,
): ProjectImportPlan {
  const projectsByCode = new Map(
    input.existingProjects
      .filter((project) => project.code)
      .map((project) => [project.code as string, project]),
  );
  const projectsByName = new Map(input.existingProjects.map((project) => [project.name, project]));
  const usersByName = new Map(input.existingUsers.map((user) => [user.name, user]));
  const existingMemberships = new Set(
    input.existingMemberships.map((member) => `${member.projectId}:${member.userId}`),
  );
  const existingPhases = new Set(
    input.existingPhases.map((phase) => phaseKey(phase.projectId, phase.phaseName)),
  );
  const plannedProjects = new Set<string>();
  const plannedRowTuples = new Set<string>();
  const items: ProjectImportPlanItem[] = [];
  const errors: Array<{ rowNumber: number; reason: string }> = [];

  for (const row of rows) {
    const base = createBaseItem(row);
    const rowErrors = validateRow(row, usersByName);
    const matchedProject = findProject(row, projectsByCode, projectsByName);
    const projectKey = matchedProject?.id ?? pendingProjectKey(row);
    const memberIds = row.projectMembers.map((name) => usersByName.get(name)?.id).filter(Boolean) as string[];
    const leaderId = row.projectLeader ? usersByName.get(row.projectLeader)?.id : undefined;
    const willCreateProject = !matchedProject && !plannedProjects.has(projectKey);

    if (!matchedProject && !leaderId) {
      rowErrors.push("新建项目时项目负责人必须匹配系统已有用户");
    }

    if (rowErrors.length > 0) {
      const reason = rowErrors.join("；");
      items.push({
        ...base,
        status: "error",
        reason,
        projectKey,
        projectId: matchedProject?.id,
        memberIds,
        leaderId,
        willCreateProject: false,
        willCreatePhase: false,
        willCreateMembers: 0,
      });
      errors.push({ rowNumber: row.rowNumber, reason });
      continue;
    }

    const tuple = importTupleKey(projectKey, row.projectPhase, memberIds);
    const isDuplicate =
      plannedRowTuples.has(tuple) ||
      (matchedProject !== undefined &&
        memberIds.every((userId) => existingMemberships.has(`${matchedProject.id}:${userId}`)) &&
        (!row.projectPhase || existingPhases.has(phaseKey(matchedProject.id, row.projectPhase))));

    if (isDuplicate) {
      items.push({
        ...base,
        status: "duplicate",
        reason: "同一项目、项目人员和项目阶段已存在",
        projectKey,
        projectId: matchedProject?.id,
        memberIds,
        leaderId,
        willCreateProject: false,
        willCreatePhase: false,
        willCreateMembers: 0,
      });
      plannedRowTuples.add(tuple);
      continue;
    }

    const willCreatePhase = row.projectPhase
      ? matchedProject === undefined || !existingPhases.has(phaseKey(matchedProject.id, row.projectPhase))
      : false;
    const willCreateMembers = matchedProject
      ? memberIds.filter((userId) => !existingMemberships.has(`${matchedProject.id}:${userId}`)).length
      : memberIds.length;

    if (willCreateProject) plannedProjects.add(projectKey);
    plannedRowTuples.add(tuple);
    items.push({
      ...base,
      status: "importable",
      projectKey,
      projectId: matchedProject?.id,
      memberIds,
      leaderId,
      willCreateProject,
      willCreatePhase,
      willCreateMembers,
    });
  }

  return {
    summary: {
      totalRows: rows.length,
      importableCount: items.filter((item) => item.status === "importable").length,
      newProjectCount: new Set(
        items
          .filter((item) => item.status === "importable" && item.willCreateProject)
          .map((item) => item.projectKey),
      ).size,
      duplicateCount: items.filter((item) => item.status === "duplicate").length,
      errorCount: errors.length,
    },
    items,
    errors,
  };
}

export function mapImportStatus(status: string | undefined): ProjectStatus {
  if (!status) return ProjectStatus.ACTIVE;
  const normalized = status.trim().toLowerCase();
  if (["暂停", "paused", "pause"].some((value) => normalized.includes(value))) {
    return ProjectStatus.PAUSED;
  }
  if (["归档", "完成", "archived", "archive", "done"].some((value) => normalized.includes(value))) {
    return ProjectStatus.ARCHIVED;
  }
  return ProjectStatus.ACTIVE;
}

export function parseImportDate(value: string | undefined): Date | null {
  if (!value) return null;
  const normalized = value.trim();
  if (!normalized) return null;

  const excelSerial = Number(normalized);
  if (Number.isFinite(excelSerial) && excelSerial > 59) {
    return new Date(Date.UTC(1899, 11, 30 + excelSerial));
  }

  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function normalizeHeader(header: string) {
  return header.trim().replace(/\s+/g, "");
}

function rowFromValues(headers: string[], values: string[], rowNumber: number): ProjectImportRow {
  const record: Record<string, unknown> = {};
  headers.forEach((header, index) => {
    const field = HEADER_ALIASES[header];
    if (field) record[field] = values[index];
  });
  return normalizeRow(record, rowNumber);
}

function normalizeRow(record: Record<string, unknown>, rowNumber: number): ProjectImportRow {
  return {
    rowNumber,
    projectNumber: stringValue(record.projectNumber),
    projectName: stringValue(record.projectName) ?? "",
    projectLeader: stringValue(record.projectLeader),
    projectCategory: stringValue(record.projectCategory),
    projectPhase: stringValue(record.projectPhase),
    projectMembers: splitMembers(stringValue(record.projectMembers)),
    subPhase: stringValue(record.subPhase),
    startDate: stringValue(record.startDate),
    endDate: stringValue(record.endDate),
    status: stringValue(record.status),
  };
}

function parseCSVLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const next = line[i + 1];

    if (char === '"' && inQuotes && next === '"') {
      current += '"';
      i++;
    } else if (char === '"') {
      inQuotes = !inQuotes;
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current);
  return result;
}

function splitMembers(value: string | undefined) {
  if (!value) return [];
  return Array.from(
    new Set(
      value
        .split(/[,，、;；]/)
        .map((member) => member.trim())
        .filter(Boolean),
    ),
  );
}

function stringValue(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const text = String(value).trim();
  return text || undefined;
}

function validateRow(row: ProjectImportRow, usersByName: Map<string, ExistingUserForImport>) {
  const errors: string[] = [];
  if (!row.projectName) errors.push("项目名称必填");
  if (row.projectLeader && !usersByName.has(row.projectLeader)) {
    errors.push(`项目负责人不存在：${row.projectLeader}`);
  }

  const missingMembers = row.projectMembers.filter((member) => !usersByName.has(member));
  if (missingMembers.length > 0) {
    errors.push(`项目人员不存在：${missingMembers.join("、")}`);
  }

  return errors;
}

function findProject(
  row: ProjectImportRow,
  projectsByCode: Map<string, ExistingProjectForImport>,
  projectsByName: Map<string, ExistingProjectForImport>,
) {
  if (row.projectNumber) {
    return projectsByCode.get(row.projectNumber);
  }
  return projectsByName.get(row.projectName);
}

function pendingProjectKey(row: ProjectImportRow) {
  return row.projectNumber ? `code:${row.projectNumber}` : `name:${row.projectName}`;
}

function phaseKey(projectId: string, phaseName: string) {
  return `${projectId}:${phaseName}`;
}

function importTupleKey(projectKey: string, phaseName: string | undefined, memberIds: string[]) {
  return `${projectKey}:${phaseName ?? ""}:${memberIds.slice().sort().join("|")}`;
}

function createBaseItem(row: ProjectImportRow) {
  return {
    ...row,
    projectMembers: [...row.projectMembers],
  };
}
