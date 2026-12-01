-- 同一机构、同一员工、同一日期、同一班次只有一条未删除排班
CREATE UNIQUE INDEX "uq_care_schedule_slot" ON "care_schedule"("org_id", "schedule_date", "shift_id", "employee_id") WHERE "deleted" = false;
