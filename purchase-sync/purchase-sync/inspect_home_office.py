"""拉居家办公审批实例，看字段结构"""
import sys, os, json
sys.path.insert(0, os.path.dirname(__file__))

import lark_oapi as lark
from lark_oapi.api.approval.v4 import ListInstanceRequest, GetInstanceRequest
from config import FEISHU_APP_ID, FEISHU_APP_SECRET

HOME_OFFICE_CODE = "762F77B2-E5D0-4621-81CB-425C63B32F8D"

client = lark.Client.builder().app_id(FEISHU_APP_ID).app_secret(FEISHU_APP_SECRET).build()

# 拉最近实例列表
from datetime import datetime, timezone, timedelta
now = datetime.now(timezone.utc)
start = now - timedelta(days=30)

req = ListInstanceRequest.builder() \
    .page_size(20) \
    .approval_code(HOME_OFFICE_CODE) \
    .start_time(int(start.timestamp() * 1000)) \
    .end_time(int(now.timestamp() * 1000)) \
    .build()

resp = client.approval.v4.instance.list(req)
print("list code:", resp.code, resp.msg)
ids = resp.data.instance_code_list if resp.data else []
print("found:", len(ids), "instances")

if ids:
    # 拉第一条详情
    detail = GetInstanceRequest.builder().instance_id(ids[0]).build()
    dresp = client.approval.v4.instance.get(detail)
    if dresp.success():
        inst = dresp.data
        print("\n=== 实例基本信息 ===")
        print("instance_code:", inst.instance_code)
        print("serial_number:", inst.serial_number)
        print("status:", inst.status)
        print("user_id:", inst.user_id)
        print("open_id:", inst.open_id)
        print("start_time:", inst.start_time)
        
        print("\n=== 表单字段 (raw form JSON) ===")
        if inst.form:
            form = json.loads(inst.form) if isinstance(inst.form, str) else inst.form
            for field in form:
                if isinstance(field, dict):
                    print("\n  name:", field.get("name"))
                    print("  type:", field.get("type"))
                    print("  value:", field.get("value"))
        else:
            print("  (no form data)")
    else:
        print("detail error:", dresp.code, dresp.msg)
