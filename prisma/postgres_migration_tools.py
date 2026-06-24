import argparse
import csv
import io
import json
import os
import sqlite3
import subprocess
import re
import shutil
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse


ROOT_DIR = Path(__file__).resolve().parents[1]
PSQL_PATH_ENV = "PSQL_PATH"

MIGRATION_TABLE_ORDER = [
    "JobLevel",
    "WorkStatus",
    "ProjectCategory",
    "ProjectRole",
    "PhaseTemplate",
    "PermissionTemplate",
    "UserCategory",
    "AnnualLeaveRuleConfig",
    "Department",
    "User",
    "Customer",
    "Project",
    "ProjectRoleCategory",
    "ProjectRolePermissionTemplate",
    "ProjectMember",
    "ProjectMemberNote",
    "ProjectPhase",
    "Milestone",
    "DailyReport",
    "DailyReportItem",
    "WeeklyPlan",
    "WeeklyPlanItem",
    "WeeklyPlanMemberOverride",
    "MonthlySummary",
    "WeeklyHoursReview",
    "LeaveBalance",
    "LeaveGrantRecord",
    "LeaveUsageRecord",
    "SickLeaveRuleTemplate",
    "SickLeaveRuleSegment",
    "SalaryRuleConfig",
    "EmployeePayRule",
    "SalaryRecordSnapshot",
    "PermissionRule",
    "PermissionTemplateMember",
    "ProjectCategoryBusinessRule",
    "UserCategoryBusinessRule",
    "FeishuApprovalProcessRecord",
    "AuditLog",
]

CORE_TABLES = [
    "User",
    "Project",
    "ProjectMember",
    "DailyReport",
    "DailyReportItem",
    "Department",
    "Customer",
    "LeaveBalance",
    "LeaveGrantRecord",
    "LeaveUsageRecord",
    "SalaryRuleConfig",
    "SalaryRecordSnapshot",
    "PermissionTemplate",
    "PermissionRule",
    "FeishuApprovalProcessRecord",
    "AuditLog",
]


@dataclass(frozen=True)
class PostgresUrl:
    host: str
    port: str
    user: str
    password: str
    database: str
    schema: str


def sqlite_file_url_to_path(url: str, root_dir: Path = ROOT_DIR) -> Path:
    if not url.startswith("file:"):
        raise ValueError("SQLite URL must start with file:")
    raw_path = url.removeprefix("file:")
    path = Path(raw_path)
    if path.is_absolute():
        return path
    return root_dir / "prisma" / path


def parse_postgres_url(url: str) -> PostgresUrl:
    parsed = urlparse(url)
    if parsed.scheme not in {"postgresql", "postgres"}:
        raise ValueError("PostgreSQL URL must start with postgresql:// or postgres://")
    query = parse_qs(parsed.query)
    return PostgresUrl(
        host=parsed.hostname or "localhost",
        port=str(parsed.port or 5432),
        user=unquote(parsed.username or ""),
        password=unquote(parsed.password or ""),
        database=(parsed.path or "/").lstrip("/"),
        schema=query.get("schema", ["public"])[0],
    )


def quote_ident(value: str) -> str:
    return '"' + value.replace('"', '""') + '"'


def sqlite_tables(conn: sqlite3.Connection) -> list[str]:
    rows = conn.execute(
        "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    ).fetchall()
    return [row[0] for row in rows if row[0] != "_prisma_migrations"]


def postgres_table_names(pg_url: PostgresUrl) -> list[str]:
    sql = (
        "COPY (SELECT table_name FROM information_schema.tables "
        "WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name) TO STDOUT;"
    )
    result = run_psql(pg_url, sql, capture=True)
    return [line.strip() for line in result.stdout.splitlines() if line.strip()]


def table_columns(conn: sqlite3.Connection, table: str) -> list[str]:
    return [row[1] for row in conn.execute(f"PRAGMA table_info({quote_ident(table)})").fetchall()]


def table_count_sqlite(conn: sqlite3.Connection, table: str) -> int:
    return int(conn.execute(f"SELECT COUNT(*) FROM {quote_ident(table)}").fetchone()[0])


def parse_prisma_datetime_fields(source: str) -> dict[str, set[str]]:
    model_pattern = re.compile(r"model\s+(\w+)\s*\{([\s\S]*?)\n\}", re.MULTILINE)
    datetime_fields: dict[str, set[str]] = {}
    for model_name, body in model_pattern.findall(source):
        fields = set()
        for raw_line in body.splitlines():
            line = raw_line.strip()
            if not line or line.startswith("//") or line.startswith("@@"):
                continue
            match = re.match(r"^(\w+)\s+([^\s]+)", line)
            if match and match.group(2).replace("?", "") == "DateTime":
                fields.add(match.group(1))
        if fields:
            datetime_fields[model_name] = fields
    return datetime_fields


def load_datetime_fields() -> dict[str, set[str]]:
    return parse_prisma_datetime_fields((ROOT_DIR / "prisma" / "schema.prisma").read_text(encoding="utf-8"))


def resolve_psql_executable() -> str:
    configured = os.environ.get(PSQL_PATH_ENV)
    if configured:
        psql_path = Path(configured)
        if psql_path.exists():
            return str(psql_path)
        raise FileNotFoundError(f"{PSQL_PATH_ENV} points to a missing psql executable: {psql_path}")

    found = shutil.which("psql")
    if found:
        return found

    raise FileNotFoundError(f"psql not found. Add it to PATH or set {PSQL_PATH_ENV}.")


def run_psql(pg_url: PostgresUrl, sql: str, capture: bool = False) -> subprocess.CompletedProcess:
    env = os.environ.copy()
    env["PGPASSWORD"] = pg_url.password
    args = [
        resolve_psql_executable(),
        "-h",
        pg_url.host,
        "-p",
        pg_url.port,
        "-U",
        pg_url.user,
        "-d",
        pg_url.database,
        "-v",
        "ON_ERROR_STOP=1",
        "-q",
    ]
    return subprocess.run(
        args,
        input=sql,
        text=True,
        encoding="utf-8",
        env=env,
        check=True,
        capture_output=capture,
    )


def format_datetime(value: datetime) -> str:
    if value.tzinfo is not None:
        value = value.astimezone(timezone.utc).replace(tzinfo=None)
    return value.isoformat(timespec="milliseconds", sep=" ")


def normalize_datetime_value(value, table: str, column: str) -> str:
    # Prisma stores DateTime in SQLite as either text or numeric timestamps depending on
    # when/how the row was written. PostgreSQL timestamp columns need a real timestamp
    # string, so conversion is based on Prisma DateTime metadata, never on field names alone.
    if isinstance(value, (int, float)):
        timestamp = float(value)
    elif isinstance(value, str):
        stripped = value.strip()
        if stripped == "":
            return r"\N"
        if re.fullmatch(r"-?\d+(\.\d+)?", stripped):
            timestamp = float(stripped)
        else:
            candidate = stripped.replace("Z", "+00:00")
            try:
                return format_datetime(datetime.fromisoformat(candidate))
            except ValueError as error:
                raise ValueError(f"Invalid DateTime value in {table}.{column}: {value}") from error
    else:
        raise ValueError(f"Invalid DateTime value in {table}.{column}: {value}")

    if abs(timestamp) >= 100_000_000_000:
        timestamp = timestamp / 1000
    try:
        return format_datetime(datetime.fromtimestamp(timestamp, tz=timezone.utc))
    except (OverflowError, OSError, ValueError) as error:
        raise ValueError(f"Invalid DateTime value in {table}.{column}: {value}") from error


def normalize_value(value, table: str | None = None, column: str | None = None, datetime_fields=None):
    if value is None:
        return r"\N"
    if table and column and datetime_fields and column in datetime_fields.get(table, set()):
        return normalize_datetime_value(value, table, column)
    if isinstance(value, bytes):
        return value.decode("utf-8")
    return value


def normalize_row(table: str, columns: list[str], row, datetime_fields) -> list:
    return [
        normalize_value(value, table=table, column=column, datetime_fields=datetime_fields)
        for column, value in zip(columns, row)
    ]


def build_copy_stdin_script(table: str, columns: list[str], rows) -> str:
    buffer = io.StringIO()
    column_sql = ", ".join(quote_ident(column) for column in columns)
    # Stream rows through COPY FROM STDIN instead of psql \copy from a temp file.
    # This avoids Windows temp-path and Chinese-username path issues during migration.
    buffer.write(
        f"COPY {quote_ident(table)} ({column_sql}) FROM STDIN WITH (FORMAT csv, NULL '\\N');\n"
    )
    writer = csv.writer(buffer, lineterminator="\n")
    for row in rows:
        writer.writerow([normalize_value(value) for value in row])
    buffer.write("\\.\n")
    return buffer.getvalue()


def copy_table(conn: sqlite3.Connection, pg_url: PostgresUrl, table: str, datetime_fields) -> int:
    columns = table_columns(conn, table)
    count = table_count_sqlite(conn, table)
    if count == 0:
        return 0

    cursor = conn.execute(f"SELECT {', '.join(quote_ident(c) for c in columns)} FROM {quote_ident(table)}")
    rows = (normalize_row(table, columns, row, datetime_fields) for row in cursor)
    run_psql(pg_url, build_copy_stdin_script(table, columns, rows))

    return count


def migrate(sqlite_url: str, postgres_url: str) -> dict[str, int]:
    sqlite_path = sqlite_file_url_to_path(sqlite_url)
    pg_url = parse_postgres_url(postgres_url)
    datetime_fields = load_datetime_fields()
    conn = sqlite3.connect(sqlite_path)
    try:
        source_tables = set(sqlite_tables(conn))
        target_tables = set(postgres_table_names(pg_url))
        missing_in_target = sorted(source_tables - target_tables)
        if missing_in_target:
            raise RuntimeError(f"PostgreSQL is missing tables: {missing_in_target}")

        copied = {}
        for table in MIGRATION_TABLE_ORDER:
            if table in source_tables:
                copied[table] = copy_table(conn, pg_url, table, datetime_fields)
        remaining = sorted(source_tables - set(copied))
        if remaining:
            raise RuntimeError(f"Tables not covered by migration order: {remaining}")
        return copied
    finally:
        conn.close()


def verify_counts(sqlite_url: str, postgres_url: str) -> dict[str, dict[str, int | str]]:
    sqlite_path = sqlite_file_url_to_path(sqlite_url)
    pg_url = parse_postgres_url(postgres_url)
    conn = sqlite3.connect(sqlite_path)
    try:
        results = {}
        for table in sqlite_tables(conn):
            sqlite_count = table_count_sqlite(conn, table)
            sql = f"COPY (SELECT COUNT(*)::text FROM {quote_ident(table)}) TO STDOUT;"
            pg_result = run_psql(pg_url, sql, capture=True)
            postgres_count = int(pg_result.stdout.strip())
            status = "pass" if sqlite_count == postgres_count else "fail"
            results[table] = {
                "sqlite": sqlite_count,
                "postgres": postgres_count,
                "status": status,
            }
        return results
    finally:
        conn.close()


def business_checks(postgres_url: str) -> dict[str, object]:
    pg_url = parse_postgres_url(postgres_url)
    checks = {}
    queries = {
        "weekly_hours_by_user_rows": 'SELECT COUNT(*)::text FROM (SELECT d."userId", SUM(i."hours") FROM "DailyReport" d JOIN "DailyReportItem" i ON i."reportId"=d."id" GROUP BY d."userId") x',
        "project_hours_rows": 'SELECT COUNT(*)::text FROM (SELECT "projectId", SUM("hours") FROM "DailyReportItem" GROUP BY "projectId") x',
        "project_member_projects": 'SELECT COUNT(*)::text FROM (SELECT "projectId", COUNT(*) FROM "ProjectMember" GROUP BY "projectId") x',
        "leave_usage_rows": 'SELECT COUNT(*)::text FROM "LeaveUsageRecord"',
        "permission_rule_rows": 'SELECT COUNT(*)::text FROM "PermissionRule"',
    }
    for name, query in queries.items():
        result = run_psql(pg_url, f"COPY ({query}) TO STDOUT;", capture=True)
        checks[name] = int(result.stdout.strip() or "0")
    return checks


def main() -> int:
    parser = argparse.ArgumentParser(description="SQLite to PostgreSQL migration helper")
    parser.add_argument("command", choices=["migrate", "verify-counts", "business-checks"])
    parser.add_argument("--sqlite-url", default=os.environ.get("SQLITE_DATABASE_URL", "file:./erp.db"))
    parser.add_argument("--postgres-url", default=os.environ.get("POSTGRES_DATABASE_URL"))
    args = parser.parse_args()

    if not args.postgres_url:
        raise SystemExit("POSTGRES_DATABASE_URL or --postgres-url is required")

    if args.command == "migrate":
        result = migrate(args.sqlite_url, args.postgres_url)
    elif args.command == "verify-counts":
        result = verify_counts(args.sqlite_url, args.postgres_url)
        failed = [table for table, data in result.items() if data["status"] != "pass"]
        if failed:
            print(json.dumps(result, indent=2, ensure_ascii=False))
            raise SystemExit(f"Count verification failed for: {failed}")
    else:
        result = business_checks(args.postgres_url)

    print(json.dumps(result, indent=2, ensure_ascii=False, default=str))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
