"""Find payment approval code by listing all instances without filter"""
import sys, json
sys.path.insert(0, '/Users/eason/code/飞书ERP集成/purchase-sync')
from config import FEISHU_APP_ID, FEISHU_APP_SECRET
import requests
from datetime import datetime, timezone, timedelta

r = requests.post('https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal',
    json={'app_id': FEISHU_APP_ID, 'app_secret': FEISHU_APP_SECRET})
token = r.json().get('tenant_access_token', '')

now = datetime.now(timezone.utc)
start = now - timedelta(days=30)

# List ALL instances in past 30 days (no approval_code filter)
r2 = requests.get('https://open.feishu.cn/open-apis/approval/v4/instances',
    headers={'Authorization': f'Bearer {token}'},
    params={
        'page_size': 100,
        'start_time': int(start.timestamp() * 1000),
        'end_time': int(now.timestamp() * 1000),
    })
data = r2.json()
print(f"List instances: code={data.get('code')} msg={data.get('msg')}")

if data.get('code') == 0:
    inst_data = data.get('data', {})
    instances = inst_data.get('instance_code_list', [])
    print(f"Total instances: {len(instances)}")

    # Group by approval_code (need to get each to know its type)
    # But we can count unique instance_code prefixes
    for inst in instances[:5]:
        print(f"  {inst}")
else:
    print(f"RAW: {json.dumps(data, ensure_ascii=False)[:1000]}")
