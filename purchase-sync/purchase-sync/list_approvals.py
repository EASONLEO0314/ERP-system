"""临时脚本：列出所有飞书审批定义，找付款申请"""
import sys, os
os.chdir('/Users/eason/code/飞书ERP集成/purchase-sync')
sys.path.insert(0, '.')

import lark_oapi as lark
from lark_oapi.api.approval.v4 import ListApprovalRequest
from config import FEISHU_APP_ID, FEISHU_APP_SECRET

client = lark.Client.builder().app_id(FEISHU_APP_ID).app_secret(FEISHU_APP_SECRET).build()

req = ListApprovalRequest.builder().page_size(50).build()
resp = client.approval.v4.approval.list(req)
print(f"code={resp.code}")

if resp.success():
    for a in resp.data.approvals or []:
        print(f"{a.approval_code} | {a.approval_name} | {a.status}")
else:
    print(f"FAILED: {resp.code} {resp.msg}")
    # print full response for debug
    print(resp)
