export type PermType = 'menu' | 'button'

export interface PermissionDef {
  code: string
  name: string
  permType: PermType
  module: string
  sortNo: number
  parentCode?: string
}

const labels: Record<string, string> = {
  view: '查看',
  create: '新增',
  edit: '编辑',
  delete: '删除',
}

function crud(
  module: string,
  resource: string,
  name: string,
  sort: number,
  actions: string[] = ['view', 'create', 'edit', 'delete'],
): PermissionDef[] {
  const viewCode = `${module}:${resource}:view`
  return actions.map((action, index) => ({
    code: `${module}:${resource}:${action}`,
    name: action === 'view' ? name : `${name}${labels[action] ?? action}`,
    permType: action === 'view' ? 'menu' : 'button',
    module,
    sortNo: sort + index,
    parentCode: action === 'view' ? undefined : viewCode,
  }))
}

function button(module: string, code: string, name: string, sort: number, parentCode?: string): PermissionDef {
  return { code, name, permType: 'button', module, sortNo: sort, parentCode }
}

function menu(module: string, code: string, name: string, sort: number): PermissionDef {
  return { code, name, permType: 'menu', module, sortNo: sort }
}

export const PERMISSIONS: PermissionDef[] = [
  ...crud('org', 'institution', '机构管理', 100, ['view', 'edit']),
  ...crud('sys', 'user', '用户管理', 200),
  ...crud('sys', 'role', '角色管理', 210),
  menu('sys', 'sys:permission:view', '权限查看', 220),
  menu('sys', 'sys:log:view', '操作日志', 230),
  menu('sys', 'sys:attachment:view', '附件管理', 240),
  button('sys', 'sys:attachment:delete', '删除附件', 241, 'sys:attachment:view'),
  ...crud('hr', 'department', '部门管理', 300, ['view', 'edit']),
  ...crud('hr', 'position', '岗位管理', 310),
  ...crud('hr', 'employee', '员工管理', 320),
  ...crud('bed', 'setting', '床位设置', 400),
  menu('bed', 'bed:board:view', '房态图', 410),
  button('bed', 'bed:status:change', '变更床位状态', 411, 'bed:board:view'),
  button('bed', 'bed:clean:complete', '清洁完成', 412, 'bed:board:view'),
  ...crud('eld', 'profile', '老人档案', 500),
  button('eld', 'eld:medical:view', '查看病历药方', 510, 'eld:profile:view'),
  button('eld', 'eld:medical:edit', '编辑病历药方', 511, 'eld:profile:view'),
  ...crud('eld', 'exam', '体检项目', 520),
  ...crud('rcp', 'consult', '接待登记', 600),
  ...crud('rcp', 'visit', '来访登记', 610),
  ...crud('rcp', 'appt', '参观预约', 620),
  ...crud('chk', 'reservation', '入住预约', 700),
  ...crud('chk', 'assess', '准入评估', 710),
  menu('chk', 'chk:queue:edit', '分类排序', 720),
  button('chk', 'chk:hold:create', '老人选房', 730, 'bed:board:view'),
  menu('chk', 'chk:admit:create', '入院登记', 740),
  button('chk', 'chk:discharge:create', '出院登记', 741, 'chk:admit:create'),
  ...crud('fee', 'item', '收费项目', 800),
  ...crud('care', 'plan', '护理计划', 900),
  ...crud('care', 'schedule', '护理排班', 910),
  menu('care', 'care:task:execute', '护理登记', 920),
  ...crud('care', 'leave', '老人请假', 930),
  button('care', 'care:change:approve', '护理变更审批', 940, 'care:plan:view'),
  button('care', 'care:service:create', '护理项目登记', 941, 'care:task:execute'),
  ...crud('care', 'handover', '交接班', 950),
  ...crud('med', 'drug', '药品管理', 1000),
  ...crud('med', 'stock', '药房药库', 1010),
  ...crud('med', 'own', '自带药', 1020),
  ...crud('med', 'order', '用药单', 1030),
  button('med', 'med:dispense:create', '药品发药', 1040, 'med:order:view'),
  ...crud('fee', 'deposit', '押金管理', 1100),
  ...crud('fee', 'bill', '账单', 1110),
  button('fee', 'fee:payment:create', '收款', 1120, 'fee:bill:view'),
  menu('fee', 'fee:settle:create', '出院结算', 1130),
  button('fee', 'fee:notice:send', '缴费通知', 1140, 'fee:bill:view'),
  ...crud('diet', 'dish', '餐品设置', 1200),
  ...crud('diet', 'menu', '配餐表', 1210),
  ...crud('diet', 'taboo', '忌口管理', 1220),
  ...crud('diet', 'plan', '饮食计划', 1230),
  menu('diet', 'diet:delivery:sign', '送餐表', 1240),
  ...crud('ae', 'type', '事件类型', 1300),
  ...crud('ae', 'event', '不良事件', 1310),
  button('ae', 'ae:event:close', '关闭事件', 1314, 'ae:event:view'),
  button('ae', 'ae:event:reopen', '重开事件', 1315, 'ae:event:view'),
  menu('ae', 'ae:analysis:view', '事故分析', 1320),
  menu('rpt', 'rpt:view', '统计报表', 1400),
  button('rpt', 'rpt:export', '导出报表', 1401, 'rpt:view'),
]

export interface AppRoute {
  path: string
  code: string
  title: string
  module: string
  phase: 1 | 2
}

export const APP_ROUTES: AppRoute[] = [
  { path: '/org/institutions', code: 'org:institution:view', title: '机构管理', module: 'org', phase: 1 },
  { path: '/sys/users', code: 'sys:user:view', title: '用户管理', module: 'sys', phase: 1 },
  { path: '/sys/roles', code: 'sys:role:view', title: '角色管理', module: 'sys', phase: 1 },
  { path: '/sys/logs', code: 'sys:log:view', title: '操作日志', module: 'sys', phase: 1 },
  { path: '/sys/attachments', code: 'sys:attachment:view', title: '附件管理', module: 'sys', phase: 1 },
  { path: '/sys/dicts', code: 'sys:user:edit', title: '字典管理', module: 'sys', phase: 1 },
  { path: '/hr/departments', code: 'hr:department:view', title: '部门管理', module: 'hr', phase: 1 },
  { path: '/hr/positions', code: 'hr:position:view', title: '岗位管理', module: 'hr', phase: 1 },
  { path: '/hr/employees', code: 'hr:employee:view', title: '员工管理', module: 'hr', phase: 1 },
  { path: '/bed/buildings', code: 'bed:setting:view', title: '楼栋楼层', module: 'bed', phase: 1 },
  { path: '/bed/rooms', code: 'bed:setting:view', title: '房间床位', module: 'bed', phase: 1 },
  { path: '/bed/board', code: 'bed:board:view', title: '房态图', module: 'bed', phase: 1 },
  { path: '/eld/elders', code: 'eld:profile:view', title: '老人档案', module: 'eld', phase: 1 },
  { path: '/eld/exam-items', code: 'eld:exam:view', title: '体检项目', module: 'eld', phase: 1 },
  { path: '/rcp/consultations', code: 'rcp:consult:view', title: '接待登记', module: 'rcp', phase: 1 },
  { path: '/rcp/visits', code: 'rcp:visit:view', title: '来访登记', module: 'rcp', phase: 1 },
  { path: '/rcp/appointments', code: 'rcp:appt:view', title: '参观预约', module: 'rcp', phase: 1 },
  { path: '/chk/reservations', code: 'chk:reservation:view', title: '入住预约', module: 'chk', phase: 1 },
  { path: '/chk/scales', code: 'chk:assess:view', title: '准入评估', module: 'chk', phase: 1 },
  { path: '/chk/queue', code: 'chk:queue:edit', title: '分类排序', module: 'chk', phase: 1 },
  { path: '/chk/admission', code: 'chk:admit:create', title: '入院出院', module: 'chk', phase: 1 },
  { path: '/fee/items', code: 'fee:item:view', title: '收费项目', module: 'fee', phase: 1 },
  { path: '/care/shifts', code: 'care:schedule:view', title: '班次设置', module: 'care', phase: 2 },
  { path: '/care/schedules', code: 'care:schedule:view', title: '护理排班', module: 'care', phase: 2 },
  { path: '/care/plans', code: 'care:plan:view', title: '护理计划', module: 'care', phase: 2 },
  { path: '/care/tasks', code: 'care:task:execute', title: '护理登记', module: 'care', phase: 2 },
  { path: '/care/leaves', code: 'care:leave:view', title: '老人请假', module: 'care', phase: 2 },
  { path: '/care/handovers', code: 'care:handover:view', title: '交接班', module: 'care', phase: 2 },
  { path: '/med/drugs', code: 'med:drug:view', title: '药品管理', module: 'med', phase: 2 },
  { path: '/med/stocks', code: 'med:stock:view', title: '药房药库', module: 'med', phase: 2 },
  { path: '/med/own-drugs', code: 'med:own:view', title: '自带药', module: 'med', phase: 2 },
  { path: '/med/orders', code: 'med:order:view', title: '用药单', module: 'med', phase: 2 },
  { path: '/fee/deposits', code: 'fee:deposit:view', title: '押金管理', module: 'fee', phase: 2 },
  { path: '/fee/bills', code: 'fee:bill:view', title: '账单', module: 'fee', phase: 2 },
  { path: '/fee/settlement', code: 'fee:settle:create', title: '出院结算', module: 'fee', phase: 2 },
  { path: '/diet/dishes', code: 'diet:dish:view', title: '餐品设置', module: 'diet', phase: 2 },
  { path: '/diet/menus', code: 'diet:menu:view', title: '配餐表', module: 'diet', phase: 2 },
  { path: '/diet/deliveries', code: 'diet:delivery:sign', title: '送餐表', module: 'diet', phase: 2 },
  { path: '/ae/types', code: 'ae:type:view', title: '事件类型', module: 'ae', phase: 2 },
  { path: '/ae/events', code: 'ae:event:view', title: '不良事件', module: 'ae', phase: 2 },
  { path: '/ae/analysis', code: 'ae:analysis:view', title: '事故分析', module: 'ae', phase: 2 },
  { path: '/rpt/reports', code: 'rpt:view', title: '统计报表', module: 'rpt', phase: 2 },
]

export interface StaffEntry {
  path: string
  title: string
  codes: string[]
}

export const STAFF_ENTRIES: StaffEntry[] = [
  { path: '/schedules', title: '我的排班', codes: ['care:schedule:view'] },
  { path: '/tasks', title: '护理登记', codes: ['care:task:execute'] },
  { path: '/elders', title: '老人', codes: ['eld:profile:view', 'care:task:execute', 'med:order:view', 'diet:plan:view', 'diet:delivery:sign', 'ae:event:view'] },
  { path: '/handovers', title: '交接班', codes: ['care:handover:view'] },
  { path: '/leaves', title: '请假返院', codes: ['care:leave:view'] },
  { path: '/med', title: '用药与自带药', codes: ['med:order:view', 'med:own:view'] },
  { path: '/deliveries', title: '送餐', codes: ['diet:delivery:sign'] },
  { path: '/beds', title: '房态与清洁', codes: ['bed:board:view'] },
  { path: '/reception', title: '接待与入住', codes: ['rcp:visit:view', 'rcp:appt:view', 'rcp:consult:view', 'chk:reservation:view', 'chk:assess:view'] },
  { path: '/events', title: '不良事件', codes: ['ae:event:view'] },
]

export const MENU_GROUPS: { module: string; title: string }[] = [
  { module: 'org', title: '集团管控' },
  { module: 'sys', title: '系统管理' },
  { module: 'hr', title: '人事管理' },
  { module: 'rcp', title: '接待管理' },
  { module: 'eld', title: '档案管理' },
  { module: 'bed', title: '床位管理' },
  { module: 'chk', title: '居住管理' },
  { module: 'care', title: '生活照护' },
  { module: 'med', title: '医护护理' },
  { module: 'fee', title: '收费管理' },
  { module: 'diet', title: '膳食管理' },
  { module: 'ae', title: '不良事件' },
  { module: 'rpt', title: '统计报表' },
]
