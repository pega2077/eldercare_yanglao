-- AlterTable
ALTER TABLE "chk_assess_scale_item" ADD COLUMN "deleted" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "diet_nutrient" ADD COLUMN "deleted" BOOLEAN NOT NULL DEFAULT false;

-- DropIndex
DROP INDEX "hr_department_org_id_code_key";

-- DropIndex
DROP INDEX "hr_position_org_id_code_key";

-- DropIndex
DROP INDEX "eld_exam_item_org_id_code_key";

-- DropIndex
DROP INDEX "bed_building_org_id_code_key";

-- DropIndex
DROP INDEX "bed_floor_building_id_code_key";

-- DropIndex
DROP INDEX "bed_room_floor_id_room_no_key";

-- DropIndex
DROP INDEX "bed_bed_room_id_bed_no_key";

-- DropIndex
DROP INDEX "care_level_org_id_code_key";

-- DropIndex
DROP INDEX "care_item_org_id_code_key";

-- DropIndex
DROP INDEX "med_drug_org_id_code_key";

-- DropIndex
DROP INDEX "fee_item_org_id_code_key";

-- 未删除行上的编码唯一，与 partial-indexes.sql 一致
CREATE UNIQUE INDEX "uq_hr_department_code" ON "hr_department"("org_id", "code") WHERE "deleted" = false;

CREATE UNIQUE INDEX "uq_hr_position_code" ON "hr_position"("org_id", "code") WHERE "deleted" = false;

CREATE UNIQUE INDEX "uq_eld_exam_item_code" ON "eld_exam_item"("org_id", "code") WHERE "deleted" = false;

CREATE UNIQUE INDEX "uq_bed_building_code" ON "bed_building"("org_id", "code") WHERE "deleted" = false;

CREATE UNIQUE INDEX "uq_bed_floor_code" ON "bed_floor"("building_id", "code") WHERE "deleted" = false;

CREATE UNIQUE INDEX "uq_bed_room_no" ON "bed_room"("floor_id", "room_no") WHERE "deleted" = false;

CREATE UNIQUE INDEX "uq_bed_bed_no" ON "bed_bed"("room_id", "bed_no") WHERE "deleted" = false;

CREATE UNIQUE INDEX "uq_care_level_code" ON "care_level"("org_id", "code") WHERE "deleted" = false;

CREATE UNIQUE INDEX "uq_care_item_code" ON "care_item"("org_id", "code") WHERE "deleted" = false;

CREATE UNIQUE INDEX "uq_med_drug_code" ON "med_drug"("org_id", "code") WHERE "deleted" = false;

CREATE UNIQUE INDEX "uq_fee_item_code" ON "fee_item"("org_id", "code") WHERE "deleted" = false;

create or replace view v_diet_intake as
select
  md5(concat_ws('|', dl.org_id::text, dl.elder_id::text, dl.delivery_date::text, n.nutrient_name, n.unit)) as row_id,
  dl.org_id,
  dl.elder_id,
  dl.delivery_date,
  n.nutrient_name,
  n.unit,
  sum(n.amount * mo.qty) as intake_amount
from diet_delivery dl
join diet_meal_order mo on mo.id = dl.meal_order_id and mo.deleted = false
join diet_nutrient n on n.dish_id = mo.dish_id and n.deleted = false
where dl.deleted = false
  and dl.status = 'delivered'
group by dl.org_id, dl.elder_id, dl.delivery_date, n.nutrient_name, n.unit;
