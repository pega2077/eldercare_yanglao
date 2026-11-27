-- 在 Prisma Migrate 之后执行。Prisma 无法声明带 WHERE 的唯一索引。

-- 全库只有一个未删除的集团节点
create unique index uq_org_one_group
  on org_institution (org_type)
  where org_type = 'group' and deleted = false;

-- 角色编码：集团模板（org_id 为空）全局唯一，机构内唯一
create unique index uq_role_code_global
  on sys_role (code)
  where org_id is null and deleted = false;

create unique index uq_role_code_org
  on sys_role (org_id, code)
  where org_id is not null and deleted = false;

create unique index uq_dict_type_global
  on sys_dict_type (code)
  where org_id is null and deleted = false;

create unique index uq_dict_type_org
  on sys_dict_type (org_id, code)
  where org_id is not null and deleted = false;

-- 证件号在集团内唯一，允许空值
create unique index uq_elder_id_card
  on eld_elder (group_id, id_card)
  where id_card is not null and deleted = false;

-- 一张床、一位老人同时只有一条未结束入住
create unique index uq_bed_active_admission
  on chk_admission (bed_id)
  where deleted = false
    and status in ('pending', 'in_residence', 'on_leave');

create unique index uq_elder_active_admission
  on chk_admission (elder_id)
  where deleted = false
    and status in ('pending', 'in_residence', 'on_leave');

-- 一张床同时只有一条有效锁定
create unique index uq_bed_holding
  on chk_bed_hold (bed_id)
  where deleted = false and status = 'holding';

-- 同一入住、同一账期只有一张未作废账单
create unique index uq_bill_period
  on fee_bill (admission_id, period)
  where deleted = false and status <> 'void';

-- 每个任务只有一条未更正的有效登记
create unique index uq_care_record_once
  on care_record (task_id)
  where deleted = false and corrects_id is null;
