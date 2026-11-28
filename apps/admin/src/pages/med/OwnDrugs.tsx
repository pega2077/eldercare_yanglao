import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'
import { Modal, Table, message } from 'antd'
import { showCell } from '../../components/display'

interface Txn { id: string; txnType: string; qty: string; createdAt: string }

export function OwnDrugs() {
  const [txns, setTxns] = useState<Txn[] | null>(null)
  return (
    <>
      <SimpleList
        title="自带药"
        path="/api/med/own-drugs"
        createPath="/api/med/own-drugs"
        queryKey="OwnDrugs"
        perm="med:own:create"
        viewCode="med:own:view"
        module="med"
        columns={[{ title: '老人', dataIndex: 'elderName' }, { title: '药品', dataIndex: 'drugName' }, { title: '余量', dataIndex: 'qtyRemain' }]}
        fields={[
          { name: 'elderId', label: '老人', required: true, kind: 'elder' },
          { name: 'drugName', label: '药品', required: true },
          { name: 'qty', label: '数量', required: true },
          { name: 'sourcePerson', label: '来源' },
        ]}
        actions={[
          {
            label: '退还',
            perm: 'med:own:edit',
            run: async (row) => {
              const qty = window.prompt('退还数量')
              if (!qty) return
              await apiSend('post', `/api/med/own-drugs/${String(row.id)}/return`, { qty })
            },
          },
          {
            label: '流水',
            run: async (row) => {
              const rows = await apiGet<Txn[]>(`/api/med/own-drugs/${String(row.id)}/txns`)
              setTxns(rows)
              message.success('已载入流水')
            },
          },
        ]}
      />
      <Modal title="自带药流水" open={!!txns} footer={null} onCancel={() => setTxns(null)}>
        <Table rowKey="id" dataSource={txns ?? []} pagination={false} columns={[{ title: '类型', dataIndex: 'txnType', render: (value) => showCell(value, { dict: 'own_drug_txn' }) }, { title: '数量', dataIndex: 'qty' }, { title: '时间', dataIndex: 'createdAt', render: (value) => showCell(value, { kind: 'datetime' }) }]} />
      </Modal>
    </>
  )
}
