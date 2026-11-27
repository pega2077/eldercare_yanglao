import { actor } from '../lib/context.js'
import { ApiError, requireReason } from '../lib/errors.js'
import { parseDate } from '../lib/ids.js'
import { getDb } from '../repositories/db.js'
import { auditLog } from './audit.js'

function orgWhere() {
  if (actor().dataScope === 'group') return {}
  return { orgId: actor().orgId }
}

export function assertReportScope(group?: string) {
  if (group === '1' && actor().dataScope !== 'group') throw new ApiError(403, '没有集团汇总权限')
  return group === '1' && actor().dataScope === 'group' ? {} : { orgId: actor().orgId }
}

export async function elders() {
  return getDb().vRptElder.findMany({ where: orgWhere() })
}

export async function employees() {
  return getDb().vRptEmployee.findMany({ where: orgWhere() })
}

export async function flow(from?: string, to?: string) {
  return getDb().vRptFlow.findMany({
    where: { ...orgWhere(), ...(from || to ? { statDate: { gte: from ? parseDate(from) : undefined, lte: to ? parseDate(to) : undefined } } : {}) },
  })
}

export async function occupancy() {
  const rows = await getDb().vRptOccupancy.findMany({ where: orgWhere() })
  return rows.map((row) => ({
    ...row,
    label: Number(row.bedEnabled) === 0 ? '暂无启用床位' : undefined,
  }))
}

export async function reception(from?: string, to?: string) {
  return getDb().vRptReception.findMany({
    where: { ...orgWhere(), ...(from || to ? { statDate: { gte: from ? parseDate(from) : undefined, lte: to ? parseDate(to) : undefined } } : {}) },
  })
}

export async function visits() {
  return getDb().vRptReception.findMany({ where: { ...orgWhere(), kind: 'visit' } })
}

export async function income() {
  return getDb().vRptIncome.findMany({ where: orgWhere() })
}

export async function arrears() {
  return getDb().vRptArrears.findMany({ where: orgWhere(), orderBy: { ageDays: 'desc' } })
}

export async function exportReport(report: string, reason: string) {
  requireReason(reason, '导出必须填写原因')
  await auditLog({ module: 'rpt', action: 'export', bizType: 'report', summary: report, reason })
  const loaders: Record<string, () => Promise<unknown>> = {
    elders, employees, flow: () => flow(), occupancy, reception: () => reception(), visits, income, arrears,
  }
  const loader = loaders[report]
  if (!loader) throw new ApiError(404, '报表不存在')
  return loader()
}

export async function writeDailySnapshot(statDate = parseDate(new Date(Date.now() - 86400000).toISOString())) {
  const orgs = await getDb().orgInstitution.findMany({ where: { orgType: 'institution', deleted: false } })
  for (const item of orgs) {
    const occupancyRow = await getDb().vRptOccupancy.findFirst({ where: { orgId: item.id } })
    const admissions = await getDb().chkAdmission.findMany({ where: { orgId: item.id, deleted: false } })
    const inResidence = admissions.filter((row) => row.status === 'in_residence').length
    const onLeave = admissions.filter((row) => row.status === 'on_leave').length
    const bills = await getDb().feeBill.findMany({ where: { orgId: item.id, deleted: false, status: { notIn: ['void', 'draft'] }, createdAt: { gte: statDate, lt: new Date(statDate.getTime() + 86400000) } } })
    const payments = await getDb().feePayment.findMany({ where: { orgId: item.id, deleted: false, status: 'confirmed', payAt: { gte: statDate, lt: new Date(statDate.getTime() + 86400000) } } })
    const deposits = await getDb().feeDeposit.findMany({ where: { orgId: item.id, deleted: false } })
    const data = {
      bedEnabled: Number(occupancyRow?.bedEnabled ?? 0),
      bedOccupied: Number(occupancyRow?.bedOccupied ?? 0),
      bedReserved: Number(occupancyRow?.bedReserved ?? 0),
      bedCleaning: Number(occupancyRow?.bedCleaning ?? 0),
      inResidenceCount: inResidence,
      onLeaveCount: onLeave,
      admitCount: admissions.filter((row) => row.admitDate.getTime() === statDate.getTime()).length,
      dischargeCount: 0,
      receivableAmount: bills.reduce((sum, bill) => sum + Number(bill.totalAmount), 0).toFixed(2),
      receivedAmount: payments.reduce((sum, pay) => sum + Number(pay.amount), 0).toFixed(2),
      arrearsAmount: bills.reduce((sum, bill) => sum + Math.max(0, Number(bill.totalAmount) - Number(bill.paidAmount)), 0).toFixed(2),
      depositBalance: deposits.reduce((sum, deposit) => sum + Number(deposit.amountBalance), 0).toFixed(2),
    }
    await getDb().rptDailySnapshot.upsert({
      where: { orgId_statDate: { orgId: item.id, statDate } },
      update: data,
      create: { orgId: item.id, statDate, ...data },
    })
  }
}
