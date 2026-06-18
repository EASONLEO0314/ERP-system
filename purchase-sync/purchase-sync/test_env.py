#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
测试Python环境和依赖项
"""
import sys
import os
import io

# 强制设置标准输出编码为UTF-8
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
else:
    # 对于较老版本的Python
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

import platform
import json

print("=== Python环境信息 ===")
print(f"Python版本: {sys.version}")
print(f"Python可执行文件: {sys.executable}")
print(f"平台: {platform.platform()}")
print(f"系统: {platform.system()} {platform.release()}")
print(f"架构: {platform.architecture()[0]}")

print("\n=== 测试基本功能 ===")
try:
    # 测试中文编码
    test_str = "测试中文编码"
    encoded = test_str.encode('utf-8')
    decoded = encoded.decode('utf-8')
    print(f"中文编码测试: {decoded} [SUCCESS]")
except Exception as e:
    print(f"中文编码测试失败: {e}")

try:
    # 测试JSON
    test_json = json.dumps({"test": "测试"}, ensure_ascii=False)
    print(f"JSON编码测试: {test_json} [SUCCESS]")
except Exception as e:
    print(f"JSON编码测试失败: {e}")

print("\n=== 检查依赖库 ===")
dependencies = [
    'lark_oapi',
    'config',  # 我们自己的模块
    'mapping',  # 我们自己的模块
    'database'  # 我们自己的模块
]

for dep in dependencies:
    try:
        __import__(dep)
        print(f"导入 {dep}: [SUCCESS]")
    except ImportError as e:
        print(f"导入 {dep} 失败: {e}")

print("\n=== 测试sys.stdout编码 ===")
print(f"sys.stdout.encoding: {sys.stdout.encoding}")

# 尝试输出中文
try:
    print("中文测试输出: 成功！")
    print("如果能看到这行中文，说明编码设置正确")
except Exception as e:
    print(f"中文输出测试失败: {e}")