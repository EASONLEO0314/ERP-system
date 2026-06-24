import unittest
import os
import sys
import tempfile
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parent))

from postgres_migration_tools import (
    MIGRATION_TABLE_ORDER,
    build_copy_stdin_script,
    normalize_row,
    normalize_value,
    parse_postgres_url,
    parse_prisma_datetime_fields,
    quote_ident,
    resolve_psql_executable,
    sqlite_file_url_to_path,
)


class PostgresMigrationToolsTest(unittest.TestCase):
    def test_sqlite_file_url_resolves_relative_to_prisma_dir(self):
        root = Path("C:/workspace/app")

        self.assertEqual(
            sqlite_file_url_to_path("file:./erp.db", root),
            root / "prisma" / "erp.db",
        )

    def test_parse_postgres_url_for_psql(self):
        parsed = parse_postgres_url(
            "postgresql://postgres:secret@localhost:5432/erp_migration?schema=public"
        )

        self.assertEqual(parsed.host, "localhost")
        self.assertEqual(parsed.port, "5432")
        self.assertEqual(parsed.user, "postgres")
        self.assertEqual(parsed.password, "secret")
        self.assertEqual(parsed.database, "erp_migration")
        self.assertEqual(parsed.schema, "public")

    def test_quote_ident_escapes_double_quotes(self):
        self.assertEqual(quote_ident('A"B'), '"A""B"')

    def test_table_order_includes_core_tables_after_dependencies(self):
        self.assertLess(MIGRATION_TABLE_ORDER.index("User"), MIGRATION_TABLE_ORDER.index("Project"))
        self.assertLess(MIGRATION_TABLE_ORDER.index("Project"), MIGRATION_TABLE_ORDER.index("DailyReportItem"))
        self.assertLess(MIGRATION_TABLE_ORDER.index("PermissionTemplate"), MIGRATION_TABLE_ORDER.index("PermissionRule"))
        self.assertLess(MIGRATION_TABLE_ORDER.index("User"), MIGRATION_TABLE_ORDER.index("MonthlySummary"))

    def test_build_copy_stdin_script_uses_no_file_path(self):
        script = build_copy_stdin_script(
            "User",
            ["id", 'na"me', "note"],
            [
                ["u1", "张三,研发", None],
                ["u2", "line\nbreak", "text"],
            ],
        )

        self.assertIn('COPY "User" ("id", "na""me", "note") FROM STDIN WITH (FORMAT csv, NULL \'\\N\');', script)
        self.assertIn('"张三,研发",\\N', script)
        self.assertIn('"line\nbreak",text', script)
        self.assertTrue(script.endswith("\\.\n"))
        self.assertNotIn("FROM '", script)
        self.assertNotIn("TEMP", script.upper())

    def test_resolve_psql_executable_uses_env_path(self):
        with tempfile.TemporaryDirectory() as temp_dir:
            fake_psql = Path(temp_dir) / "psql.exe"
            fake_psql.write_text("", encoding="utf-8")

            with patch.dict(os.environ, {"PSQL_PATH": str(fake_psql)}, clear=False):
                self.assertEqual(resolve_psql_executable(), str(fake_psql))

    def test_resolve_psql_executable_does_not_require_local_install_path(self):
        with patch.dict(os.environ, {}, clear=True), patch("postgres_migration_tools.shutil.which", return_value=None):
            with self.assertRaisesRegex(FileNotFoundError, "PATH or set PSQL_PATH"):
                resolve_psql_executable()

    def test_parse_prisma_datetime_fields(self):
        schema = """
model PermissionTemplate {
  id        String   @id
  updatedAt DateTime
}

model User {
  id        String   @id
  name      String
  createdAt DateTime @default(now())
  deletedAt DateTime?
}
"""

        self.assertEqual(
            parse_prisma_datetime_fields(schema),
            {
                "PermissionTemplate": {"updatedAt"},
                "User": {"createdAt", "deletedAt"},
            },
        )

    def test_normalize_datetime_millisecond_timestamp(self):
        result = normalize_value(
            1781076978904,
            table="PermissionTemplate",
            column="updatedAt",
            datetime_fields={"PermissionTemplate": {"updatedAt"}},
        )

        self.assertRegex(result, r"^2026-")

    def test_normalize_datetime_second_timestamp(self):
        result = normalize_value(
            "1718000000",
            table="User",
            column="createdAt",
            datetime_fields={"User": {"createdAt"}},
        )

        self.assertEqual(result, "2024-06-10 06:13:20.000")

    def test_normalize_datetime_iso_string(self):
        result = normalize_value(
            "2026-06-22T10:20:30.123Z",
            table="DailyReport",
            column="submittedAt",
            datetime_fields={"DailyReport": {"submittedAt"}},
        )

        self.assertEqual(result, "2026-06-22 10:20:30.123")

    def test_normalize_datetime_invalid_value_names_table_and_column(self):
        with self.assertRaisesRegex(ValueError, r"PermissionTemplate\.updatedAt.*not-a-date"):
            normalize_value(
                "not-a-date",
                table="PermissionTemplate",
                column="updatedAt",
                datetime_fields={"PermissionTemplate": {"updatedAt"}},
            )

    def test_normalize_row_does_not_convert_plain_numeric_field(self):
        row = normalize_row(
            table="DailyReportItem",
            columns=["id", "hours"],
            row=["item-1", 1781076978904],
            datetime_fields={"DailyReportItem": set()},
        )

        self.assertEqual(row, ["item-1", 1781076978904])


if __name__ == "__main__":
    unittest.main()
