import { useQuery, useQueryClient } from '@tanstack/react-query'
import { DICTS } from '@yanglao/shared'
import { Button, Form, Input, Modal, Select, Space, message } from 'antd'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { Perm } from '../../components/Perm'
import { SimpleList } from '../../components/SimpleList'

function bedLabel(code: string) {
  return DICTS.find((item) => item.code === 'bed_status')?.items.find((item) => item.code === code)?.label ?? code
}

function bedTargets(current: string) {
  const codes = [current]
  if (current === 'vacant' || current === 'reserved') codes.push('disabled')
  if (current === 'disabled' || current === 'reserved' || current === 'to_clean') codes.push('vacant')
  return [...new Set(codes)].map((value) => ({ value, label: bedLabel(value) }))
}

interface EditingBed {
  id: string
  bedNo: string
  status: string
  version: number
  disableReason: string
}

export function Rooms() {
  const floors = useQuery({ queryKey: ['floors'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/bed/floors') })
  const rooms = useQuery({ queryKey: ['rooms'], queryFn: () => apiGet<{ id: string; roomNo: string }[]>('/api/bed/rooms') })
  const types = useQuery({ queryKey: ['room-types'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/bed/room-types') })
  const client = useQueryClient()
  const [floorId, setFloorId] = useState<string>()
  const [roomId, setRoomId] = useState<string>()
  const [bed, setBed] = useState<EditingBed | null>(null)
  const [nextStatus, setNextStatus] = useState('')
  const [reason, setReason] = useState('')
  const currentFloor = floorId ?? floors.data?.[0]?.id
  const currentRoom = roomId ?? rooms.data?.[0]?.id

  function openBed(row: Record<string, unknown>) {
    const status = String(row.status ?? '')
    setBed({
      id: String(row.id),
      bedNo: String(row.bedNo ?? ''),
      status,
      version: Number(row.version ?? 0),
      disableReason: typeof row.disableReason === 'string' ? row.disableReason : '',
    })
    setNextStatus(status)
    setReason(typeof row.disableReason === 'string' ? row.disableReason : '')
  }

  async function saveBed() {
    if (!bed || bed.status === 'occupied') return
    if (nextStatus === 'disabled' && !reason.trim()) {
      message.error('停用床位必须填写原因')
      return
    }
    const sameReason = reason.trim() === bed.disableReason
    if (nextStatus === bed.status && (nextStatus !== 'disabled' || sameReason)) {
      setBed(null)
      return
    }
    try {
      await apiSend('post', `/api/bed/beds/${bed.id}/status`, {
        version: bed.version,
        status: nextStatus,
        reason: nextStatus === 'disabled' ? reason.trim() : bed.status === 'to_clean' ? '清洁完成' : undefined,
      })
      message.success('已保存')
      setBed(null)
      await client.invalidateQueries({ queryKey: [`beds-${currentRoom}`] })
      await client.invalidateQueries({ queryKey: ['beds'] })
      await client.invalidateQueries({ queryKey: ['board'] })
    } catch (error) {
      message.error(error instanceof Error ? error.message : '保存失败')
    }
  }
  return (
    <Space direction="vertical" style={{ width: '100%' }} size={24}>
      <SimpleList
        title="房型"
        path="/api/bed/room-types"
        createPath="/api/bed/room-types"
        editPath="/api/bed/room-types"
        queryKey="room-types"
        perm="bed:setting:edit"
        viewCode="bed:setting:view"
        module="bed"
        columns={[
          { title: '名称', dataIndex: 'name' },
          { title: '床位数', dataIndex: 'bedCount' },
          { title: '面积', dataIndex: 'areaSqm' },
          { title: '备注', dataIndex: 'remark' },
          { title: '状态', dataIndex: 'status', dict: 'org_status' },
        ]}
        fields={[
          { name: 'name', label: '名称', required: true },
          { name: 'bedCount', label: '床位数', kind: 'number', precision: 0 },
          { name: 'areaSqm', label: '面积（㎡）', kind: 'number', precision: 2 },
          { name: 'remark', label: '备注', kind: 'textarea' },
          { name: 'status', label: '状态', required: true, kind: 'dict', dict: 'org_status' },
        ]}
        actions={[{ label: '删除', perm: 'bed:setting:edit', danger: true, run: (row) => apiSend('delete', `/api/bed/room-types/${String(row.id)}`) }]}
      />
      <div>
        <Select style={{ width: 220, marginBottom: 12 }} placeholder="楼层" value={currentFloor} onChange={setFloorId} options={(floors.data ?? []).map((item) => ({ value: item.id, label: item.name }))} />
        {currentFloor ? (
          <SimpleList
            title="房间"
            path="/api/bed/rooms"
            createPath="/api/bed/rooms"
            editPath="/api/bed/rooms"
            queryKey={`rooms-${currentFloor}`}
            params={{ floorId: currentFloor }}
            perm="bed:setting:edit"
            viewCode="bed:setting:view"
            module="bed"
            prepare={(values) => ({ ...values, floorId: currentFloor, roomTypeId: values.roomTypeId })}
            columns={[{ title: '房号', dataIndex: 'roomNo' }, { title: '朝向', dataIndex: 'orientation' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
            fields={[
              { name: 'roomNo', label: '房号', required: true, when: 'create' },
              { name: 'orientation', label: '朝向' },
              { name: 'roomTypeId', label: '房型', kind: 'select', options: (types.data ?? []).map((item) => ({ value: item.id, label: item.name })) },
              { name: 'status', label: '状态', required: true, kind: 'dict', dict: 'org_status' },
            ]}
            actions={[{ label: '删除', perm: 'bed:setting:edit', danger: true, run: (row) => apiSend('delete', `/api/bed/rooms/${String(row.id)}`) }]}
          />
        ) : null}
      </div>
      <div>
        <Select style={{ width: 220, marginBottom: 12 }} placeholder="房间" value={currentRoom} onChange={setRoomId} options={(rooms.data ?? []).map((item) => ({ value: item.id, label: item.roomNo }))} />
        {currentRoom ? (
          <SimpleList
            title="床位"
            path="/api/bed/beds"
            createPath="/api/bed/beds"
            queryKey={`beds-${currentRoom}`}
            params={{ roomId: currentRoom }}
            perm="bed:setting:edit"
            viewCode="bed:setting:view"
            module="bed"
            prepare={(values) => ({ ...values, roomId: currentRoom })}
            columns={[{ title: '床号', dataIndex: 'bedNo' }, { title: '状态', dataIndex: 'status', dict: 'bed_status' }, { title: '停用原因', dataIndex: 'disableReason' }]}
            fields={[{ name: 'bedNo', label: '床号', required: true }]}
            rowExtra={(row) => (
              <Perm code="bed:status:change">
                <Button size="small" onClick={() => openBed(row)}>编辑</Button>
              </Perm>
            )}
            actions={[{ label: '删除', perm: 'bed:setting:edit', danger: true, run: (row) => apiSend('delete', `/api/bed/beds/${String(row.id)}`) }]}
          />
        ) : null}
      </div>
      <Modal title={bed ? `编辑床位 ${bed.bedNo}` : '编辑床位'} open={!!bed} onCancel={() => setBed(null)} onOk={saveBed} okButtonProps={{ disabled: bed?.status === 'occupied' }}>
        {bed?.status === 'occupied' ? <p>占用中的床位需先换床或出院，不能在这里改状态。</p> : null}
        <Form layout="vertical">
          <Form.Item label="状态" required>
            <Select value={nextStatus || undefined} disabled={bed?.status === 'occupied'} options={bed ? bedTargets(bed.status) : []} onChange={setNextStatus} />
          </Form.Item>
          {nextStatus === 'disabled' ? (
            <Form.Item label="停用原因" required>
              <Input.TextArea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} />
            </Form.Item>
          ) : null}
        </Form>
      </Modal>
    </Space>
  )
}
