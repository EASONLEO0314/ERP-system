"""Debug: check if individual approval get works"""
import sys, json
sys.path.insert(0, '/Users/eason/code/飞书ERP集成/purchase-sync')
from config import FEISHU_APP_ID, FEISHU_APP_SECRET
import requests

r = requests.post('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal',
    json={'app_id': FEISHU_APP_ID, 'app_secret': FEISHU_APP_SECRET})
token = r.json().get('tenant_access_token', '')

# Try getting a specific approval by code (this is what the SDK GetApproval does)
# The SDK works for GetApproval - let's try it via REST
codes_to_try = [
    'BDCD4F8A-A214-455A-A272-712AC8B67FD0',  # purchase
    '762F77B2-E5D0-4621-81CB-425C63B32F8D',  # home_office
]
for code in codes_to_try:
    r2 = requests.get(f'https://open.feishu.cn/open-apis/approval/v4/approvals/{code}',
        headers={'Authorization': f'Bearer {token}'})
    d = r2.json()
    print(f"Get {code[:8]}...: code={d.get('code')} msg={d.get('msg')}")
    if d.get('code') == 0:
        name = d.get('data', {}).get('approval_name', '?')
        print(f"  -> {name}")

# Now try listing with a different URL pattern
r3 = requests.get('https://open.feishu.cn/open-apis/approval/v4/approvals',
    headers={'Authorization': f'Bearer {token}'},
    params={'page_size': 10, 'page_token': ''})
print(f"\nList with page_token='': code={r3.json().get('code')} msg={r3.json().get('msg')}")

# Try the v3 or alternate endpoint
r4 = requests.get('https://open.feishu.cn/open-apis/approval/openapi/v2/approval/list',
    headers={'Authorization': f'Bearer {token}'})
print(f"v2 list: code={r4.json().get('code')} msg={r4.json().get('msg')}")
