"""拉请假审批实例，看字段"""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))

import lark_oapi as lark
from lark_oapi.api.approval.v4 import ListInstanceRequest, GetInstanceRequest
from config import FEISHU_APP_ID, FEISHU_APP_SECRET
from datetime import datetime, timezone, timedelta

CODE = "7D6364D7-0324-4CDE-98CF-B7017B89E8D5"

client = lark.Client.builder().app_id(FEISHU_APP_ID).app_secret(FEISHU_APP_SECRET).build()

now = datetime.now(timezone.utc)
start = now - timedelta(days=30)
req = ListInstanceRequest.builder() \
    .page_size(5).approval_code(CODE) \
    .start_time(int(start.timestamp() * 1000)) \
    .end_time(int(now.timestamp() * 1000)).build()
resp = client.approval.v4.instance.list(req)
print("list:", resp.code, resp.msg)
ids = resp.data.instance_code_list if resp.data else []
print("count:", len(ids))

if ids:
    detail = GetInstanceRequest.builder().instance_id(ids[0]).build()
    dresp = client.approval.v4.instance.get(detail)
    if dresp.success():
        inst = dresp.data
        print("\nserial:", inst.serial_number)
        print("status:", inst.status)
        print("user_id:", inst.user_id)
        print("open_id:", inst.open_id)
        if inst.form:
            fields = json.loads(inst.form) if isinstance(inst.form, str) else inst.form
            for f in fields:
                if isinstance(f, dict):
                    print(f"\n  name: {f.get('name')}")
                    print(f"  type: {f.get('type')}")
                    print(f"  value: {f.get('value')}")
