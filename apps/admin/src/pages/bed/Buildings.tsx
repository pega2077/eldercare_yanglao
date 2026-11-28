import { useQuery } from '@tanstack/react-query'
import { Select } from 'antd'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { SimpleList } from '../../components/SimpleList'

export function Buildings() {
  const buildings = useQuery({ queryKey: ['Buildings'], queryFn: () => apiGet<{ id: string; name: string }[]>('/api/bed/buildings') })
  const [buildingId, setBuildingId] = useState<string>()
  const current = buildingId ?? buildings.data?.[0]?.id
  return (
    <div>
      <SimpleList
        title="楼栋"
        path="/api/bed/buildings"
        createPath="/api/bed/buildings"
        editPath="/api/bed/buildings"
        queryKey="Buildings"
        perm="bed:setting:edit"
        viewCode="bed:setting:view"
        module="bed"
        columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '排序', dataIndex: 'sortNo' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
        fields={[
          { name: 'code', label: '编码', required: true, when: 'create' },
          { name: 'name', label: '名称', required: true },
          { name: 'sortNo', label: '排序', kind: 'number', precision: 0 },
          { name: 'status', label: '状态', required: true, kind: 'dict', dict: 'org_status' },
        ]}
        actions={[{ label: '删除', perm: 'bed:setting:edit', danger: true, run: (row) => apiSend('delete', `/api/bed/buildings/${String(row.id)}`) }]}
      />
      <div style={{ marginTop: 24 }}>
        <Select
          style={{ width: 220, marginBottom: 12 }}
          placeholder="选择楼栋"
          value={current}
          onChange={setBuildingId}
          options={(buildings.data ?? []).map((item) => ({ value: item.id, label: item.name }))}
        />
        {current ? (
          <SimpleList
            title="楼层"
            path="/api/bed/floors"
            createPath="/api/bed/floors"
            editPath="/api/bed/floors"
            queryKey={`Floors-${current}`}
            params={{ buildingId: current }}
            perm="bed:setting:edit"
            viewCode="bed:setting:view"
            module="bed"
            prepare={(values) => ({ ...values, buildingId: current })}
            columns={[{ title: '编码', dataIndex: 'code' }, { title: '名称', dataIndex: 'name' }, { title: '排序', dataIndex: 'sortNo' }, { title: '状态', dataIndex: 'status', dict: 'org_status' }]}
            fields={[
              { name: 'code', label: '编码', required: true, when: 'create' },
              { name: 'name', label: '名称', required: true },
              { name: 'sortNo', label: '排序', kind: 'number', precision: 0 },
              { name: 'status', label: '状态', required: true, kind: 'dict', dict: 'org_status' },
            ]}
            actions={[{ label: '删除', perm: 'bed:setting:edit', danger: true, run: (row) => apiSend('delete', `/api/bed/floors/${String(row.id)}`) }]}
          />
        ) : null}
      </div>
    </div>
  )
}
