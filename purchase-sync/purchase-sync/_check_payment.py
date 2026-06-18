import sys, json
sys.path.insert(0, '/Users/eason/code/飞书ERP集成/purchase-sync')
import lark_oapi as lark
from lark_oapi.api.approval.v4 import ListInstanceRequest, GetInstanceRequest
from config import FEISHU_APP_ID, FEISHU_APP_SECRET
from datetime import datetime, timezone, timedelta

PAYMENT_CODE = "E6AD3DFD-BD38-401C-8B5B-EE1A8FA2109F"
client = lark.Client.builder().app_id(FEISHU_APP_ID).app_secret(FEISHU_APP_SECRET).build()

now = datetime.now(timezone.utc)
start = now - timedelta(days=30)

print(f"now={now}, start={start}")
print(f"start_ms={int(start.timestamp() * 1000)}, end_ms={int(now.timestamp() * 1000)}")

req = ListInstanceRequest.builder() \
    .page_size(50) \
    .approval_code(PAYMENT_CODE) \
    .start_time(int(start.timestamp() * 1000)) \
    .end_time(int(now.timestamp() * 1000)) \
    .build()

resp = client.approval.v4.instance.list(req)
print(f"code={resp.code} msg={resp.msg}")
if resp.success():
    codes = resp.data.instance_code_list if resp.data else []
    print(f"found {len(codes)} instances")
    for c in codes[:5]:
        print(f"  {c}")
else:
    print(f"FAILED")
