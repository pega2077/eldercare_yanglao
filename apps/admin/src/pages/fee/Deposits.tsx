import { apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

async function amountAction(row: Record<string, unknown>, path: 'collect' | 'deduct' | 'refund') {
  const amount = window.prompt('金额')
  if (!amount) return
  const reason = path === 'collect' ? undefined : window.prompt('原因')
  if (path !== 'collect' && !reason) return
  await apiSend('post', `/api/fee/deposits/${String(row.id)}/${path}`, { amount, reason })
}

export function Deposits() {
  return (
    <SimpleList
      title="押金"
      path="/api/fee/deposits"
      queryKey="Deposits"
      viewCode="fee:deposit:view"
      module="fee"
      keyword={false}
      columns={[{ title: '入住', dataIndex: 'admissionId' }, { title: '余额', dataIndex: 'amountBalance' }]}
      fields={[]}
      actions={[
        { label: '收取', perm: 'fee:deposit:create', run: (row) => amountAction(row, 'collect') },
        { label: '抵扣', perm: 'fee:deposit:edit', run: (row) => amountAction(row, 'deduct') },
        { label: '退还', perm: 'fee:deposit:edit', run: (row) => amountAction(row, 'refund') },
      ]}
    />
  )
}
