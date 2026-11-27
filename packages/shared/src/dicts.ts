export interface DictSeedItem {
  code: string
  label: string
}

export interface DictSeed {
  code: string
  name: string
  items: DictSeedItem[]
}

export const DICTS: DictSeed[] = [
  { code: 'org_status', name: '机构状态', items: [
    { code: 'enabled', label: '启用' },
    { code: 'disabled', label: '停用' },
  ]},
  { code: 'gender', name: '性别', items: [
    { code: 'male', label: '男' },
    { code: 'female', label: '女' },
    { code: 'unknown', label: '未知' },
  ]},
  { code: 'elder_status', name: '档案状态', items: [
    { code: 'prospect', label: '意向' },
    { code: 'waiting', label: '候住' },
    { code: 'in_residence', label: '在院' },
    { code: 'discharged', label: '已出院' },
  ]},
  { code: 'bed_status', name: '床位状态', items: [
    { code: 'vacant', label: '空闲' },
    { code: 'reserved', label: '已锁定' },
    { code: 'occupied', label: '占用' },
    { code: 'to_clean', label: '待清洁' },
    { code: 'disabled', label: '停用' },
  ]},
  { code: 'reservation_status', name: '候住状态', items: [
    { code: 'applied', label: '已申请' },
    { code: 'assessing', label: '评估中' },
    { code: 'queued', label: '排队中' },
    { code: 'invited', label: '已邀请' },
    { code: 'admitted', label: '已入院' },
    { code: 'cancelled', label: '已取消' },
    { code: 'expired', label: '已过期' },
  ]},
  { code: 'assessment_status', name: '评估状态', items: [
    { code: 'draft', label: '草稿' },
    { code: 'confirmed', label: '已确认' },
  ]},
  { code: 'hold_status', name: '锁床状态', items: [
    { code: 'holding', label: '锁定中' },
    { code: 'confirmed', label: '已确认' },
    { code: 'released', label: '已释放' },
    { code: 'expired', label: '已过期' },
  ]},
  { code: 'admission_status', name: '入住状态', items: [
    { code: 'pending', label: '待到院' },
    { code: 'in_residence', label: '在院' },
    { code: 'on_leave', label: '请假' },
    { code: 'discharged', label: '已出院' },
    { code: 'settled', label: '已结清' },
  ]},
  { code: 'appt_status', name: '参观预约状态', items: [
    { code: 'pending', label: '待确认' },
    { code: 'confirmed', label: '已确认' },
    { code: 'arrived', label: '已到访' },
    { code: 'cancelled', label: '已取消' },
    { code: 'no_show', label: '爽约' },
  ]},
  { code: 'visit_status', name: '来访状态', items: [
    { code: 'arrived', label: '已到访' },
    { code: 'left', label: '已离场' },
  ]},
  { code: 'task_status', name: '任务状态', items: [
    { code: 'pending', label: '待执行' },
    { code: 'done', label: '已完成' },
    { code: 'skipped', label: '未执行' },
    { code: 'paused', label: '已暂停' },
  ]},
  { code: 'leave_status', name: '请假状态', items: [
    { code: 'pending', label: '待审批' },
    { code: 'approved', label: '已批准' },
    { code: 'away', label: '离院中' },
    { code: 'returned', label: '已返院' },
    { code: 'rejected', label: '已拒绝' },
    { code: 'cancelled', label: '已取消' },
  ]},
  { code: 'change_status', name: '变更状态', items: [
    { code: 'draft', label: '草稿' },
    { code: 'approved', label: '已通过' },
    { code: 'rejected', label: '已拒绝' },
  ]},
  { code: 'handover_status', name: '交接状态', items: [
    { code: 'draft', label: '待确认' },
    { code: 'confirmed', label: '已确认' },
  ]},
  { code: 'care_change_type', name: '护理变更类型', items: [
    { code: 'level', label: '护理等级' },
    { code: 'item', label: '护理项目' },
    { code: 'assignee', label: '执行人' },
  ]},
  { code: 'drug_wh_type', name: '仓库类型', items: [
    { code: 'pharmacy', label: '药房' },
    { code: 'store', label: '药库' },
  ]},
  { code: 'stock_bill_type', name: '库存单据类型', items: [
    { code: 'in', label: '入库' },
    { code: 'out', label: '出库' },
    { code: 'transfer', label: '调拨' },
    { code: 'adjust', label: '盘点调整' },
  ]},
  { code: 'own_drug_txn', name: '自带药流水', items: [
    { code: 'receive', label: '接收' },
    { code: 'dispense', label: '发放' },
    { code: 'return', label: '退还' },
  ]},
  { code: 'dispense_result', name: '发药结果', items: [
    { code: 'given', label: '已发' },
    { code: 'refused', label: '拒用' },
    { code: 'missed', label: '遗漏' },
  ]},
  { code: 'order_status', name: '用药单状态', items: [
    { code: 'active', label: '执行中' },
    { code: 'stopped', label: '已停止' },
  ]},
  { code: 'fee_category', name: '收费类别', items: [
    { code: 'bed', label: '床位费' },
    { code: 'care', label: '护理费' },
    { code: 'meal', label: '膳食费' },
    { code: 'service', label: '服务费' },
    { code: 'other', label: '其他' },
  ]},
  { code: 'charge_cycle', name: '计费周期', items: [
    { code: 'daily', label: '按日' },
    { code: 'monthly', label: '按月' },
    { code: 'once', label: '一次' },
  ]},
  { code: 'bill_status', name: '账单状态', items: [
    { code: 'draft', label: '草稿' },
    { code: 'issued', label: '已出账' },
    { code: 'partial', label: '部分收款' },
    { code: 'paid', label: '已结清' },
    { code: 'void', label: '已作废' },
  ]},
  { code: 'pay_method', name: '支付方式', items: [
    { code: 'cash', label: '现金' },
    { code: 'transfer', label: '转账' },
    { code: 'wechat', label: '微信' },
    { code: 'alipay', label: '支付宝' },
    { code: 'other', label: '其他' },
  ]},
  { code: 'deposit_txn', name: '押金流水', items: [
    { code: 'collect', label: '收取' },
    { code: 'deduct', label: '抵扣' },
    { code: 'refund', label: '退还' },
  ]},
  { code: 'meal_type', name: '餐次', items: [
    { code: 'breakfast', label: '早餐' },
    { code: 'lunch', label: '午餐' },
    { code: 'dinner', label: '晚餐' },
    { code: 'snack', label: '加餐' },
  ]},
  { code: 'delivery_status', name: '送餐状态', items: [
    { code: 'pending', label: '待送' },
    { code: 'delivered', label: '已签收' },
    { code: 'refused', label: '拒收' },
    { code: 'undelivered', label: '未送达' },
  ]},
  { code: 'ae_severity', name: '事件等级', items: [
    { code: 'minor', label: '轻微' },
    { code: 'moderate', label: '一般' },
    { code: 'serious', label: '严重' },
    { code: 'critical', label: '重大' },
  ]},
  { code: 'ae_status', name: '事件状态', items: [
    { code: 'reported', label: '待接手' },
    { code: 'following', label: '跟进中' },
    { code: 'closed', label: '已关闭' },
  ]},
  { code: 'data_scope', name: '数据范围', items: [
    { code: 'self', label: '本人' },
    { code: 'org', label: '本院' },
    { code: 'group', label: '集团' },
  ]},
  { code: 'remind_type', name: '提醒类型', items: [
    { code: 'medication', label: '用药' },
    { code: 'drug_expiry', label: '药品效期' },
    { code: 'stock_alert', label: '库存警戒' },
    { code: 'fee_due', label: '缴费到期' },
    { code: 'reassess', label: '评估复评' },
    { code: 'bed_hold', label: '选房锁定' },
  ]},
  { code: 'employee_status', name: '员工状态', items: [
    { code: 'active', label: '在职' },
    { code: 'left', label: '离职' },
  ]},
  { code: 'consult_channel', name: '咨询渠道', items: [
    { code: 'phone', label: '电话' },
    { code: 'visit', label: '到院' },
    { code: 'online', label: '线上' },
    { code: 'referral', label: '转介' },
  ]},
  { code: 'consult_result', name: '接待结果', items: [
    { code: 'following', label: '跟进中' },
    { code: 'intent', label: '有意向' },
    { code: 'give_up', label: '放弃' },
  ]},
]
