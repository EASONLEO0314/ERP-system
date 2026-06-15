@echo off
chcp 65001 >nul
setlocal EnableDelayedExpansion

echo ========================================
echo GitHub Push Script for ERP Project
echo 本脚本会把本地 master 推送到远程 main
echo ========================================
echo.

cd /d "%~dp0"

git rev-parse --is-inside-work-tree >nul 2>&1
if errorlevel 1 (
    echo [错误] 当前目录不是 Git 仓库。
    echo 请把这个 bat 文件放到项目根目录再运行。
    pause
    exit /b 1
)

git remote get-url origin >nul 2>&1
if errorlevel 1 (
    echo [信息] 未检测到 origin，正在添加远程仓库...
    git remote add origin https://github.com/Renhe-Psych/sidereus-ai.git
) else (
    echo [信息] 已检测到 origin，正在更新远程地址...
    git remote set-url origin https://github.com/Renhe-Psych/sidereus-ai.git
)

echo.
echo [信息] 当前远程仓库：
git remote -v
echo.

findstr /x ".env" .gitignore >nul 2>&1
if errorlevel 1 (
    echo [信息] 正在把 .env 加入 .gitignore，避免提交密钥...
    echo .env>>.gitignore
)

echo.
echo [信息] 当前 Git 状态：
git status
echo.

echo.
echo [信息] 正在 git add ...
git add -A

git diff --cached --quiet
if not errorlevel 1 (
    echo.
    echo [信息] 没有新的改动需要提交。
) else (
    echo.
    echo [信息] 正在提交：feat: initialize ERP system
    git commit -m "feat: initialize ERP system"

    if errorlevel 1 (
        echo.
        echo [错误] git commit 失败。
        pause
        exit /b 1
    )
)

echo.
echo [信息] 正在拉取远程 main，合并远程已有内容...
git pull origin main --allow-unrelated-histories --no-rebase --no-edit

if errorlevel 1 (
    echo.
    echo [错误] git pull 失败，可能出现冲突。
    echo 请先运行：
    echo.
    echo     git status
    echo.
    echo 然后打开冲突文件，删除冲突标记后执行：
    echo.
    echo     git add .
    echo     git commit -m "merge remote main"
    echo     git push -u origin master:main
    echo.
    pause
    exit /b 1
)

echo.
echo [信息] 正在推送本地 master 到 GitHub main...
git push -u origin master:main

if errorlevel 1 (
    echo.
    echo [错误] git push 失败。
    pause
    exit /b 1
)

echo.
echo ========================================
echo 完成：已推送到 GitHub main 分支
echo ========================================
pause