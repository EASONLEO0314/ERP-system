import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export const PROJECT_MANAGEMENT_SOURCE_FILE = resolve(
  process.cwd(),
  "prisma/data/project-management-projects.csv",
);

export type ProjectManagementSourceProject = {
  code?: string;
  name: string;
  leaderName: string;
  categoryName: string;
  phases: string[];
  members: string[];
  startDate?: string;
  endDate?: string;
  status?: string;
};

export type ProjectManagementSource = {
  projectNames: string[];
  categoryNames: string[];
  projects: ProjectManagementSourceProject[];
};

export function loadProjectManagementSource(): ProjectManagementSource | null {
  if (!existsSync(PROJECT_MANAGEMENT_SOURCE_FILE)) return null;
  return parseProjectManagementCsv(readFileSync(PROJECT_MANAGEMENT_SOURCE_FILE, "utf8"));
}

export function buildProjectManagementScope(source: ProjectManagementSource | null) {
  return {
    projectNameIn: source?.projectNames ?? [],
    categoryNameIn: source?.categoryNames ?? [],
  };
}

export function parseProjectManagementCsv(csvText: string): ProjectManagementSource {
  const lines = csvText
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim());

  if (lines.length < 2) {
    return { projectNames: [], categoryNames: [], projects: [] };
  }

  const headers = parseCsvLine(lines[0]).map(normalizeHeader);
  const projectsByName = new Map<string, ProjectManagementSourceProject>();
  const categoryNames = new Set<string>();

  for (const line of lines.slice(1)) {
    const values = parseCsvLine(line);
    const row = rowFromValues(headers, values);
    if (!row.name) continue;

    let project = projectsByName.get(row.name);
    if (!project) {
      project = {
        code: row.code,
        name: row.name,
        leaderName: row.leaderName,
        categoryName: row.categoryName,
        phases: [],
        members: [],
        startDate: row.startDate,
        endDate: row.endDate,
        status: row.status,
      };
      projectsByName.set(row.name, project);
    }

    if (!project.code && row.code) project.code = row.code;
    if (!project.leaderName && row.leaderName) project.leaderName = row.leaderName;
    if (!project.categoryName && row.categoryName) project.categoryName = row.categoryName;
    if (!project.startDate && row.startDate) project.startDate = row.startDate;
    if (!project.endDate && row.endDate) project.endDate = row.endDate;
    if (!project.status && row.status) project.status = row.status;

    if (row.categoryName) categoryNames.add(row.categoryName);
    if (row.phase && !project.phases.includes(row.phase)) project.phases.push(row.phase);
    for (const member of [row.leaderName, ...row.members].filter(Boolean)) {
      if (!project.members.includes(member)) project.members.push(member);
    }
  }

  const projects = Array.from(projectsByName.values()).sort((a, b) =>
    a.name.localeCompare(b.name, "zh-Hans-CN"),
  );

  return {
    projectNames: projects.map((project) => project.name),
    categoryNames: Array.from(categoryNames).sort((a, b) => a.localeCompare(b, "zh-Hans-CN")),
    projects,
  };
}

function rowFromValues(headers: string[], values: string[]) {
  const value = (header: string) => {
    const index = headers.indexOf(normalizeHeader(header));
    return index >= 0 ? stringValue(values[index]) : undefined;
  };

  return {
    code: value("项目编号"),
    name: value("项目名称（汇总表）") ?? value("项目名称") ?? "",
    leaderName: value("项目负责人") ?? "",
    categoryName: value("项目分类") ?? "",
    phase: value("项目阶段"),
    members: splitMembers(value("项目人员")),
    startDate: value("开始日期"),
    endDate: value("结束日期"),
    status: value("状态"),
  };
}

function parseCsvLine(line: string): string[] {
  const values: string[] = [];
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
      values.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  values.push(current);
  return values;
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

function normalizeHeader(header: string) {
  return header.trim().replace(/\s+/g, "");
}

function stringValue(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  const text = String(value).trim();
  return text || undefined;
}
