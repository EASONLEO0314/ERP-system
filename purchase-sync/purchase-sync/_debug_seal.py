"""拉一条用章用印实例，看字段"""
import sys, json
sys.path.insert(0, '/Users/eason/code/飞书ERP集成/purchase-sync')
import lark_oapi as lark
from lark_oapi.api.approval.v4 import ListInstanceRequest, GetInstanceRequest
from config import FEISHU_APP_ID, FEISHU_APP_SECRET
from datetime import datetime, timezone, timedelta

SEAL_CODE = "F38B01C0-47FC-4A72-B682-0DDCCBDC713B"
client = lark.Client.builder().app_id(FEISHU_APP_ID).app_secret(FEISHU_APP_SECRET).build()

now = datetime.now(timezone.utc)
start = now - timedelta(days=30)

req = ListInstanceRequest.builder() \
    .page_size(5) \
    .approval_code(SEAL_CODE) \
    .start_time(int(start.timestamp() * 1000)) \
    .end_time(int(now.timestamp() * 1000)) \
    .build()

resp = client.approval.v4.instance.list(req)
print(f"List: code={resp.code} msg={resp.msg}")

if resp.success() and resp.data and resp.data.instance_code_list:
    iid = resp.data.instance_code_list[0]
    print(f"\nFirst: {iid}")

    dresp = client.approval.v4.instance.get(GetInstanceRequest.builder().instance_id(iid).build())
    if dresp.success():
        inst = dresp.data
        print(f"serial: {inst.serial_number}")
        print(f"status: {inst.status}")
        if inst.form:
            fields = json.loads(inst.form) if isinstance(inst.form, str) else inst.form
            for f in fields:
                v = f.get('value', '')
                vs = json.dumps(v, ensure_ascii=False) if isinstance(v, (dict, list)) else str(v)
                print(f"  name={f.get('name')} | type={f.get('type')} | value={vs[:300]}")
else:
    print(f"No instances: {resp.code} {resp.msg}")
