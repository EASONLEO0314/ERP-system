import { EmployeePayMode, EmployeeType } from "@prisma/client";

export function getDefaultEmployeePayRule() {
  return {
    employeeType: EmployeeType.FULL_TIME,
    payMode: EmployeePayMode.FULL_TIME_DAILY_8H,
    standardDailyHours: 8,
    standardWeeklyHours: 40,
    enabled: true,
    note: "未配置员工规则时，系统默认按全职固定 8 小时计薪。",
  };
}
