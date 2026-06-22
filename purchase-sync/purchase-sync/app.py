from fastapi import FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware
from apscheduler.schedulers.background import BackgroundScheduler
import threading

from database import init_db, list_approvals, get_by_instance_id, count_approvals
from sync import sync_all

app = FastAPI(title="审批同步服务")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:3001", "http://localhost:3002", "http://39.105.105.248"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def startup():
    init_db()
    print("[DB] SQLite 初始化完成")

    scheduler = BackgroundScheduler()
    scheduler.add_job(sync_all, "interval", seconds=30)
    scheduler.start()
    # 后台同步，不阻塞服务启动
    t = threading.Thread(target=sync_all, daemon=True)
    t.start()
    print("[SYNC] 定时同步已启动（每 30 秒）")


# ─────── API ───────

TYPES = ["purchase", "home_office", "leave", "overtime", "invoice", "expense", "payment", "seal"]


@app.get("/api/approvals")
def api_list(
    type: str = Query("purchase"),
    status: str = Query(None),
    page: int = Query(1),
    page_size: int = Query(20),
):
    rows = list_approvals(approval_type=type, status=status, page=page, page_size=page_size)
    total = count_approvals(approval_type=type, status=status)
    # parse detail JSON
    for r in rows:
        if isinstance(r.get("detail"), str):
            try:
                import json
                r["detail"] = json.loads(r["detail"])
            except Exception:
                pass
    return {"code": 0, "data": rows, "total": total, "page": page, "page_size": page_size}


@app.get("/api/approvals/{instance_id}")
def api_detail(instance_id: str):
    row = get_by_instance_id(instance_id)
    if not row:
        return {"code": 1, "msg": "未找到"}
    if isinstance(row.get("detail"), str):
        try:
            import json
            row["detail"] = json.loads(row["detail"])
        except Exception:
            pass
    return {"code": 0, "data": row}


@app.post("/api/approvals/sync")
def api_sync():
    result = sync_all()
    return {"code": 0, "msg": "同步完成", "counts": result}


@app.get("/api/health")
def health():
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
