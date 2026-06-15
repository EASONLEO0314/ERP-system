"use server";

import { requireSessionUser } from "@/lib/auth";
import {
  assertCanViewCompanyAnalytics,
  assertCanViewScopedAnalytics,
} from "@/lib/permissions";
import {
  getAnalyticsSummary,
  getFilterOptions,
  getFilteredReports,
  getTeamAnalyticsSummary,
  type ReportFilter,
} from "@/lib/reports-aggregation";

export async function getAnalyticsData(filter: ReportFilter) {
  const user = await requireSessionUser();
  await assertCanViewScopedAnalytics(user);

  const [summary, reports, options, teamSummary] = await Promise.all([
    getAnalyticsSummary(user, filter),
    getFilteredReports(user, filter),
    getFilterOptions(user),
    getTeamAnalyticsSummary(user, filter),
  ]);

  return { summary, reports, options, teamSummary };
}

export async function getCompanyAnalyticsData(filter: ReportFilter) {
  const user = await requireSessionUser();
  await assertCanViewCompanyAnalytics(user);
  return getAnalyticsData(filter);
}
