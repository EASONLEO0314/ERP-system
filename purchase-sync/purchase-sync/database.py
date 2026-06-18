import sqlite3
import json
import os
from datetime import datetime

DB_DIR = os.path.join(os.path.dirname(__file__), "data")
DB_PATH = os.path.join(DB_DIR, "purchase.db")


def init_db():
    os.makedirs(DB_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        CREATE TABLE IF NOT EXISTS approvals (
            id              INTEGER PRIMARY KEY AUTOINCREMENT,
            type            TEXT NOT NULL DEFAULT 'purchase',
            instance_id     TEXT UNIQUE NOT NULL,
            serial_number   TEXT,
            applicant_id    TEXT,
            applicant_name  TEXT,
            status          TEXT DEFAULT 'PENDING',
            form_data       TEXT,
            detail          TEXT,
            current_approver TEXT,
            created_at      INTEGER,
            synced_at       TEXT DEFAULT (datetime('now'))
        )
    """)
    # 兼容旧 purchase_approvals 表：迁移数据后删除
    try:
        old = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='purchase_approvals'"
        ).fetchone()
        if old:
            rows = conn.execute("SELECT * FROM purchase_approvals").fetchall()
            cols = [d[0] for d in conn.execute("PRAGMA table_info(purchase_approvals)")]
            for row in rows:
                d = dict(zip(cols, row))
                detail = json.dumps({
                    "expense_items": json.loads(d.get("expense_items", "[]") or "[]"),
                    "purchase_item": d.get("purchase_item"),
                    "quantity": d.get("quantity"),
                    "unit_price": d.get("unit_price"),
                    "total_amount": d.get("total_amount"),
                    "supplier": d.get("supplier"),
                    "purchase_reason": d.get("purchase_reason"),
                    "department": d.get("department"),
                }, ensure_ascii=False)
                conn.execute("""
                    INSERT OR REPLACE INTO approvals
                        (type, instance_id, serial_number, applicant_id, applicant_name,
                         status, form_data, detail, current_approver, created_at)
                    VALUES ('purchase', ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """, (
                    d.get("instance_id"), d.get("serial_number"),
                    d.get("applicant_id"), d.get("applicant_name"),
                    d.get("status"), d.get("form_data"),
                    detail, d.get("current_approver"), d.get("created_at"),
                ))
            conn.execute("DROP TABLE purchase_approvals")
            conn.commit()
    except Exception:
        pass
    conn.commit()
    conn.close()


def upsert_approval(approval_type, instance_id, serial_number,
                    applicant_id, applicant_name, status,
                    form_data, detail, current_approver, created_at):
    conn = sqlite3.connect(DB_PATH)
    conn.execute("""
        INSERT INTO approvals
            (type, instance_id, serial_number, applicant_id, applicant_name,
             status, form_data, detail, current_approver, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(instance_id) DO UPDATE SET
            type=excluded.type,
            serial_number=excluded.serial_number,
            applicant_name=excluded.applicant_name,
            status=excluded.status,
            form_data=excluded.form_data,
            detail=excluded.detail,
            current_approver=excluded.current_approver,
            synced_at=datetime('now')
    """, (
        approval_type, instance_id, serial_number,
        applicant_id, applicant_name, status,
        json.dumps(form_data, ensure_ascii=False),
        json.dumps(detail, ensure_ascii=False),
        current_approver, created_at,
    ))
    conn.commit()
    conn.close()


def list_approvals(approval_type=None, status=None, page=1, page_size=20):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    query = "SELECT * FROM approvals WHERE 1=1"
    params = []
    if approval_type:
        query += " AND type = ?"
        params.append(approval_type)
    if status:
        query += " AND status = ?"
        params.append(status)
    query += " ORDER BY created_at DESC LIMIT ? OFFSET ?"
    params.extend([page_size, (page - 1) * page_size])
    rows = conn.execute(query, params).fetchall()
    conn.close()
    return [dict(r) for r in rows]


def get_by_instance_id(instance_id):
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    row = conn.execute(
        "SELECT * FROM approvals WHERE instance_id = ?",
        (instance_id,)
    ).fetchone()
    conn.close()
    return dict(row) if row else None

def count_approvals(approval_type=None, status=None):
    conn = sqlite3.connect(DB_PATH)
    query = "SELECT COUNT(*) FROM approvals WHERE 1=1"
    params = []
    if approval_type:
        query += " AND type = ?"
        params.append(approval_type)
    if status:
        query += " AND status = ?"
        params.append(status)
    count = conn.execute(query, params).fetchone()[0]
    conn.close()
    return count
