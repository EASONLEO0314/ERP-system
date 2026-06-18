"""拉一条付款申请实例，看字段结构"""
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

req = ListInstanceRequest.builder() \
    .page_size(5) \
    .approval_code(PAYMENT_CODE) \
    .start_time(int(start.timestamp() * 1000)) \
    .end_time(int(now.timestamp() * 1000)) \
    .build()

resp = client.approval.v4.instance.list(req)
print(f"List: code={resp.code} msg={resp.msg}")

if resp.success() and resp.data and resp.data.instance_code_list:
    iid = resp.data.instance_code_list[0]
    print(f"\nFirst instance: {iid}")
    
    detail = GetInstanceRequest.builder().instance_id(iid).build()
    dresp = client.approval.v4.instance.get(detail)
    
    if dresp.success():
        inst = dresp.data
        print(f"serial_number: {inst.serial_number}")
        print(f"status: {inst.status}")
        print(f"user_id: {inst.user_id}")
        print(f"open_id: {inst.open_id}")
        print(f"\nform fields:")
        if inst.form:
            fields = json.loads(inst.form) if isinstance(inst.form, str) else inst.form
            for f in fields:
                print(f"  name={f.get('name')} | type={f.get('type')} | value={json.dumps(f.get('value'), ensure_ascii=False)[:200]}")
else:
    print(f"No instances or error")
