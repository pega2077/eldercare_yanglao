import fs from 'node:fs'
import path from 'node:path'

const pages = [
  ['org/Institutions.tsx', '机构', '/api/orgs', 'org:institution:edit', [['code', '编码'], ['name', '名称'], ['orgType', '类型']]],
  ['sys/Users.tsx', '用户', '/api/sys/users', 'sys:user:create', [['username', '用户名'], ['password', '密码'], ['displayName', '姓名']]],
  ['sys/Roles.tsx', '角色', '/api/sys/roles', 'sys:role:create', [['code', '编码'], ['name', '名称'], ['dataScope', '数据范围']]],
  ['sys/Logs.tsx', '日志', '/api/sys/logs', '', [['module', '模块'], ['action', '动作'], ['summary', '摘要']]],
  ['sys/Dicts.tsx', '字典', '/api/sys/dicts/types', 'sys:user:edit', [['code', '编码'], ['name', '名称']]],
  ['hr/Departments.tsx', '部门', '/api/hr/departments', 'hr:department:edit', [['code', '编码'], ['name', '名称']]],
  ['hr/Positions.tsx', '岗位', '/api/hr/positions', 'hr:position:edit', [['code', '编码'], ['name', '名称']]],
  ['hr/Employees.tsx', '员工', '/api/hr/employees', 'hr:employee:create', [['empNo', '工号'], ['name', '姓名']]],
  ['bed/Buildings.tsx', '楼栋', '/api/bed/buildings', 'bed:setting:edit', [['code', '编码'], ['name', '名称']]],
  ['bed/Rooms.tsx', '房间', '/api/bed/rooms', 'bed:setting:edit', [['floorId', '楼层编号'], ['roomNo', '房号']]],
  ['eld/Elders.tsx', '老人档案', '/api/elders', 'eld:profile:create', [['name', '姓名'], ['missingContactReason', '待补原因']]],
  ['eld/ExamItems.tsx', '体检项目', '/api/eld/exam-items', 'eld:exam:edit', [['code', '编码'], ['name', '名称']]],
  ['rcp/Consultations.tsx', '接待登记', '/api/rcp/consultations', 'rcp:consult:create', [['consultantName', '咨询人'], ['elderName', '老人']]],
  ['rcp/Visits.tsx', '来访登记', '/api/rcp/visits', 'rcp:visit:create', [['visitorName', '访客'], ['arriveAt', '到达时间']]],
  ['rcp/Appointments.tsx', '参观预约', '/api/rcp/appointments', 'rcp:appt:create', [['visitorName', '访客'], ['apptType', '类型'], ['apptDate', '日期']]],
  ['chk/Reservations.tsx', '入住预约', '/api/chk/reservations', 'chk:reservation:create', [['elderName', '老人'], ['phone', '电话']]],
  ['chk/Scales.tsx', '评估量表', '/api/chk/scales', 'chk:assess:edit', [['code', '编码'], ['name', '名称']]],
  ['chk/Queue.tsx', '候住队列', '/api/chk/queue', '', [['queueNo', '序号'], ['status', '状态']]],
  ['fee/Items.tsx', '收费项目', '/api/fee/items', 'fee:item:edit', [['code', '编码'], ['name', '名称'], ['category', '类别'], ['chargeCycle', '周期']]],
  ['care/Shifts.tsx', '班次', '/api/care/shifts', 'care:schedule:edit', [['name', '名称'], ['startTime', '开始'], ['endTime', '结束']]],
  ['care/Schedules.tsx', '排班', '/api/care/schedules', 'care:schedule:edit', [['scheduleDate', '日期'], ['shiftId', '班次'], ['employeeId', '员工']]],
  ['care/Plans.tsx', '护理计划', '/api/care/plans', 'care:plan:edit', [['admissionId', '入住编号'], ['effectiveFrom', '生效日']]],
  ['care/Tasks.tsx', '护理任务', '/api/care/tasks', '', [['scheduleDate', '日期'], ['status', '状态']]],
  ['care/Leaves.tsx', '请假', '/api/care/leaves', 'care:leave:create', [['admissionId', '入住编号'], ['startAt', '开始时间']]],
  ['care/Handovers.tsx', '交接班', '/api/care/handovers', '', [['shiftDate', '日期'], ['status', '状态']]],
  ['med/Drugs.tsx', '药品', '/api/med/drugs', 'med:drug:edit', [['code', '编码'], ['name', '名称']]],
  ['med/Stocks.tsx', '库存', '/api/med/stocks', '', [['drugId', '药品'], ['batchNo', '批次'], ['qty', '数量']]],
  ['med/OwnDrugs.tsx', '自带药', '/api/med/own-drugs', 'med:own:create', [['elderId', '老人'], ['drugName', '药品'], ['qty', '数量']]],
  ['med/Orders.tsx', '用药单', '/api/med/orders', '', [['orderNo', '单号'], ['status', '状态']]],
  ['fee/Deposits.tsx', '押金', '/api/fee/deposits', '', [['admissionId', '入住'], ['amountBalance', '余额']]],
  ['fee/Bills.tsx', '账单', '/api/fee/bills', '', [['billNo', '单号'], ['period', '账期'], ['status', '状态'], ['totalAmount', '应收']]],
  ['fee/Settlement.tsx', '出院结算', '/api/fee/bills', '', [['billNo', '单号'], ['status', '状态']]],
  ['diet/Dishes.tsx', '餐品', '/api/diet/dishes', 'diet:dish:edit', [['name', '名称'], ['mealCategory', '餐次']]],
  ['diet/Menus.tsx', '配餐', '/api/diet/menus', 'diet:menu:edit', [['menuDate', '日期'], ['mealType', '餐次']]],
  ['diet/Deliveries.tsx', '送餐', '/api/diet/deliveries', '', [['deliveryDate', '日期'], ['status', '状态']]],
  ['ae/Types.tsx', '事件类型', '/api/ae/types', 'ae:type:edit', [['code', '编码'], ['name', '名称']]],
  ['ae/Events.tsx', '不良事件', '/api/ae/events', 'ae:event:create', [['eventTypeId', '类型'], ['occurAt', '发生时间'], ['description', '经过']]],
  ['ae/Analysis.tsx', '事故分析', '/api/ae/stats', '', []],
]

const root = 'apps/admin/src/pages'
for (const [file, title, url, perm, fields] of pages) {
  const cols = fields.length ? fields : [['id', '编号']]
  const colSrc = cols.map(([key, label]) => `{ title: ${JSON.stringify(label)}, dataIndex: ${JSON.stringify(key)} }`).join(', ')
  const fieldSrc = fields.map(([key, label]) => `{ name: ${JSON.stringify(key)}, label: ${JSON.stringify(label)}, required: true }`).join(', ')
  const name = path.basename(file, '.tsx')
  const src = `import { SimpleList } from '../../components/SimpleList'

export function ${name}() {
  return (
    <SimpleList
      title=${JSON.stringify(title)}
      path=${JSON.stringify(url)}
      createPath=${perm ? JSON.stringify(url) : 'undefined'}
      queryKey=${JSON.stringify(name)}
      perm=${perm ? JSON.stringify(perm) : 'undefined'}
      columns={[${colSrc}]}
      fields={[${fieldSrc}]}
    />
  )
}
`
  const full = path.join(root, file)
  fs.mkdirSync(path.dirname(full), { recursive: true })
  fs.writeFileSync(full, src)
}
console.log(pages.length)
