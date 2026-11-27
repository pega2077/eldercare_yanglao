-- 统计与看板视图。口径与《功能模块设计》4.13 节一致。
-- 押金不计入实收。停用床位不计入启用床位。待清洁计入启用。

create or replace view v_bed_board as
select
  b.org_id,
  bd.id as building_id,
  bd.name as building_name,
  f.id as floor_id,
  f.name as floor_name,
  r.id as room_id,
  r.room_no,
  rt.name as room_type_name,
  b.id as bed_id,
  b.bed_no,
  b.status,
  e.id as elder_id,
  e.archive_no,
  e.name as elder_name
from bed_bed b
join bed_room r on r.id = b.room_id and r.deleted = false
join bed_floor f on f.id = r.floor_id and f.deleted = false
join bed_building bd on bd.id = f.building_id and bd.deleted = false
left join bed_room_type rt on rt.id = r.room_type_id
left join eld_elder e on e.id = b.elder_id and e.deleted = false
where b.deleted = false;

create or replace view v_drug_expiry as
select
  s.org_id,
  s.id as stock_id,
  w.id as warehouse_id,
  w.name as warehouse_name,
  w.wh_type,
  d.id as drug_id,
  d.name as drug_name,
  s.batch_no,
  s.expire_date,
  s.qty
from med_stock s
join med_drug d on d.id = s.drug_id and d.deleted = false
join med_warehouse w on w.id = s.warehouse_id and w.deleted = false
where s.deleted = false
  and s.qty > 0
  and s.expire_date <= (current_date + 90);

create or replace view v_drug_alert as
select
  d.org_id,
  d.id as drug_id,
  d.name as drug_name,
  d.alert_qty,
  coalesce(sum(s.qty), 0) as qty_on_hand
from med_drug d
left join med_stock s on s.drug_id = d.id and s.deleted = false
where d.deleted = false
  and d.status = 'enabled'
group by d.org_id, d.id, d.name, d.alert_qty
having coalesce(sum(s.qty), 0) < d.alert_qty;

create or replace view v_rpt_elder as
select
  md5(concat_ws('|', a.org_id::text, coalesce(a.care_level_id::text, ''), coalesce(e.gender, ''), a.status)) as row_id,
  a.org_id,
  a.care_level_id,
  cl.name as care_level_name,
  e.gender,
  a.status,
  count(distinct a.elder_id) as elder_count
from chk_admission a
join eld_elder e on e.id = a.elder_id and e.deleted = false
left join care_level cl on cl.id = a.care_level_id
where a.deleted = false
  and a.status in ('in_residence', 'on_leave')
group by a.org_id, a.care_level_id, cl.name, e.gender, a.status;

create or replace view v_rpt_employee as
select
  md5(concat_ws('|', e.org_id::text, coalesce(e.dept_id::text, ''), coalesce(e.position_id::text, ''), e.status)) as row_id,
  e.org_id,
  e.dept_id,
  d.name as dept_name,
  e.position_id,
  p.name as position_name,
  e.status,
  count(*) as employee_count
from hr_employee e
left join hr_department d on d.id = e.dept_id
left join hr_position p on p.id = e.position_id
where e.deleted = false
group by e.org_id, e.dept_id, d.name, e.position_id, p.name, e.status;

create or replace view v_rpt_flow as
select md5(concat_ws('|', org_id::text, stat_date::text, flow_type)) as row_id, org_id, stat_date, flow_type, flow_count
from (
  select org_id, admit_date as stat_date, 'admit'::varchar(16) as flow_type, count(*) as flow_count
  from chk_admission
  where deleted = false
  group by org_id, admit_date
  union all
  select org_id, discharge_date, 'discharge', count(*)
  from chk_discharge
  where deleted = false
  group by org_id, discharge_date
  union all
  select org_id, start_at::date, 'leave', count(*)
  from care_leave
  where deleted = false and status in ('approved', 'away', 'returned')
  group by org_id, start_at::date
) flow;

create or replace view v_rpt_occupancy as
select
  org_id,
  count(*) filter (where status <> 'disabled') as bed_enabled,
  count(*) filter (where status = 'occupied') as bed_occupied,
  count(*) filter (where status = 'reserved') as bed_reserved,
  count(*) filter (where status = 'to_clean') as bed_cleaning,
  case
    when count(*) filter (where status <> 'disabled') = 0 then null
    else round(
      count(*) filter (where status = 'occupied')::numeric
      / count(*) filter (where status <> 'disabled'),
      4
    )
  end as occupancy_rate
from bed_bed
where deleted = false
group by org_id;

create or replace view v_rpt_reception as
select md5(concat_ws('|', org_id::text, stat_date::text, kind)) as row_id, org_id, stat_date, kind, cnt
from (
  select org_id, consult_at::date as stat_date, 'consult'::varchar(16) as kind, count(*) as cnt
  from rcp_consultation
  where deleted = false
  group by org_id, consult_at::date
  union all
  select org_id, appt_date, 'appointment', count(*)
  from rcp_appointment
  where deleted = false
  group by org_id, appt_date
  union all
  select org_id, arrive_at::date, 'visit', count(*)
  from rcp_visit
  where deleted = false
  group by org_id, arrive_at::date
) reception;

create or replace view v_rpt_income as
select md5(concat_ws('|', org_id::text, stat_date::text, kind)) as row_id, org_id, stat_date, kind, amount
from (
  select org_id, created_at::date as stat_date, 'receivable'::varchar(16) as kind, sum(total_amount) as amount
  from fee_bill
  where deleted = false and status <> 'void' and status <> 'draft'
  group by org_id, created_at::date
  union all
  select org_id, pay_at::date, 'received', sum(amount)
  from fee_payment
  where deleted = false and status = 'confirmed'
  group by org_id, pay_at::date
) income;

create or replace view v_rpt_arrears as
select
  org_id,
  admission_id,
  id as bill_id,
  period,
  due_date,
  total_amount - paid_amount as unpaid_amount,
  case
    when due_date is null then null
    else (current_date - due_date)
  end as age_days
from fee_bill
where deleted = false
  and status in ('issued', 'partial')
  and total_amount > paid_amount;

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
