-- AlterTable
ALTER TABLE "sys_attachment" ADD COLUMN "storage" VARCHAR(16) NOT NULL DEFAULT 'local';

-- AlterTable
ALTER TABLE "sys_attachment" ADD COLUMN "object_key" VARCHAR(500) NOT NULL DEFAULT '';
