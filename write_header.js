const fs = require('fs');
const path = require('path');

const filepath = path.join(__dirname, 'components/projects/project-manager.tsx');

// The original file content (1343 lines with proper Chinese)
// I'll reconstruct it from the original content captured in the conversation

const originalContent = `"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useState, useTransition } from "react";
import { MilestoneStatus, PhaseStatus, ProjectStatus, SystemRole } from "@prisma/client";
import { toast } from "sonner";
import {
  addProjectMemberNote,
  createProject,
  updateProject,
  updateProjectInsights,
  updateProjectPhase,
  type ProjectDetailData,
  type ProjectListFilter,
} from "@/lib/actions/projects";
import {
  createMilestone,
  deleteMilestone,
  updateMilestone,
} from "@/lib/actions/milestones";
import { generateProjectBrief } from "@/lib/actions/ai";
import {
  PHASE_STATUS_LABELS,
  PROJECT_STATUS_LABELS,
} from "@/lib/config";
import { formatDate } from "@/lib/dates";
import { isLateSubmission } from "@/lib/report-dates";
import { setSelectValue, buildSelectItems } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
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
import { Textarea } from "@/components/ui/textarea";
import { AiInsightCard } from "@/components/insights/ai-insight-card";
import { WeeklyPlanPanel } from "@/components/projects/weekly-plan-panel";
import { ProjectDetailNav } from "@/components/projects/project-detail-nav";
import { ProjectEditDialog } from "@/components/projects/project-edit-dialog";
import { getProjectSubNav } from "@/lib/contextual-nav";
import type { ProjectHealthResult } from "@/lib/insights/project-health";

type LeaderOption = { id: string; name: string; username: string };
type CategoryOption = { id: string; name: string; templateKey: string };
type CustomerOption = { id: string; name: string };
type ProjectRoleOption = { id: string; name: string };

type ProjectRow = {
  id: string;
  name: string;
  code: string | null;
  status: ProjectStatus;
  category: { id: string; name: string };
  leader: { id: string; name: string };
  description: string | null;
  _count: { members: number; phases: number; reportItems: number };
};

type ProjectListProps = {
  projects: ProjectRow[];
  total?: number;
  page?: number;
  pageSize?: number;
  systemRole: SystemRole;
  leaders: LeaderOption[];
  categories: CategoryOption[];
  customers: CustomerOption[];
  initialFilters: ProjectListFilter;
};
`;

// Write just the header for now to test
fs.writeFileSync(filepath, originalContent, 'utf-8');
console.log('Wrote header, lines:', originalContent.split('\n').length);
