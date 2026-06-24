-- 添加调休假余额字段到用户表
ALTER TABLE "User" ADD COLUMN "compTimeBalance" REAL DEFAULT 0;