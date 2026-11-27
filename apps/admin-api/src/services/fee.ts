import { BIZ_PREFIX } from '@yanglao/shared'
import { actor } from '../lib/context.js'
import { ApiError, requireReason } from '../lib/errors.js'
import { blocked, changed, removed } from '../lib/revise.js'
import { addDays, parseDate, periodOf } from '../lib/ids.js'
import { getDb, rethrow, transaction, type Db } from '../repositories/db.js'
import { assertOrgWritable } from './access.js'
import { auditLog } from './audit.js'
import { allocateNo } from './tenant.js'

const org = () => actor().orgId

export async function listItems() {
  return getDb().feeItem.findMany({ where: { orgId: org(), deleted: false }, orderBy: { code: 'asc' } })
}

export async function createItem(input: { code: string; name: string; category: string; chargeCycle: string }) {
  await assertOrgWritable()
  try {
    const row = await getDb().feeItem.create({
      data: { orgId: org(), ...input, status: 'enabled', createdBy: actor().userId },
    })
    await auditLog({ module: 'fee', action: 'create', bizType: 'item', bizId: row.id, summary: row.name })
    return row
  } catch (error) {
    rethrow(error)
  }
}

export async function updateItem(id: bigint, version: number, input: { name?: string; category?: string; chargeCycle?: string; status?: string }) {
  const result = await getDb().feeItem.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: { name: input.name, category: input.category, chargeCycle: input.chargeCycle, status: input.status, updatedBy: actor().userId, version: { increment: 1 } },
  })
  changed(result.count)
  await auditLog({ module: 'fee', action: 'edit', bizType: 'item', bizId: id, summary: '更新收费项目' })
  return getDb().feeItem.findFirst({ where: { id } })
}

export async function deleteItem(id: bigint) {
  const db = getDb()
  const [standards, plans, bills, careItems] = await Promise.all([
    db.feeStandard.count({ where: { feeItemId: id, deleted: false } }),
    db.feeElderPlan.count({ where: { feeItemId: id, deleted: false } }),
    db.feeBillItem.count({ where: { feeItemId: id } }),
    db.careItem.count({ where: { feeItemId: id, deleted: false } }),
  ])
  blocked(standards + plans + bills + careItems, '收费项目已被使用，只能停用')
  const result = await db.feeItem.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'fee', action: 'delete', bizType: 'item', bizId: id, summary: '删除收费项目' })
}

export async function listStandards(feeItemId?: string) {
  return getDb().feeStandard.findMany({
    where: { orgId: org(), deleted: false, ...(feeItemId ? { feeItemId: BigInt(feeItemId) } : {}) },
    orderBy: { effectiveFrom: 'desc' },
  })
}

export async function createStandard(input: { feeItemId: string; roomTypeId?: string; careLevelId?: string; price: string; effectiveFrom: string; effectiveTo?: string }) {
  await assertOrgWritable()
  const row = await getDb().feeStandard.create({
    data: {
      orgId: org(),
      feeItemId: BigInt(input.feeItemId),
      roomTypeId: input.roomTypeId ? BigInt(input.roomTypeId) : null,
      careLevelId: input.careLevelId ? BigInt(input.careLevelId) : null,
      price: input.price,
      effectiveFrom: parseDate(input.effectiveFrom),
      effectiveTo: input.effectiveTo ? parseDate(input.effectiveTo) : null,
      createdBy: actor().userId,
    },
  })
  await auditLog({ module: 'fee', action: 'create', bizType: 'standard', bizId: row.id, summary: input.price })
  return row
}

export async function listDeposits() {
  return getDb().feeDeposit.findMany({ where: { orgId: org(), deleted: false }, orderBy: { id: 'desc' } })
}

async function depositTxn(id: bigint, txnType: 'collect' | 'deduct' | 'refund', amount: string, remark?: string) {
  const value = Number(amount)
  if (!(value > 0)) throw new ApiError(400, '金额必须大于 0')
  return transaction(async (db) => {
    const deposit = await db.feeDeposit.findFirst({ where: { id, orgId: org(), deleted: false } })
    if (!deposit) throw new ApiError(404, '押金账户不存在')
    const balance = Number(deposit.amountBalance)
    if (txnType !== 'collect' && value > balance) throw new ApiError(400, '金额大于押金余额')
    const next = txnType === 'collect' ? balance + value : balance - value
    await db.feeDeposit.update({ where: { id }, data: { amountBalance: next.toFixed(2), updatedBy: actor().userId } })
    await db.feeDepositTxn.create({ data: { depositId: id, txnType, amount, operatorId: actor().userId, remark } })
    return db.feeDeposit.findFirst({ where: { id } })
  })
}

export async function collectDeposit(id: bigint, amount: string) {
  const row = await depositTxn(id, 'collect', amount)
  await auditLog({ module: 'fee', action: 'collect', bizType: 'deposit', bizId: id, summary: amount })
  return row
}

export async function deductDeposit(id: bigint, amount: string, reason?: string) {
  const row = await depositTxn(id, 'deduct', amount, reason)
  await auditLog({ module: 'fee', action: 'deduct', bizType: 'deposit', bizId: id, summary: amount, reason })
  return row
}

export async function refundDeposit(id: bigint, amount: string, reason?: string) {
  const row = await depositTxn(id, 'refund', amount, reason)
  await auditLog({ module: 'fee', action: 'refund', bizType: 'deposit', bizId: id, summary: amount, reason })
  return row
}

export async function accountOf(admissionId: bigint) {
  return getDb().feeAccount.findFirst({
    where: { admissionId, orgId: org(), deleted: false },
    include: { txns: { orderBy: { txnAt: 'desc' } } },
  })
}

async function buildDraft(db: Db, admissionId: bigint, period: string) {
  const existing = await db.feeBill.findFirst({
    where: { admissionId, period, deleted: false, status: { not: 'void' } },
  })
  if (existing) throw new ApiError(409, '该账期已有账单')
  const admission = await db.chkAdmission.findFirst({ where: { id: admissionId, orgId: org(), deleted: false } })
  if (!admission) throw new ApiError(404, '入住不存在')
  const [year, month] = period.split('-').map(Number)
  const start = new Date(Date.UTC(year ?? 2000, (month ?? 1) - 1, 1))
  const end = addDays(new Date(Date.UTC(year ?? 2000, month ?? 1, 1)), -1)
  const plans = await db.feeElderPlan.findMany({
    where: { admissionId, deleted: false, startDate: { lte: end }, OR: [{ endDate: null }, { endDate: { gte: start } }] },
  })
  const services = await db.careServiceRecord.findMany({
    where: { admissionId, chargeable: true, billItemId: null, deleted: false, serviceAt: { gte: start, lte: end } },
  })
  const billNo = await allocateNo(db, BIZ_PREFIX.bill, async (head) => {
    const latest = await db.feeBill.findFirst({ where: { orgId: org(), billNo: { startsWith: head } }, orderBy: { billNo: 'desc' } })
    return latest?.billNo ?? null
  })
  const bill = await db.feeBill.create({
    data: {
      orgId: org(),
      admissionId,
      billNo,
      period,
      status: 'draft',
      dueDate: addDays(end, 10),
      createdBy: actor().userId,
    },
  })
  let total = 0
  for (const plan of plans) {
    const amount = Number(plan.price)
    total += amount
    await db.feeBillItem.create({
      data: { billId: bill.id, feeItemId: plan.feeItemId, sourceType: 'plan', sourceId: plan.id, amount: amount.toFixed(2), periodStart: start, periodEnd: end },
    })
  }
  for (const service of services) {
    const amount = Number(service.quantity)
    total += amount
    const item = await db.feeBillItem.create({
      data: { billId: bill.id, sourceType: 'service', sourceId: service.id, amount: amount.toFixed(2), periodStart: start, periodEnd: end },
    })
    await db.careServiceRecord.update({ where: { id: service.id }, data: { billItemId: item.id } })
  }
  return db.feeBill.update({ where: { id: bill.id }, data: { totalAmount: total.toFixed(2) } })
}

export async function generateBills(period?: string) {
  await assertOrgWritable()
  const target = period ?? periodOf(addDays(new Date(), -1))
  const admissions = await getDb().chkAdmission.findMany({
    where: { orgId: org(), deleted: false, status: { in: ['in_residence', 'on_leave', 'discharged'] } },
  })
  const bills = []
  for (const admission of admissions) {
    const exists = await getDb().feeBill.findFirst({ where: { admissionId: admission.id, period: target, deleted: false, status: { not: 'void' } } })
    if (exists) {
      if (period) throw new ApiError(409, '该账期已有账单')
      continue
    }
    bills.push(await transaction((db) => buildDraft(db, admission.id, target)))
  }
  await auditLog({ module: 'fee', action: 'generate', bizType: 'bill', summary: target })
  return bills
}

export async function issueBill(id: bigint) {
  const bill = await getDb().feeBill.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!bill || bill.status !== 'draft') throw new ApiError(400, '只有草稿可以出账')
  await getDb().feeBill.update({ where: { id }, data: { status: 'issued', updatedBy: actor().userId } })
  await auditLog({ module: 'fee', action: 'issue', bizType: 'bill', bizId: id, summary: bill.billNo })
}

export async function voidBill(id: bigint, reason: string) {
  requireReason(reason, '作废必须填写原因')
  await getDb().feeBill.updateMany({ where: { id, orgId: org(), deleted: false }, data: { status: 'void', updatedBy: actor().userId } })
  await auditLog({ module: 'fee', action: 'void', bizType: 'bill', bizId: id, summary: '作废账单', reason })
}

export async function adjustBill(id: bigint, input: { itemId: string; amount: string; reason: string }) {
  requireReason(input.reason, '金额调整必须填写原因')
  const item = await getDb().feeBillItem.findFirst({ where: { id: BigInt(input.itemId), billId: id } })
  if (!item) throw new ApiError(404, '明细不存在')
  const delta = Number(input.amount) - Number(item.amount)
  await transaction(async (db) => {
    await db.feeBillItem.create({
      data: {
        billId: id,
        feeItemId: item.feeItemId,
        sourceType: item.sourceType,
        sourceId: item.sourceId,
        amount: delta.toFixed(2),
        remark: input.reason,
        adjustsItemId: item.id,
      },
    })
    const bill = await db.feeBill.findFirst({ where: { id } })
    if (!bill) throw new ApiError(404, '账单不存在')
    await db.feeBill.update({ where: { id }, data: { totalAmount: (Number(bill.totalAmount) + delta).toFixed(2), updatedBy: actor().userId } })
  })
  await auditLog({ module: 'fee', action: 'adjust', bizType: 'bill', bizId: id, summary: input.amount, reason: input.reason })
}

export async function listBills(query: { page: number; pageSize: number; status?: string; period?: string }) {
  const where = { orgId: org(), deleted: false, ...(query.status ? { status: query.status } : {}), ...(query.period ? { period: query.period } : {}) }
  const db = getDb()
  const [total, list] = await Promise.all([
    db.feeBill.count({ where }),
    db.feeBill.findMany({ where, skip: (query.page - 1) * query.pageSize, take: query.pageSize, orderBy: { id: 'desc' }, include: { items: true } }),
  ])
  return { total, page: query.page, pageSize: query.pageSize, list }
}

export async function pay(input: { admissionId: string; billId?: string; amount: string; payMethod: string }) {
  await assertOrgWritable()
  const row = await transaction(async (db) => {
    const payNo = await allocateNo(db, BIZ_PREFIX.payment, async (head) => {
      const latest = await db.feePayment.findFirst({ where: { orgId: org(), payNo: { startsWith: head } }, orderBy: { payNo: 'desc' } })
      return latest?.payNo ?? null
    })
    const payment = await db.feePayment.create({
      data: {
        orgId: org(),
        admissionId: BigInt(input.admissionId),
        billId: input.billId ? BigInt(input.billId) : null,
        payNo,
        amount: input.amount,
        payMethod: input.payMethod,
        payAt: new Date(),
        operatorId: actor().userId,
        status: 'confirmed',
        createdBy: actor().userId,
      },
    })
    const account = await db.feeAccount.findFirst({ where: { admissionId: BigInt(input.admissionId) } })
    if (account) {
      await db.feeAccount.update({ where: { id: account.id }, data: { balance: (Number(account.balance) + Number(input.amount)).toFixed(2) } })
      await db.feeAccountTxn.create({
        data: { accountId: account.id, txnType: 'payment', amount: input.amount, direction: 'in', bizType: 'payment', bizId: payment.id, operatorId: actor().userId },
      })
    }
    if (input.billId) {
      const bill = await db.feeBill.findFirst({ where: { id: BigInt(input.billId), deleted: false } })
      if (!bill || bill.status === 'void') throw new ApiError(400, '账单不可收款')
      const paid = Number(bill.paidAmount) + Number(input.amount)
      const status = paid >= Number(bill.totalAmount) ? 'paid' : 'partial'
      await db.feeBill.update({ where: { id: bill.id }, data: { paidAmount: paid.toFixed(2), status, updatedBy: actor().userId } })
    }
    return payment
  })
  await auditLog({ module: 'fee', action: 'pay', bizType: 'payment', bizId: row.id, summary: input.amount })
  return row
}

export async function refundPayment(input: { admissionId: string; paymentId?: string; amount: string; reason: string }) {
  requireReason(input.reason, '退款必须填写原因')
  const row = await getDb().feeRefund.create({
    data: {
      orgId: org(),
      admissionId: BigInt(input.admissionId),
      paymentId: input.paymentId ? BigInt(input.paymentId) : null,
      amount: input.amount,
      reason: input.reason,
      refundAt: new Date(),
      status: 'confirmed',
      operatorId: actor().userId,
      createdBy: actor().userId,
    },
  })
  await auditLog({ module: 'fee', action: 'refund', bizType: 'refund', bizId: row.id, summary: input.amount, reason: input.reason })
  return row
}

export async function sendNotice(input: { admissionId: string; billId?: string; amount: string; dueDate?: string; channel?: string }) {
  const row = await transaction(async (db) => {
    const noticeNo = await allocateNo(db, BIZ_PREFIX.notice, async (head) => {
      const latest = await db.feeNotice.findFirst({ where: { orgId: org(), noticeNo: { startsWith: head } }, orderBy: { noticeNo: 'desc' } })
      return latest?.noticeNo ?? null
    })
    return db.feeNotice.create({
      data: {
        orgId: org(),
        admissionId: BigInt(input.admissionId),
        billId: input.billId ? BigInt(input.billId) : null,
        noticeNo,
        amount: input.amount,
        dueDate: input.dueDate ? parseDate(input.dueDate) : null,
        channel: input.channel,
        sentAt: new Date(),
        status: 'sent',
        createdBy: actor().userId,
      },
    })
  })
  await auditLog({ module: 'fee', action: 'notice', bizType: 'notice', bizId: row.id, summary: row.noticeNo })
  return row
}

export async function settle(input: { admissionId: string; settleDate: string }) {
  await assertOrgWritable()
  const reason = '出院结算'
  const row = await transaction(async (db) => {
    const admission = await db.chkAdmission.findFirst({ where: { id: BigInt(input.admissionId), orgId: org(), deleted: false }, include: { discharge: true, deposit: true, account: true } })
    if (!admission) throw new ApiError(404, '入住不存在')
    if (!['discharged', 'settled'].includes(admission.status)) throw new ApiError(400, '请先办理出院登记')
    const bills = await db.feeBill.findMany({ where: { admissionId: admission.id, deleted: false, status: { notIn: ['void', 'draft'] } } })
    const totalDue = bills.reduce((sum, bill) => sum + Number(bill.totalAmount), 0)
    const totalPaid = bills.reduce((sum, bill) => sum + Number(bill.paidAmount), 0)
    const depositRefund = Number(admission.deposit?.amountBalance ?? 0)
    const balanceDue = Math.max(0, totalDue - totalPaid - depositRefund)
    const settlement = await db.feeSettlement.upsert({
      where: { admissionId: admission.id },
      update: { settleDate: parseDate(input.settleDate), totalDue: totalDue.toFixed(2), totalPaid: totalPaid.toFixed(2), depositRefund: depositRefund.toFixed(2), balanceDue: balanceDue.toFixed(2), status: balanceDue === 0 ? 'settled' : 'open' },
      create: {
        orgId: org(),
        admissionId: admission.id,
        dischargeId: admission.discharge?.id,
        settleDate: parseDate(input.settleDate),
        totalDue: totalDue.toFixed(2),
        totalPaid: totalPaid.toFixed(2),
        depositRefund: depositRefund.toFixed(2),
        balanceDue: balanceDue.toFixed(2),
        status: balanceDue === 0 ? 'settled' : 'open',
        createdBy: actor().userId,
      },
    })
    if (balanceDue === 0) {
      await db.chkAdmission.update({ where: { id: admission.id }, data: { status: 'settled', updatedBy: actor().userId } })
    } else if (admission.account) {
      await db.feeAccount.update({ where: { id: admission.account.id }, data: { balance: (-balanceDue).toFixed(2) } })
    }
    return settlement
  })
  await auditLog({ module: 'fee', action: 'settle', bizType: 'settlement', bizId: row.id, summary: '出院结算', reason })
  return row
}

export async function remindFeeDue() {
  const today = parseDate(new Date().toISOString())
  const soon = addDays(today, 3)
  const bills = await getDb().feeBill.findMany({ where: { deleted: false, status: { in: ['issued', 'partial'] }, dueDate: { lte: soon, gte: today } } })
  for (const bill of bills) {
    const exists = await getDb().sysReminder.findFirst({ where: { bizType: 'fee_bill', bizId: bill.id, remindType: 'fee_due', deleted: false } })
    if (exists) continue
    await getDb().sysReminder.create({
      data: { orgId: bill.orgId, remindType: 'fee_due', bizType: 'fee_bill', bizId: bill.id, title: '缴费到期', content: bill.billNo, remindAt: new Date(), status: 'pending' },
    })
  }
}
