import { useQuery } from '@tanstack/react-query'
import { Button, Input, Modal, Table, Tabs, message } from 'antd'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { Perm } from '../../components/Perm'

const tabs = [
  ['elders', '老人信息'],
  ['employees', '员工信息'],
  ['flow', '老人流动'],
  ['occupancy', '入住统计'],
  ['reception', '预约咨询'],
  ['visits', '来访接待'],
  ['income', '收入'],
  ['arrears', '欠费'],
] as const

const labels: Record<string, string> = {
  label: '说明',
  orgId: '机构',
  careLevelName: '护理等级',
  gender: '性别',
  status: '状态',
  elderCount: '人数',
  deptName: '部门',
  positionName: '岗位',
  employeeCount: '人数',
  statDate: '日期',
  flowType: '流动类型',
  flowCount: '人数',
  bedEnabled: '启用床位',
  bedOccupied: '占用',
  bedReserved: '锁定',
  bedCleaning: '待清洁',
  occupancyRate: '入住率',
  kind: '类型',
  cnt: '数量',
  period: '账期',
  receivable: '应收',
  received: '实收',
  billNo: '账单号',
  balance: '欠费',
  dueDate: '到期日',
  daysOverdue: '逾期天数',
}

function ReportTab({ kind }: { kind: string }) {
  const query = useQuery({ queryKey: ['rpt', kind], queryFn: () => apiGet<Record<string, unknown>[]>(`/api/rpt/${kind}`) })
  const rows = (query.data ?? []).map((row) => ({
    ...row,
    label: row.label ?? (Number(row.bedEnabled) === 0 ? '暂无启用床位' : undefined),
  }))
  const columns = Object.keys(rows[0] ?? { label: '暂无数据' }).filter((key) => key !== 'rowId').map((key) => ({ title: labels[key] ?? key, dataIndex: key }))
  return <Table rowKey={(_row, index) => String(index)} loading={query.isLoading} dataSource={rows} columns={columns} />
}

export function Reports() {
  const [reason, setReason] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  return (
    <div>
      <h2>统计报表</h2>
      <Tabs
        items={tabs.map(([kind, title]) => ({
          key: kind,
          label: title,
          children: (
            <div>
              <Perm code="rpt:export">
                <Button style={{ marginBottom: 8 }} onClick={() => setOpen(kind)}>导出</Button>
              </Perm>
              <ReportTab kind={kind} />
            </div>
          ),
        }))}
      />
      <Modal
        title="导出原因"
        open={!!open}
        onCancel={() => setOpen(null)}
        onOk={async () => {
          try {
            await apiSend('post', `/api/rpt/${open}/export`, { reason })
            message.success('已记录导出')
            setOpen(null)
          } catch (error) {
            message.error(error instanceof Error ? error.message : '导出失败')
          }
        }}
      >
        <Input value={reason} onChange={(event) => setReason(event.target.value)} placeholder="请填写原因" />
      </Modal>
    </div>
  )
}
