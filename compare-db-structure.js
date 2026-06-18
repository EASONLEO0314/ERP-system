const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

// 创建一个脚本来使用sqlite3命令行工具检查数据库
const scriptPath = path.join(__dirname, 'inspect_db.sql');
const sqlCommands = `
.tables
.schema
SELECT COUNT(*) as user_count FROM User;
SELECT COUNT(*) as project_count FROM Project;
SELECT COUNT(*) as daily_report_count FROM DailyReport;
SELECT COUNT(*) as daily_report_item_count FROM DailyReportItem;
SELECT id, username, name, systemRole FROM User LIMIT 5;
SELECT id, name, code, description FROM Project LIMIT 5;
.mode column
.headers on
SELECT User.name as user_name, DailyReport.reportDate, DailyReport.submittedAt
FROM DailyReport
JOIN User ON DailyReport.userId = User.id
LIMIT 5;
`;

fs.writeFileSync(scriptPath, sqlCommands);

// 使用spawn运行sqlite3命令
const sqliteProcess = spawn('cmd', ['/c', 'where sqlite3']);

sqliteProcess.on('close', (code) => {
    if (code === 0) {
        // 如果系统中有sqlite3，使用它来查询
        const dbQuery = spawn('cmd', ['/c', `sqlite3 "prisma/dev_erp_test.before-login-fix.db" ".read ${scriptPath}"`]);

        dbQuery.stdout.on('data', (data) => {
            console.log(`输出: ${data}`);
        });

        dbQuery.stderr.on('data', (data) => {
            console.error(`错误: ${data}`);
        });

        dbQuery.on('close', (code) => {
            console.log(`子进程退出，代码: ${code}`);
            fs.unlinkSync(scriptPath); // 清理临时SQL文件
        });
    } else {
        console.log('系统中未找到sqlite3命令行工具。');
        console.log('请手动安装SQLite，或使用如下方法之一:');
        console.log('1. 从 https://www.sqlite.org/download.html 下载并安装SQLite');
        console.log('2. 使用 "npm install -g sqlite3" 安装Node.js的SQLite客户端');
        console.log('3. 我们可以尝试用另一种方式分析两个数据库的差异');
    }
});

// 检查当前数据库的数据
setTimeout(async () => {
    console.log("\n=== 当前数据库 (dev_erp_test.db) 数据概览 ===");
    try {
        process.env.DATABASE_URL = "file:./prisma/dev_erp_test.db";
        const { PrismaClient } = require('@prisma/client');
        const prisma = new PrismaClient();

        const userCount = await prisma.user.count();
        const projectCount = await prisma.project.count();
        const dailyReportCount = await prisma.dailyReport.count();
        const dailyReportItemCount = await prisma.dailyReportItem.count();

        console.log(`当前数据库用户数量: ${userCount}`);
        console.log(`当前数据库项目数量: ${projectCount}`);
        console.log(`当前数据库日报数量: ${dailyReportCount}`);
        console.log(`当前数据库日报条目数量: ${dailyReportItemCount}`);

        await prisma.$disconnect();
    } catch (error) {
        console.error('访问当前数据库时出错:', error.message);
    }
}, 1000);