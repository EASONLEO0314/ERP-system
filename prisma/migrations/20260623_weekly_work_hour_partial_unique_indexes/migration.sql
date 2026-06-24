CREATE UNIQUE INDEX IF NOT EXISTS "WeeklyWorkHourOverride_global_weekStart_key"
  ON "WeeklyWorkHourOverride" ("weekStart")
  WHERE "scope" = 'GLOBAL';

CREATE UNIQUE INDEX IF NOT EXISTS "WeeklyWorkHourOverride_user_weekStart_key"
  ON "WeeklyWorkHourOverride" ("userId", "weekStart")
  WHERE "scope" = 'USER';
