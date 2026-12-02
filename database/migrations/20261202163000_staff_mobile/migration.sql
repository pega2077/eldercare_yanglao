-- 同一次给药以用药明细和计划时点识别；存量记录 plan_slot 为空，不参与唯一约束
ALTER TABLE "med_dispense" ADD COLUMN "plan_slot" VARCHAR(16);

CREATE UNIQUE INDEX "uq_med_dispense_slot" ON "med_dispense"("order_item_id", "plan_slot") WHERE "deleted" = false AND "plan_slot" IS NOT NULL;

-- 同一入住同时只有一条未返院请假
CREATE UNIQUE INDEX "uq_care_leave_away" ON "care_leave"("admission_id") WHERE "deleted" = false AND "status" = 'away';
