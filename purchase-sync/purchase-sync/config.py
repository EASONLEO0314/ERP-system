import os
from pathlib import Path


def _load_env_file(path):
    if not path.exists():
        return
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        key = key.strip()
        value = value.strip().strip('"').strip("'")
        if key:
            os.environ.setdefault(key, value)


def _load_env_files():
    current = Path(__file__).resolve()
    candidates = [current.parent / ".env"]
    candidates.extend(parent / ".env" for parent in current.parents)
    for path in candidates:
        _load_env_file(path)


_load_env_files()

FEISHU_APP_ID = os.getenv("FEISHU_APP_ID", "")
FEISHU_APP_SECRET = os.getenv("FEISHU_APP_SECRET", "")
PURCHASE_APPROVAL_CODE = os.getenv("PURCHASE_APPROVAL_CODE", "BDCD4F8A-A214-455A-A272-712AC8B67FD0")
OVERTIME_APPROVAL_CODE = os.getenv("OVERTIME_APPROVAL_CODE", "")


def has_feishu_credentials():
    return bool(FEISHU_APP_ID and FEISHU_APP_SECRET)
