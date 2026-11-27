import { useQuery } from '@tanstack/react-query'
import { Select, Space } from 'antd'
import { useState } from 'react'
import { apiGet } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Rooms() {
  const floors = useQuery({ queryKey: ['floors'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/bed/floors') })
  const rooms = useQuery({ queryKey: ['rooms'], queryFn: () => apiGet<{ id: string; roomNo: string }[]>('/api/bed/rooms') })
  const types = useQuery({ queryKey: ['room-types'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/bed/room-types') })
  const [floorId, setFloorId] = useState<string>()
  const [roomId, setRoomId] = useState<string>()
  const currentFloor = floorId ?? floors.data?.[0]?.id
  const currentRoom = roomId ?? rooms.data?.[0]?.id
  return (
    <Space direction="vertical" style={{ width: '100%' }} size={24}>
      <SimpleList
        title="房型"
        path="/api/bed/room-types"
        createPath="/api/bed/room-types"
        queryKey="room-types"
        perm="bed:setting:edit"
        viewCode="bed:setting:view"
        module="bed"
        columns={[{ title: '名称', dataIndex: 'name' }, { title: '床位数', dataIndex: 'bedCount' }]}
        fields={[{ name: 'name', label: '名称', required: true }, { name: 'bedCount', label: '床位数', kind: 'number' }]}
      />
      <div>
        <Select style={{ width: 220, marginBottom: 12 }} placeholder="楼层" value={currentFloor} onChange={setFloorId} options={(floors.data ?? []).map((item) => ({ value: item.id, label: item.name }))} />
        {currentFloor ? (
          <SimpleList
            title="房间"
            path="/api/bed/rooms"
            createPath="/api/bed/rooms"
            queryKey={`rooms-${currentFloor}`}
            params={{ floorId: currentFloor }}
            perm="bed:setting:edit"
            viewCode="bed:setting:view"
            module="bed"
            prepare={(values) => ({ ...values, floorId: currentFloor, roomTypeId: values.roomTypeId })}
            columns={[{ title: '房号', dataIndex: 'roomNo' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
            fields={[
              { name: 'roomNo', label: '房号', required: true },
              { name: 'roomTypeId', label: '房型', kind: 'select', options: (types.data ?? []).map((item) => ({ value: item.id, label: item.name })) },
            ]}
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
            columns={[{ title: '床号', dataIndex: 'bedNo' }, { title: '状态', dataIndex: 'status', dict: 'bed_status' }]}
            fields={[{ name: 'bedNo', label: '床号', required: true }]}
          />
        ) : null}
      </div>
    </Space>
  )
}
