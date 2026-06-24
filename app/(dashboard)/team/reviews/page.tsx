import { redirect } from "next/navigation";
import { PermissionLevel, PermissionResource, SystemRole } from "@prisma/client";
import { AppHeader } from "@/components/app-header";
import { HoursReviewPanel } from "@/components/team/hours-review-panel";
import { getSessionUser } from "@/lib/auth";
import {
  getMonthlySummaries,
  getWeeklyReviews,
  getWeeklyWorkHourOverrides,
} from "@/lib/actions/hours-reviews";
import { formatDate, getMonthKey, getWeekRange } from "@/lib/dates";
import { hasPermission } from "@/lib/permission-service";

export default async function TeamReviewsPage() {
  const user = await getSessionUser();

  if (!user) {
    redirect("/login");
  }

  const canViewTeam = await hasPermission(user, PermissionResource.TEAM, PermissionLevel.READ);
  const canViewAnalytics = await hasPermission(
    user,
    PermissionResource.ANALYTICS,
    PermissionLevel.READ,
  );
  const canManageWeeklyHours =
    user.role === SystemRole.SUPER_ADMIN ||
    (await hasPermission(user, PermissionResource.USER, PermissionLevel.MANAGE));

  if (
    !canViewTeam &&
    !canViewAnalytics &&
    user.role !== SystemRole.LEADER &&
    user.role !== SystemRole.SUPER_ADMIN
  ) {
    redirect("/");
  }

  const { start } = getWeekRange();
  const weekStart = formatDate(start);
  const month = getMonthKey();

  const [weeklyReviews, monthlySummaries, weeklyHourOverrides] = await Promise.all([
    getWeeklyReviews(weekStart),
    getMonthlySummaries(month),
    canManageWeeklyHours ? getWeeklyWorkHourOverrides(weekStart) : Promise.resolve([]),
  ]);

  return (
    <>
      <AppHeader
        title="工时确认"
        description="确认团队成员周工时与月度总结"
      />
      <HoursReviewPanel
        initialWeeklyReviews={weeklyReviews}
        initialMonthlySummaries={monthlySummaries}
        initialWeeklyHourOverrides={weeklyHourOverrides}
        canManageWeeklyHours={canManageWeeklyHours}
        defaultWeekStart={weekStart}
        defaultMonth={month}
      />
    </>
  );
}
