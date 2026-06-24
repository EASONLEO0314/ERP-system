# SQLite to PostgreSQL Migration Runbook

## Background

This project currently uses SQLite for local development and the active Prisma schema:

```prisma
datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}
```

Stage 2B verified a PostgreSQL test migration successfully. The verified scope was the database foundation only:

- build PostgreSQL tables from a generated baseline SQL file;
- migrate data from SQLite to a PostgreSQL test database;
- convert SQLite `DateTime` values that are stored as milliseconds, seconds, or timestamp text;
- stream data through PostgreSQL `COPY ... FROM STDIN`;
- compare table counts after migration;
- smoke test key pages against the PostgreSQL test database.

Stage 2B did not perform Float precision changes, leave-balance model changes, foreign-key model optimization, or production database migration.

## Current State

- The application still uses SQLite by default.
- `prisma/schema.prisma` must remain `provider = "sqlite"` until the formal PostgreSQL switch is scheduled.
- The validated migration helpers are:
  - `prisma/postgres_migration_tools.py`
  - `prisma/postgres_migration_tools_test.py`
- The Stage 2B failure/baseline archive is currently:
  - `prisma/postgres_stage2b_failed/20260622180000_postgres_baseline/migration.sql`

## Safety Rules

- Do not directly modify the production database.
- Do not run a formal migration without a fresh SQLite backup.
- Use a dedicated PostgreSQL database for each rehearsal or formal cutover.
- Run row-count verification after every migration attempt.
- Run key page smoke tests before accepting a PostgreSQL migration.
- If any step fails, stop immediately and keep the failed database state for investigation.
- Do not combine PostgreSQL migration with Float precision governance.
- Do not combine PostgreSQL migration with leave-balance source-of-truth changes.
- Do not combine PostgreSQL migration with foreign-key model optimization.
- Do not delete fields or tables during the PostgreSQL foundation migration.

## Environment Preparation

Recommended PostgreSQL version: PostgreSQL 17.

Set the PostgreSQL target URL through an environment variable. Do not commit real passwords.

PowerShell example:

```powershell
$env:POSTGRES_DATABASE_URL="postgresql://postgres:<password>@localhost:5432/erp_migration?schema=public"
$env:SQLITE_DATABASE_URL="file:./erp.db"
```

The migration helper uses the `psql` command-line client. It resolves `psql` in this order:

1. `PSQL_PATH`, if set.
2. `psql` from `PATH`.

If PostgreSQL on Windows did not add `psql` to `PATH`, set:

```powershell
$env:PSQL_PATH="C:\Path\To\PostgreSQL\bin\psql.exe"
```

The tool does not depend on Windows temporary CSV files and supports Chinese paths because data is streamed to `psql` through standard input.

## Backup SQLite

Before every rehearsal or formal migration, copy the SQLite database and its sidecar files if they exist.

PowerShell example:

```powershell
$stamp = Get-Date -Format "yyyyMMddHHmmss"
Copy-Item -LiteralPath "prisma\erp.db" -Destination "prisma\erp.db.$stamp.bak"
Copy-Item -LiteralPath "prisma\erp.db-wal" -Destination "prisma\erp.db-wal.$stamp.bak" -ErrorAction SilentlyContinue
Copy-Item -LiteralPath "prisma\erp.db-shm" -Destination "prisma\erp.db-shm.$stamp.bak" -ErrorAction SilentlyContinue
```

Do not overwrite existing backups.

## Prepare PostgreSQL Test Database

Use a dedicated test database, for example `erp_migration`.

PowerShell example using `psql`:

```powershell
psql -U postgres -h localhost -p 5432 -d postgres -c "CREATE DATABASE erp_migration;"
```

For repeated rehearsals, rebuild only the test schema:

```powershell
psql "$env:POSTGRES_DATABASE_URL" -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public; GRANT ALL ON SCHEMA public TO public;"
```

Only run this against a disposable test database.

## Generate And Run Baseline SQL

Because the historical migrations contain SQLite-specific SQL, do not replay the old SQLite migration files directly against PostgreSQL.

For a rehearsal, generate a PostgreSQL baseline SQL from the current Prisma schema in a temporary copy where only the provider is changed to `postgresql`. Keep the real `schema.prisma` as SQLite.

One safe approach:

```powershell
$src = Get-Content -LiteralPath "prisma\schema.prisma" -Raw
$pg = $src -replace 'provider\s*=\s*"sqlite"', 'provider = "postgresql"'
$tmp = Join-Path $env:TEMP "erp-postgres-baseline.schema.prisma"
Set-Content -LiteralPath $tmp -Value $pg -Encoding UTF8
npx prisma migrate diff --from-empty --to-schema-datamodel $tmp --script > postgres-baseline.sql
Remove-Item -LiteralPath $tmp -Force
```

Apply the baseline to the dedicated PostgreSQL test database:

```powershell
psql "$env:POSTGRES_DATABASE_URL" -v ON_ERROR_STOP=1 -f postgres-baseline.sql
```

Confirm the expected table count before loading data:

```powershell
psql "$env:POSTGRES_DATABASE_URL" -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE';"
```

Stage 2B built 39 tables.

## Run SQLite To PostgreSQL Data Migration

Run the migration helper after the PostgreSQL baseline tables exist:

```powershell
python prisma\postgres_migration_tools.py migrate
```

The helper reads:

- `SQLITE_DATABASE_URL`, defaulting to `file:./erp.db`;
- `POSTGRES_DATABASE_URL`, required;
- `PSQL_PATH`, optional.

Important implementation notes:

- Rows are loaded with `COPY ... FROM STDIN`, so the process does not pass local CSV file paths to `psql`.
- `DateTime` columns are identified from Prisma schema metadata.
- Millisecond timestamps, second timestamps, and ISO-like strings are converted to PostgreSQL-compatible timestamp strings.
- Invalid `DateTime` values raise an error containing the table name, column name, and original value.
- Normal numeric fields are not converted as dates.

## Verify Row Counts

Run:

```powershell
python prisma\postgres_migration_tools.py verify-counts
```

The verification must pass for all tables. At minimum, confirm:

- `User`
- `Project`
- `ProjectMember`
- `DailyReport`
- `DailyReportItem`
- `Department`
- `WorkStatus`
- `JobLevel`
- `PermissionTemplate`
- `PermissionRule`
- `LeaveBalance`
- `LeaveGrantRecord`
- `LeaveUsageRecord`
- `SalaryRuleConfig`
- `SalaryRecordSnapshot`
- `FeishuApprovalProcessRecord`
- `AuditLog`

Run lightweight business aggregate checks:

```powershell
python prisma\postgres_migration_tools.py business-checks
```

Compare the output against the Stage 2B rehearsal record or a fresh SQLite-side report.

## Smoke Test Key Pages

For a PostgreSQL test run, temporarily start the app with the PostgreSQL test URL. Do not commit this environment change.

```powershell
$env:DATABASE_URL=$env:POSTGRES_DATABASE_URL
npm run dev
```

Smoke test:

- login page;
- user management;
- project management;
- daily report form;
- team management;
- annual leave / attendance management;
- salary calculator;
- approval center;
- analytics dashboard.

Stop the dev server after smoke testing. Restore local development to SQLite:

```powershell
$env:DATABASE_URL="file:./erp.db"
npx prisma generate
npx prisma validate
```

## Failure Handling

If any command fails:

1. Stop immediately.
2. Do not continue to later migration steps.
3. Preserve the failed PostgreSQL database or dump it for diagnosis.
4. Record the failing command, error message, table, and row context if available.
5. Do not make modeling changes to work around a migration failure.
6. Restore the app to SQLite by setting `DATABASE_URL=file:./erp.db`.
7. Regenerate Prisma Client if the provider was temporarily changed.

## Rollback To SQLite

Rollback is configuration-based while production still runs SQLite:

```powershell
$env:DATABASE_URL="file:./erp.db"
npx prisma generate
npx prisma validate
```

For a formal cutover, rollback requires:

- the fresh SQLite backup taken immediately before migration;
- the previous `.env` value;
- confirmation that no writes were accepted only in PostgreSQL after the failed cutover;
- a stop-the-world maintenance window if users can write data.

## Known Issues And Notes

- Historical Prisma migrations are SQLite-specific and should not be replayed directly on PostgreSQL.
- The baseline SQL should be regenerated from the exact schema version being migrated.
- The Stage 2B migration succeeded with empty business-rule, salary-rule, and leave-balance tables where the SQLite source was also empty.
- `prisma/postgres_stage2b_failed/` is an archive of the failed Stage 2B baseline context. It should not be used as the permanent baseline source for formal migration unless it is intentionally reviewed and copied into a controlled migration artifact.
- The helper intentionally does not change model definitions, precision types, leave-balance logic, or foreign keys.

## Required Verification Commands

Before accepting a migration tool or runbook change:

```powershell
python -m unittest prisma.postgres_migration_tools_test
npx prisma validate
npx tsc --noEmit
npm run lint
npm run build
```
