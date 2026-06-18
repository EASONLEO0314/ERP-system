"""用 requests 直接调飞书 API 列出所有审批定义"""
import sys, json
sys.path.insert(0, '/Users/eason/code/飞书ERP集成/purchase-sync')
from config import FEISHU_APP_ID, FEISHU_APP_SECRET
import requests

# Step 1: Get token
r = requests.post('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal',
    json={'app_id': FEISHU_APP_ID, 'app_secret': FEISHU_APP_SECRET})
token_data = r.json()
print("Token response code:", token_data.get('code'))
token = token_data.get('tenant_access_token', '')
if not token:
    print("FAILED to get token:", json.dumps(token_data, ensure_ascii=False))
    sys.exit(1)

# Step 2: List approvals
r2 = requests.get('https://open.feishu.cn/open-apis/approval/v4/approvals',
    headers={'Authorization': f'Bearer {token}'},
    params={'page_size': 50})
data = r2.json()
print("List response code:", data.get('code'), data.get('msg'))

approvals = data.get('data', {}).get('approval_code_list', []) or data.get('data', {}).get('approvals', [])
if not approvals:
    # Try different key
    print("RAW:", json.dumps(data, ensure_ascii=False)[:2000])
else:
    for a in approvals:
        if isinstance(a, dict):
            print(f"{a.get('approval_code')} | {a.get('approval_name')} | {a.get('status')}")
        else:
            print(a)
