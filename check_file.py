import os

filepath = r"C:\code\ERP system\ERP-system\components\projects\project-manager.tsx"

with open(filepath, "r", encoding="utf-8-sig") as f:
    lines = f.readlines()

print(f"Total lines: {len(lines)}")
print(f"First line repr: {repr(lines[0][:80])}")
print(f"Line 120: {repr(lines[119][:80])}")
