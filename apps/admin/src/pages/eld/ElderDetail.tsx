import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ATTACHMENT_BIZ, DICTS, type Page } from '@yanglao/shared'
import { Button, Col, DatePicker, Descriptions, Form, Image, Input, Modal, Popconfirm, Row, Select, Space, Switch, Table, Tabs, message } from 'antd'
import type { Dayjs } from 'dayjs'
import { useParams } from 'react-router-dom'
import { useState } from 'react'
import { apiGet, apiSend } from '../../api'
import { formatFileSize, readDate, showCell, toPickerValue } from '../../components/display'
import { FileUpload, type AttachmentRecord } from '../../components/FileUpload'
import { Perm } from '../../components/Perm'

const GENDER = DICTS.find((item) => item.code === 'gender')?.items.map((item) => ({ value: item.code, label: item.label })) ?? []
const MARITAL = [
  { value: 'unmarried', label: '未婚' },
  { value: 'married', label: '已婚' },
  { value: 'divorced', label: '离异' },
  { value: 'widowed', label: '丧偶' },
]
const BLOOD = [
  { value: 'A', label: 'A型' },
  { value: 'B', label: 'B型' },
  { value: 'AB', label: 'AB型' },
  { value: 'O', label: 'O型' },
  { value: 'unknown', label: '不详' },
]

interface Contact { id: string; name: string; relation: string | null; phone: string | null; isEmergency: boolean }
interface Named { id: string; name?: string; title?: string; diagnosis?: string; content?: string; drugName?: string }
interface ProfileForm {
  name: string
  gender?: string
  birthDate?: Dayjs
  idCard?: string
  nation?: string
  maritalStatus?: string
  bloodType?: string
  phone?: string
  address?: string
  allergy?: string
  careLevelId?: string
  missingContactReason?: string
  remark?: string
}
interface Elder {
  archiveNo: string
  name: string
  gender: string | null
  birthDate: string | null
  idCard: string | null
  nation: string | null
  maritalStatus: string | null
  bloodType: string | null
  phone: string | null
  address: string | null
  photoUrl: string | null
  careLevelId: string | null
  careLevel: { id: string; name: string } | null
  allergy: string | null
  remark: string | null
  missingContactReason: string | null
  status: string
  version: number
  contacts: Contact[]
  medicalRecords: { id: string; diagnosis: string; recordDate: string }[]
  prescriptions: { id: string; items: { drugName: string }[] }[]
  lifeEvents: { id: string; title: string; eventDate: string; eventType: string }[]
  examRecords: { id: string; examDate: string; conclusion: string | null }[]
  dietPlans: Named[]
  taboos: { id: string; content: string }[]
}

function choice(options: { value: string; label: string }[], value: string | null | undefined) {
  if (value == null || value === '') return '-'
  return options.find((item) => item.value === value)?.label ?? value
}

function textOf(value: string | null | undefined) {
  return value == null || value.trim() === '' ? '-' : value
}

export function ElderDetail() {
  const { id = '' } = useParams()
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['elder', id], queryFn: () => apiGet<Elder>(`/api/elders/${id}`) })
  const items = useQuery({ queryKey: ['exam-items'], queryFn: () => apiGet<{ id: string; name: string; status: string }[]>('/api/eld/exam-items') })
  const levels = useQuery({ queryKey: ['care-levels'], queryFn: () => apiGet<{ id: string; name: string; status: string }[]>('/api/care/levels') })
  const photos = useQuery({
    queryKey: ['attachments', ATTACHMENT_BIZ.elderPhoto, id],
    queryFn: () => apiGet<Page<AttachmentRecord>>('/api/sys/attachments', {
      bizType: ATTACHMENT_BIZ.elderPhoto,
      bizId: id,
      page: 1,
      pageSize: 1,
    }),
  })
  const files = useQuery({
    queryKey: ['attachments', ATTACHMENT_BIZ.elderFile, id],
    queryFn: () => apiGet<Page<AttachmentRecord>>('/api/sys/attachments', {
      bizType: ATTACHMENT_BIZ.elderFile,
      bizId: id,
      page: 1,
      pageSize: 50,
    }),
  })
  const elder = query.data
  const currentPhoto = photos.data?.list[0]
  const [editing, setEditing] = useState(false)
  const [contact, setContact] = useState<Contact | null>(null)
  const [profileForm] = Form.useForm<ProfileForm>()
  const [contactForm] = Form.useForm<{ name: string; relation?: string; phone?: string; isEmergency?: boolean }>()
  const hasEmergency = (elder?.contacts ?? []).some((item) => item.isEmergency)
  const levelOptions = (levels.data ?? []).filter((item) => item.status !== 'disabled').map((item) => ({ value: item.id, label: item.name }))
  if (elder?.careLevel && !levelOptions.some((item) => item.value === elder.careLevel?.id)) {
    levelOptions.unshift({ value: elder.careLevel.id, label: elder.careLevel.name })
  }
  function openProfile() {
    profileForm.setFieldsValue({
      name: elder?.name,
      gender: elder?.gender ?? undefined,
      birthDate: toPickerValue('date', elder?.birthDate) as Dayjs | undefined,
      idCard: elder?.idCard ?? undefined,
      nation: elder?.nation ?? undefined,
      maritalStatus: elder?.maritalStatus ?? undefined,
      bloodType: elder?.bloodType ?? undefined,
      phone: elder?.phone ?? undefined,
      address: elder?.address ?? undefined,
      allergy: elder?.allergy ?? undefined,
      careLevelId: elder?.careLevelId ?? undefined,
      missingContactReason: elder?.missingContactReason ?? undefined,
      remark: elder?.remark ?? undefined,
    })
    setEditing(true)
  }
  async function refresh() {
    await client.invalidateQueries({ queryKey: ['elder', id] })
    await client.invalidateQueries({ queryKey: ['attachments'] })
  }
  async function removeAttachment(row: AttachmentRecord) {
    await apiSend('delete', `/api/sys/attachments/${row.id}`, { version: row.version })
    message.success('已删除')
    await refresh()
  }
  return (
    <div>
      <h2>{textOf(elder?.name)}</h2>
      <Modal
        title="编辑档案"
        open={editing}
        width={760}
        onCancel={() => setEditing(false)}
        onOk={() => profileForm.submit()}
        okText="保存"
        destroyOnClose
      >
        <Form
          form={profileForm}
          layout="vertical"
          onFinish={async (values) => {
            try {
              await apiSend('patch', `/api/elders/${id}`, {
                version: elder?.version ?? 0,
                name: values.name,
                gender: values.gender ?? null,
                birthDate: readDate(values.birthDate) ?? null,
                idCard: values.idCard ?? null,
                nation: values.nation ?? null,
                maritalStatus: values.maritalStatus ?? null,
                bloodType: values.bloodType ?? null,
                phone: values.phone ?? null,
                address: values.address ?? null,
                allergy: values.allergy ?? null,
                careLevelId: values.careLevelId ?? null,
                missingContactReason: values.missingContactReason ?? null,
                remark: values.remark ?? null,
              })
              message.success('已保存档案')
              setEditing(false)
              await refresh()
            } catch (error) {
              message.error(error instanceof Error ? error.message : '保存失败')
            }
          }}
        >
          <Row gutter={16}>
            <Col span={12}><Form.Item name="name" label="姓名" rules={[{ required: true, message: '请填写姓名' }]}><Input maxLength={50} /></Form.Item></Col>
            <Col span={12}><Form.Item name="gender" label="性别"><Select allowClear options={GENDER} /></Form.Item></Col>
            <Col span={12}><Form.Item name="birthDate" label="出生日期"><DatePicker style={{ width: '100%' }} /></Form.Item></Col>
            <Col span={12}><Form.Item name="idCard" label="证件号"><Input maxLength={32} /></Form.Item></Col>
            <Col span={12}><Form.Item name="phone" label="电话"><Input maxLength={30} /></Form.Item></Col>
            <Col span={12}><Form.Item name="nation" label="民族"><Input maxLength={32} /></Form.Item></Col>
            <Col span={12}><Form.Item name="maritalStatus" label="婚姻状况"><Select allowClear options={MARITAL} /></Form.Item></Col>
            <Col span={12}><Form.Item name="bloodType" label="血型"><Select allowClear options={BLOOD} /></Form.Item></Col>
            <Col span={12}><Form.Item name="careLevelId" label="护理等级"><Select allowClear options={levelOptions} /></Form.Item></Col>
            <Col span={12}>
              <Form.Item name="missingContactReason" label="待补原因" rules={hasEmergency ? [] : [{ required: true, message: '无紧急联系人时必须填写待补原因' }]}>
                <Input maxLength={200} />
              </Form.Item>
            </Col>
            <Col span={24}><Form.Item name="address" label="地址"><Input maxLength={200} /></Form.Item></Col>
            <Col span={24}><Form.Item name="allergy" label="过敏史"><Input.TextArea rows={2} maxLength={500} /></Form.Item></Col>
            <Col span={24}>
              <Form.Item label="照片">
                {elder?.photoUrl ? <Image src={elder.photoUrl} width={96} style={{ marginBottom: 8 }} /> : null}
                <FileUpload
                  bizType={ATTACHMENT_BIZ.elderPhoto}
                  bizId={id}
                  kind="image"
                  onUploaded={async () => {
                    message.success('已上传照片')
                    await refresh()
                  }}
                />
              </Form.Item>
            </Col>
            <Col span={24}><Form.Item name="remark" label="备注"><Input.TextArea rows={2} maxLength={500} /></Form.Item></Col>
          </Row>
        </Form>
      </Modal>
      <Tabs
        style={{ marginTop: 16 }}
        items={[
          {
            key: 'profile',
            label: '档案',
            children: (
              <>
                <Perm code="eld:profile:edit">
                  <div style={{ marginBottom: 12 }}>
                    <Button type="primary" onClick={openProfile}>编辑档案</Button>
                  </div>
                </Perm>
                <Descriptions bordered column={2}>
                  <Descriptions.Item label="档案号">{textOf(elder?.archiveNo)}</Descriptions.Item>
                  <Descriptions.Item label="姓名">{textOf(elder?.name)}</Descriptions.Item>
                  <Descriptions.Item label="性别">{showCell(elder?.gender, { dict: 'gender' })}</Descriptions.Item>
                  <Descriptions.Item label="出生日期">{showCell(elder?.birthDate, { kind: 'date' })}</Descriptions.Item>
                  <Descriptions.Item label="证件号">{textOf(elder?.idCard)}</Descriptions.Item>
                  <Descriptions.Item label="电话">{textOf(elder?.phone)}</Descriptions.Item>
                  <Descriptions.Item label="民族">{textOf(elder?.nation)}</Descriptions.Item>
                  <Descriptions.Item label="婚姻状况">{choice(MARITAL, elder?.maritalStatus)}</Descriptions.Item>
                  <Descriptions.Item label="血型">{choice(BLOOD, elder?.bloodType)}</Descriptions.Item>
                  <Descriptions.Item label="护理等级">{textOf(elder?.careLevel?.name)}</Descriptions.Item>
                  <Descriptions.Item label="地址" span={2}>{textOf(elder?.address)}</Descriptions.Item>
                  <Descriptions.Item label="过敏史" span={2}>{textOf(elder?.allergy)}</Descriptions.Item>
                  <Descriptions.Item label="照片" span={2}>
                    {elder?.photoUrl ? (
                      <Space>
                        <Image src={elder.photoUrl} width={96} />
                        {currentPhoto ? (
                          <Perm code="eld:profile:edit">
                            <Popconfirm title="确定删除照片？" onConfirm={async () => {
                              try {
                                await removeAttachment(currentPhoto)
                              } catch (error) {
                                message.error(error instanceof Error ? error.message : '删除失败')
                              }
                            }}>
                              <Button size="small" danger>删除照片</Button>
                            </Popconfirm>
                          </Perm>
                        ) : null}
                      </Space>
                    ) : '-'}
                  </Descriptions.Item>
                  <Descriptions.Item label="状态">{showCell(elder?.status, { dict: 'elder_status' })}</Descriptions.Item>
                  <Descriptions.Item label="待补原因">{textOf(elder?.missingContactReason)}</Descriptions.Item>
                  <Descriptions.Item label="备注" span={2}>{textOf(elder?.remark)}</Descriptions.Item>
                </Descriptions>
              </>
            ),
          },
          {
            key: 'contacts',
            label: '联系人',
            children: (
              <>
                <Perm code="eld:profile:edit">
                  <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { name: string; relation?: string; phone?: string; isEmergency?: boolean }) => {
                    await apiSend('post', `/api/elders/${id}/contacts`, values)
                    message.success('已保存联系人')
                    await refresh()
                  }}>
                    <Form.Item name="name" rules={[{ required: true }]}><Input placeholder="姓名" /></Form.Item>
                    <Form.Item name="relation"><Input placeholder="关系" /></Form.Item>
                    <Form.Item name="phone"><Input placeholder="电话" /></Form.Item>
                    <Form.Item name="isEmergency" valuePropName="checked"><Switch checkedChildren="紧急" unCheckedChildren="普通" /></Form.Item>
                    <Button htmlType="submit" type="primary">添加</Button>
                  </Form>
                </Perm>
                <Table
                  rowKey="id"
                  dataSource={elder?.contacts ?? []}
                  pagination={false}
                  columns={[
                    { title: '姓名', dataIndex: 'name' },
                    { title: '关系', dataIndex: 'relation' },
                    { title: '电话', dataIndex: 'phone' },
                    {
                      title: '操作',
                      dataIndex: 'id',
                      render: (_value, row) => (
                        <Perm code="eld:profile:edit">
                          <Space>
                            <Button size="small" onClick={() => { setContact(row); contactForm.setFieldsValue({ name: row.name, relation: row.relation ?? undefined, phone: row.phone ?? undefined, isEmergency: row.isEmergency }) }}>编辑</Button>
                            <Button size="small" danger onClick={async () => {
                              try {
                                await apiSend('delete', `/api/elders/${id}/contacts/${row.id}`)
                                message.success('已删除联系人')
                                await refresh()
                              } catch (error) {
                                message.error(error instanceof Error ? error.message : '删除失败')
                              }
                            }}>删除</Button>
                          </Space>
                        </Perm>
                      ),
                    },
                  ]}
                />
              </>
            ),
          },
          {
            key: 'medical',
            label: '病历药方',
            children: (
              <Perm code="eld:medical:view">
                <Perm code="eld:medical:edit">
                  <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { recordDate: Dayjs; diagnosis: string }) => {
                    await apiSend('post', `/api/elders/${id}/medical-records`, { ...values, recordDate: readDate(values.recordDate) })
                    message.success('已保存病历')
                    await refresh()
                  }}>
                    <Form.Item name="recordDate" rules={[{ required: true, message: '请选择日期' }]}><DatePicker allowClear /></Form.Item>
                    <Form.Item name="diagnosis" rules={[{ required: true }]}><Input placeholder="诊断" /></Form.Item>
                    <Button htmlType="submit">添加病历</Button>
                  </Form>
                  <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { drugName: string }) => {
                    await apiSend('post', `/api/elders/${id}/prescriptions`, { rxDate: new Date().toISOString().slice(0, 10), items: [{ drugName: values.drugName }] })
                    message.success('已保存药方')
                    await refresh()
                  }}>
                    <Form.Item name="drugName" rules={[{ required: true }]}><Input placeholder="药品名称" /></Form.Item>
                    <Button htmlType="submit">添加药方</Button>
                  </Form>
                </Perm>
                <Table rowKey="id" dataSource={elder?.medicalRecords ?? []} pagination={false} columns={[{ title: '日期', dataIndex: 'recordDate', render: (value) => showCell(value, { kind: 'date' }) }, { title: '诊断', dataIndex: 'diagnosis' }]} />
              </Perm>
            ),
          },
          {
            key: 'events',
            label: '老人事件',
            children: (
              <>
                <Perm code="eld:profile:edit">
                  <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { eventDate: Dayjs; eventType: string; title: string }) => {
                    await apiSend('post', `/api/elders/${id}/life-events`, { ...values, eventDate: readDate(values.eventDate) })
                    message.success('已记录')
                    await refresh()
                  }}>
                    <Form.Item name="eventDate" rules={[{ required: true, message: '请选择日期' }]}><DatePicker allowClear /></Form.Item>
                    <Form.Item name="eventType" rules={[{ required: true }]}><Input placeholder="类型" /></Form.Item>
                    <Form.Item name="title" rules={[{ required: true }]}><Input placeholder="标题" /></Form.Item>
                    <Button htmlType="submit">添加</Button>
                  </Form>
                </Perm>
                <Table rowKey="id" dataSource={elder?.lifeEvents ?? []} pagination={false} columns={[{ title: '日期', dataIndex: 'eventDate', render: (value) => showCell(value, { kind: 'date' }) }, { title: '类型', dataIndex: 'eventType' }, { title: '标题', dataIndex: 'title' }]} />
              </>
            ),
          },
          {
            key: 'exam',
            label: '体检',
            children: (
              <>
                <Perm code="eld:exam:edit">
                  <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { examDate: Dayjs; examItemId: string; resultValue?: string }) => {
                    await apiSend('post', `/api/elders/${id}/exams`, { examDate: readDate(values.examDate), results: [{ examItemId: values.examItemId, resultValue: values.resultValue }] })
                    message.success('已保存体检')
                    await refresh()
                  }}>
                    <Form.Item name="examDate" rules={[{ required: true, message: '请选择日期' }]}><DatePicker allowClear /></Form.Item>
                    <Form.Item name="examItemId" rules={[{ required: true }]}>
                      <Select style={{ width: 160 }} placeholder="项目" options={(items.data ?? []).filter((item) => item.status === 'enabled').map((item) => ({ value: item.id, label: item.name }))} />
                    </Form.Item>
                    <Form.Item name="resultValue"><Input placeholder="结果" /></Form.Item>
                    <Button htmlType="submit">添加</Button>
                  </Form>
                </Perm>
                <Table rowKey="id" dataSource={elder?.examRecords ?? []} pagination={false} columns={[{ title: '日期', dataIndex: 'examDate', render: (value) => showCell(value, { kind: 'date' }) }, { title: '结论', dataIndex: 'conclusion', render: (value) => value == null || value === '' ? '-' : String(value) }]} />
              </>
            ),
          },
          {
            key: 'diet',
            label: '膳食',
            children: (
              <>
                <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { content: string }) => {
                  await apiSend('post', '/api/diet/taboos', { elderId: id, content: values.content })
                  message.success('已记录忌口')
                  await refresh()
                }}>
                  <Form.Item name="content" rules={[{ required: true }]}><Input placeholder="忌口内容" /></Form.Item>
                  <Button htmlType="submit">添加忌口</Button>
                </Form>
                <Form layout="inline" style={{ marginBottom: 12 }} onFinish={async (values: { dietType: string; startDate: Dayjs }) => {
                  await apiSend('post', '/api/diet/plans', { elderId: id, dietType: values.dietType, startDate: readDate(values.startDate) })
                  message.success('已保存饮食计划')
                  await refresh()
                }}>
                  <Form.Item name="dietType" rules={[{ required: true }]}><Input placeholder="饮食类型" /></Form.Item>
                  <Form.Item name="startDate" rules={[{ required: true, message: '请选择开始日期' }]}><DatePicker allowClear /></Form.Item>
                  <Button htmlType="submit">添加计划</Button>
                </Form>
                <Table rowKey="id" dataSource={elder?.taboos ?? []} pagination={false} columns={[{ title: '忌口', dataIndex: 'content' }]} />
              </>
            ),
          },
          {
            key: 'files',
            label: '附件',
            children: (
              <>
                <Perm code="eld:profile:edit">
                  <div style={{ marginBottom: 12 }}>
                    <FileUpload
                      bizType={ATTACHMENT_BIZ.elderFile}
                      bizId={id}
                      kind="file"
                      onUploaded={async () => {
                        message.success('已上传附件')
                        await refresh()
                      }}
                    />
                  </div>
                </Perm>
                <Table
                  rowKey="id"
                  loading={files.isLoading}
                  dataSource={files.data?.list ?? []}
                  pagination={false}
                  columns={[
                    { title: '文件名', dataIndex: 'fileName' },
                    { title: '大小', dataIndex: 'fileSize', render: (value: string) => formatFileSize(value) },
                    { title: '上传时间', dataIndex: 'createdAt', render: (value: string) => showCell(value, { kind: 'datetime' }) },
                    {
                      title: '文件',
                      dataIndex: 'fileUrl',
                      render: (value: string, row) => row.mimeType?.startsWith('image/')
                        ? <Image src={value} width={48} />
                        : <a href={value} target="_blank" rel="noreferrer">打开</a>,
                    },
                    {
                      title: '操作',
                      dataIndex: 'id',
                      render: (_value, row) => (
                        <Perm code="eld:profile:edit">
                          <Popconfirm title="确定删除该附件？" onConfirm={async () => {
                            try {
                              await removeAttachment(row)
                            } catch (error) {
                              message.error(error instanceof Error ? error.message : '删除失败')
                            }
                          }}>
                            <Button size="small" danger>删除</Button>
                          </Popconfirm>
                        </Perm>
                      ),
                    },
                  ]}
                />
              </>
            ),
          },
        ]}
      />
      <Modal
        title="编辑联系人"
        open={!!contact}
        onCancel={() => setContact(null)}
        onOk={() => contactForm.submit()}
      >
        <Form
          form={contactForm}
          layout="vertical"
          onFinish={async (values: { name: string; relation?: string; phone?: string; isEmergency?: boolean }) => {
            if (!contact) return
            try {
              await apiSend('patch', `/api/elders/${id}/contacts`, {
                id: contact.id,
                name: values.name,
                relation: values.relation,
                ...(values.phone ? { phone: values.phone } : {}),
                isEmergency: values.isEmergency,
              })
              message.success('已保存联系人')
              setContact(null)
              await refresh()
            } catch (error) {
              message.error(error instanceof Error ? error.message : '保存失败')
            }
          }}
        >
          <Form.Item name="name" label="姓名" rules={[{ required: true, message: '请填写姓名' }]}><Input /></Form.Item>
          <Form.Item name="relation" label="关系"><Input /></Form.Item>
          <Form.Item name="phone" label="电话"><Input maxLength={30} /></Form.Item>
          <Form.Item name="isEmergency" label="紧急联系人" valuePropName="checked"><Switch /></Form.Item>
        </Form>
      </Modal>
    </div>
  )
}
