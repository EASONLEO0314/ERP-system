@echo off
REM 启动脚本，用于正确设置Python环境并运行sync.py
chcp 65001 > nul 2>&1

set PYTHONIOENCODING=utf-8
set PYTHONUTF8=1

echo 正在启动采购同步程序...
"C:\Users\刘都羿男\AppData\Local\Programs\Python\Python312\python.exe" -c "
import sys
import os
import io

# 确保stdout使用UTF-8编码
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
elif sys.stdout.encoding.lower() != 'utf-8':
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace')

# 设置环境变量
os.environ['PYTHONIOENCODING'] = 'utf-8'

# 运行主程序
exec(open('sync.py', encoding='utf-8').read())
"

pause