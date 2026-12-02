import { BIZ_PREFIX } from '@yanglao/shared'
import { actor } from '../lib/context.js'
import { ApiError, requireReason } from '../lib/errors.js'
import { blocked, changed, removed } from '../lib/revise.js'
import { withElderName } from '../lib/elder-name.js'
import { addDays, parseDate } from '../lib/ids.js'
import { getDb, isUniqueViolation, rethrow, transaction, type Db } from '../repositories/db.js'
import { assertOrgWritable } from './access.js'
import { auditLog } from './audit.js'
import { allocateNo } from './tenant.js'

const org = () => actor().orgId

export async function listDrugs() {
  return getDb().medDrug.findMany({ where: { orgId: org(), deleted: false }, orderBy: { code: 'asc' } })
}

export async function updateDrug(id: bigint, version: number, input: { name?: string; spec?: string; unit?: string; alertQty?: string; status?: string }) {
  const result = await getDb().medDrug.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: { name: input.name, spec: input.spec, unit: input.unit, alertQty: input.alertQty, status: input.status, updatedBy: actor().userId, version: { increment: 1 } },
  })
  changed(result.count)
  await auditLog({ module: 'med', action: 'edit', bizType: 'drug', bizId: id, summary: '更新药品' })
  return getDb().medDrug.findFirst({ where: { id } })
}

export async function deleteDrug(id: bigint) {
  const db = getDb()
  const stock = await db.medStock.aggregate({ where: { drugId: id, deleted: false }, _sum: { qty: true } })
  if (Number(stock._sum.qty ?? 0) > 0) throw new ApiError(400, '已有库存的药品只能停用')
  const [stocks, bills, orders] = await Promise.all([
    db.medStock.count({ where: { drugId: id, deleted: false } }),
    db.medStockBillItem.count({ where: { drugId: id } }),
    db.medOrderItem.count({ where: { drugId: id } }),
  ])
  blocked(stocks + bills + orders, '药品已被使用，只能停用')
  const result = await db.medDrug.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'med', action: 'delete', bizType: 'drug', bizId: id, summary: '删除药品' })
}

export async function saveDrug(input: { id?: string; version?: number; code: string; name: string; spec?: string; unit?: string; alertQty?: string; status?: string }) {
  if (input.id) return updateDrug(BigInt(input.id), Number(input.version ?? 0), input)
  try {
    return await getDb().medDrug.create({
      data: { orgId: org(), code: input.code, name: input.name, spec: input.spec ?? null, unit: input.unit ?? '盒', alertQty: input.alertQty ?? '0', status: 'enabled', createdBy: actor().userId },
    })
  } catch (error) {
    rethrow(error)
  }
}

export async function listWarehouses() {
  return getDb().medWarehouse.findMany({ where: { orgId: org(), deleted: false } })
}

export async function updateWarehouse(id: bigint, version: number, input: { name?: string }) {
  const result = await getDb().medWarehouse.updateMany({
    where: { id, orgId: org(), version, deleted: false },
    data: { name: input.name, updatedBy: actor().userId, version: { increment: 1 } },
  })
  changed(result.count)
  await auditLog({ module: 'med', action: 'edit', bizType: 'warehouse', bizId: id, summary: '更新仓库' })
  return getDb().medWarehouse.findFirst({ where: { id } })
}

export async function deleteWarehouse(id: bigint) {
  const db = getDb()
  const [stocks, froms, tos] = await Promise.all([
    db.medStock.count({ where: { warehouseId: id, deleted: false } }),
    db.medStockBill.count({ where: { fromWarehouseId: id, deleted: false } }),
    db.medStockBill.count({ where: { toWarehouseId: id, deleted: false } }),
  ])
  blocked(stocks + froms + tos, '仓库已被使用，不能删除')
  const result = await db.medWarehouse.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'med', action: 'delete', bizType: 'warehouse', bizId: id, summary: '删除仓库' })
}

export async function saveWarehouse(input: { name: string; whType: string }) {
  return getDb().medWarehouse.create({ data: { orgId: org(), name: input.name, whType: input.whType, status: 'enabled', createdBy: actor().userId } })
}

export async function listStocks() {
  return getDb().medStock.findMany({ where: { orgId: org(), deleted: false }, orderBy: { expireDate: 'asc' } })
}

export async function createStockBill(input: { billType: string; fromWarehouseId?: string; toWarehouseId?: string; items: { drugId: string; batchNo: string; expireDate: string; qty: string; unitCost?: string }[] }) {
  await assertOrgWritable()
  const row = await transaction(async (db) => {
    const billNo = await allocateNo(db, BIZ_PREFIX.stockBill, async (head) => {
      const latest = await db.medStockBill.findFirst({ where: { orgId: org(), billNo: { startsWith: head } }, orderBy: { billNo: 'desc' } })
      return latest?.billNo ?? null
    })
    const bill = await db.medStockBill.create({
      data: {
        orgId: org(),
        billNo,
        billType: input.billType,
        fromWarehouseId: input.fromWarehouseId ? BigInt(input.fromWarehouseId) : null,
        toWarehouseId: input.toWarehouseId ? BigInt(input.toWarehouseId) : null,
        bizDate: parseDate(new Date().toISOString()),
        status: 'draft',
        operatorId: actor().userId,
        createdBy: actor().userId,
      },
    })
    for (const item of input.items) {
      await db.medStockBillItem.create({
        data: { billId: bill.id, drugId: BigInt(item.drugId), batchNo: item.batchNo, expireDate: parseDate(item.expireDate), qty: item.qty, unitCost: item.unitCost },
      })
    }
    return bill
  })
  await auditLog({ module: 'med', action: 'create', bizType: 'stock-bill', bizId: row.id, summary: row.billNo })
  return row
}

async function applyQty(db: Db, warehouseId: bigint, drugId: bigint, batchNo: string, expireDate: Date, delta: number, unitCost?: string | null) {
  const stock = await db.medStock.findFirst({ where: { warehouseId, drugId, batchNo, deleted: false } })
  if (!stock && delta < 0) throw new ApiError(400, '批次不存在')
  if (stock) {
    const next = Number(stock.qty) + delta
    if (next < 0) throw new ApiError(400, '出库数量不能大于批次结存')
    await db.medStock.update({ where: { id: stock.id }, data: { qty: next.toFixed(3), updatedBy: actor().userId } })
    return
  }
  await db.medStock.create({
    data: { orgId: org(), warehouseId, drugId, batchNo, expireDate, qty: delta.toFixed(3), unitCost: unitCost ?? '0', createdBy: actor().userId },
  })
}

export async function confirmStockBill(id: bigint) {
  const bill = await getDb().medStockBill.findFirst({ where: { id, orgId: org(), deleted: false }, include: { items: true } })
  if (!bill || bill.status === 'confirmed') throw new ApiError(400, '单据不可确认')
  await transaction(async (db) => {
    for (const item of bill.items) {
      if (!item.expireDate) throw new ApiError(400, '批次缺少效期')
      const qty = Number(item.qty)
      if (bill.billType === 'in' && bill.toWarehouseId) await applyQty(db, bill.toWarehouseId, item.drugId, item.batchNo, item.expireDate, qty, item.unitCost?.toString())
      if (bill.billType === 'out' && bill.fromWarehouseId) await applyQty(db, bill.fromWarehouseId, item.drugId, item.batchNo, item.expireDate, -qty)
      if (bill.billType === 'transfer' && bill.fromWarehouseId && bill.toWarehouseId) {
        await applyQty(db, bill.fromWarehouseId, item.drugId, item.batchNo, item.expireDate, -qty)
        await applyQty(db, bill.toWarehouseId, item.drugId, item.batchNo, item.expireDate, qty, item.unitCost?.toString())
      }
      if (bill.billType === 'adjust' && bill.toWarehouseId) await applyQty(db, bill.toWarehouseId, item.drugId, item.batchNo, item.expireDate, qty, item.unitCost?.toString())
    }
    await db.medStockBill.update({ where: { id }, data: { status: 'confirmed', updatedBy: actor().userId } })
  })
  await auditLog({ module: 'med', action: 'confirm', bizType: 'stock-bill', bizId: id, summary: '确认库存单' })
}

export async function listOwnDrugs(elderId?: string) {
  const rows = await getDb().medOwnDrug.findMany({
    where: { orgId: org(), deleted: false, ...(elderId ? { elderId: BigInt(elderId) } : {}) },
    orderBy: { receivedAt: 'desc' },
  })
  return withElderName(rows)
}

export async function receiveOwnDrug(input: { elderId: string; admissionId?: string; drugName: string; spec?: string; batchNo?: string; expireDate?: string; qty: string; location?: string; sourcePerson?: string }) {
  await assertOrgWritable()
  const row = await transaction(async (db) => {
    const drug = await db.medOwnDrug.create({
      data: {
        orgId: org(),
        elderId: BigInt(input.elderId),
        admissionId: input.admissionId ? BigInt(input.admissionId) : null,
        drugName: input.drugName,
        spec: input.spec,
        batchNo: input.batchNo,
        expireDate: input.expireDate ? parseDate(input.expireDate) : null,
        qtyRemain: input.qty,
        location: input.location,
        sourcePerson: input.sourcePerson,
        receivedBy: actor().employeeId,
        receivedAt: new Date(),
        status: 'active',
        createdBy: actor().userId,
      },
    })
    await db.medOwnDrugTxn.create({ data: { ownDrugId: drug.id, txnType: 'receive', qty: input.qty, operatorId: actor().userId } })
    return drug
  })
  await auditLog({ module: 'med', action: 'receive', bizType: 'own-drug', bizId: row.id, summary: row.drugName })
  return row
}

export async function ownDrugTxns(id: bigint) {
  return getDb().medOwnDrugTxn.findMany({ where: { ownDrugId: id }, orderBy: { txnAt: 'asc' } })
}

export async function returnOwnDrug(id: bigint, qty: string) {
  const drug = await getDb().medOwnDrug.findFirst({ where: { id, orgId: org(), deleted: false } })
  if (!drug) throw new ApiError(404, '自带药不存在')
  if (Number(qty) > Number(drug.qtyRemain)) throw new ApiError(400, '退还数量大于余量')
  await transaction(async (db) => {
    await db.medOwnDrug.update({ where: { id }, data: { qtyRemain: (Number(drug.qtyRemain) - Number(qty)).toFixed(3), updatedBy: actor().userId } })
    await db.medOwnDrugTxn.create({ data: { ownDrugId: id, txnType: 'return', qty, operatorId: actor().userId } })
  })
}

export async function listOrders() {
  const rows = await getDb().medOrder.findMany({ where: { orgId: org(), deleted: false }, include: { items: true }, orderBy: { id: 'desc' } })
  return withElderName(rows)
}

export async function createOrder(input: { elderId: string; admissionId?: string; prescriptionId?: string; startDate: string; items: { drugSource: string; drugId?: string; ownDrugId?: string; drugName: string; dosage?: string; frequency?: string; route?: string; timePoints?: string }[] }) {
  await assertOrgWritable()
  const row = await transaction(async (db) => {
    const orderNo = await allocateNo(db, BIZ_PREFIX.medOrder, async (head) => {
      const latest = await db.medOrder.findFirst({ where: { orgId: org(), orderNo: { startsWith: head } }, orderBy: { orderNo: 'desc' } })
      return latest?.orderNo ?? null
    })
    const order = await db.medOrder.create({
      data: {
        orgId: org(),
        elderId: BigInt(input.elderId),
        admissionId: input.admissionId ? BigInt(input.admissionId) : null,
        prescriptionId: input.prescriptionId ? BigInt(input.prescriptionId) : null,
        orderNo,
        startDate: parseDate(input.startDate),
        status: 'active',
        createdBy: actor().userId,
      },
    })
    for (const item of input.items) {
      await db.medOrderItem.create({
        data: {
          orderId: order.id,
          drugSource: item.drugSource,
          drugId: item.drugId ? BigInt(item.drugId) : null,
          ownDrugId: item.ownDrugId ? BigInt(item.ownDrugId) : null,
          drugName: item.drugName,
          dosage: item.dosage,
          frequency: item.frequency,
          route: item.route,
          timePoints: item.timePoints ? normalizeTimePoints(item.timePoints) : null,
          status: 'active',
        },
      })
    }
    return order
  })
  await auditLog({ module: 'med', action: 'create', bizType: 'order', bizId: row.id, summary: row.orderNo })
  return row
}

export async function stopOrder(id: bigint) {
  await getDb().medOrder.updateMany({ where: { id, orgId: org(), deleted: false }, data: { status: 'stopped', updatedBy: actor().userId } })
  await auditLog({ module: 'med', action: 'stop', bizType: 'order', bizId: id, summary: '停止用药单' })
}

function normalizeTimePoints(value: string): string {
  const points = value.split(',').map((part) => part.trim()).filter((part) => part.length > 0)
  if (points.length === 0 || points.some((part) => !/^\d{2}:\d{2}$/.test(part))) throw new ApiError(400, '给药时点格式为 HH:mm，多个用逗号分隔')
  return points.join(',')
}

export function planSlotOf(value: string): { slot: string; at: Date } {
  const matched = value.match(/(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/)
  if (!matched) throw new ApiError(400, '计划时点不正确')
  return { slot: `${matched[1]} ${matched[2]}`, at: new Date(`${matched[1]}T${matched[2]}:00.000Z`) }
}

export async function setTimePoints(id: bigint, timePoints: string) {
  const normalized = normalizeTimePoints(timePoints)
  const item = await getDb().medOrderItem.findFirst({ where: { id }, include: { order: true } })
  if (!item || item.order.orgId !== org() || item.order.deleted) throw new ApiError(404, '用药明细不存在')
  await getDb().medOrderItem.update({ where: { id }, data: { timePoints: normalized } })
  return getDb().medOrderItem.findFirst({ where: { id } })
}

export async function listTodos(query: { date?: string; elderId?: string }) {
  const date = query.date && query.date.length > 0 ? query.date.slice(0, 10) : new Date().toISOString().slice(0, 10)
  const day = parseDate(date)
  const orders = await getDb().medOrder.findMany({
    where: {
      orgId: org(),
      deleted: false,
      status: 'active',
      startDate: { lte: day },
      OR: [{ endDate: null }, { endDate: { gte: day } }],
      ...(query.elderId ? { elderId: BigInt(query.elderId) } : {}),
    },
    include: {
      elder: true,
      items: { include: { drug: true, ownDrug: true, dispenses: { where: { deleted: false } } } },
    },
    orderBy: { id: 'asc' },
  })
  const todos: Record<string, unknown>[] = []
  const unscheduled: Record<string, unknown>[] = []
  for (const order of orders) {
    for (const item of order.items) {
      if (item.status !== 'active') continue
      const points = (item.timePoints ?? '').split(',').map((part) => part.trim()).filter((part) => /^\d{2}:\d{2}$/.test(part))
      const base = {
        orderItemId: item.id,
        orderId: order.id,
        elderId: order.elderId,
        elderName: order.elder.name,
        drugName: item.drugName,
        drugSource: item.drugSource,
        spec: item.spec ?? item.drug?.spec ?? item.ownDrug?.spec ?? null,
        dosage: item.dosage,
        frequency: item.frequency,
        route: item.route,
        unit: item.drug?.unit ?? null,
        remain: item.ownDrug ? item.ownDrug.qtyRemain : null,
      }
      if (points.length === 0) {
        unscheduled.push(base)
        continue
      }
      for (const point of points) {
        const slot = `${date} ${point}`
        const recorded = item.dispenses.find((row) => row.planSlot === slot)
        todos.push({ ...base, planSlot: slot, planTime: `${date}T${point}:00.000Z`, result: recorded?.result ?? null, dispenseId: recorded?.id ?? null })
      }
    }
  }
  return { date, todos, unscheduled }
}

export async function dispense(input: { orderItemId: string; qty: string; result: string; remark?: string; batchNo?: string; planTime?: string }) {
  await assertOrgWritable()
  if (!['given', 'refused', 'missed'].includes(input.result)) throw new ApiError(400, '发药结果不正确')
  if (input.result === 'refused' || input.result === 'missed') requireReason(input.remark, '拒用和遗漏必须填写原因')
  const item = await getDb().medOrderItem.findFirst({ where: { id: BigInt(input.orderItemId) }, include: { order: true, ownDrug: true } })
  if (!item || item.order.orgId !== org() || item.order.deleted) throw new ApiError(404, '用药明细不存在')
  if (item.order.status !== 'active') throw new ApiError(400, '用药单已停止，不能发药')
  if (item.status !== 'active') throw new ApiError(400, '用药明细已停止')
  if (item.drugSource === 'own' && !item.ownDrugId) throw new ApiError(400, '药品来源与记录不一致')
  if (item.drugSource === 'stock' && !item.drugId) throw new ApiError(400, '药品来源与记录不一致')
  if (item.drugSource !== 'own' && item.drugSource !== 'stock') throw new ApiError(400, '药品来源与记录不一致')
  const planned = input.planTime ? planSlotOf(input.planTime) : null
  const qty = Number(input.qty)
  if (input.result === 'given' && !(qty > 0)) throw new ApiError(400, '发药数量必须大于 0')
  let row
  try {
    row = await transaction(async (db) => {
      if (planned) {
        const exists = await db.medDispense.findFirst({ where: { orderItemId: item.id, planSlot: planned.slot, deleted: false } })
        if (exists) throw new ApiError(409, '该时点已登记发药')
      }
      if (input.result === 'given') {
        if (item.drugSource === 'own' && item.ownDrugId) {
          const own = await db.medOwnDrug.findFirst({ where: { id: item.ownDrugId, deleted: false } })
          if (!own || own.orgId !== org()) throw new ApiError(400, '自带药不存在')
          const today = parseDate(new Date().toISOString())
          if (own.expireDate && own.expireDate < today) throw new ApiError(400, '自带药已过期')
          if (Number(own.qtyRemain) < qty) throw new ApiError(400, '自带药余量不足')
          await db.medOwnDrug.update({ where: { id: own.id }, data: { qtyRemain: (Number(own.qtyRemain) - qty).toFixed(3), updatedBy: actor().userId } })
          await db.medOwnDrugTxn.create({ data: { ownDrugId: own.id, txnType: 'dispense', qty: qty.toFixed(3), operatorId: actor().userId } })
        } else if (item.drugId) {
          const stocks = await db.medStock.findMany({ where: { orgId: org(), drugId: item.drugId, deleted: false, qty: { gt: 0 } }, orderBy: { expireDate: 'asc' } })
          const today = parseDate(new Date().toISOString())
          let left = qty
          for (const stock of stocks) {
            if (stock.expireDate < today) continue
            if (left <= 0) break
            const take = Math.min(left, Number(stock.qty))
            await db.medStock.update({ where: { id: stock.id }, data: { qty: (Number(stock.qty) - take).toFixed(3) } })
            left -= take
          }
          if (left > 0) throw new ApiError(400, '可用批次数量不足或已过期')
        }
      }
      return db.medDispense.create({
        data: {
          orgId: org(),
          orderItemId: item.id,
          planTime: planned?.at ?? new Date(),
          planSlot: planned?.slot,
          actualTime: new Date(),
          qty: input.result === 'given' ? qty.toFixed(3) : '0',
          dispenserId: actor().employeeId,
          result: input.result,
          remark: input.remark,
          createdBy: actor().userId,
        },
      })
    })
  } catch (error) {
    if (isUniqueViolation(error)) throw new ApiError(409, '该时点已登记发药')
    throw error
  }
  await auditLog({ module: 'med', action: 'dispense', bizType: 'dispense', bizId: row.id, summary: input.result })
  return row
}

export async function expiryAlerts() {
  return getDb().vDrugExpiry.findMany({ where: { orgId: org() }, orderBy: { expireDate: 'asc' } })
}

export async function quantityAlerts() {
  return getDb().vDrugAlert.findMany({ where: { orgId: org() } })
}

export async function remindMed() {
  const expiring = await getDb().vDrugExpiry.findMany({ where: { expireDate: { lte: addDays(parseDate(new Date().toISOString()), 90) } } })
  for (const row of expiring) {
    const exists = await getDb().sysReminder.findFirst({ where: { bizType: 'stock', bizId: row.stockId, remindType: 'drug_expiry', status: 'pending' } })
    if (exists) continue
    await getDb().sysReminder.create({
      data: { orgId: row.orgId, remindType: 'drug_expiry', bizType: 'stock', bizId: row.stockId, title: '药品临期', content: row.drugName, remindAt: new Date(), status: 'pending' },
    })
  }
  const alerts = await getDb().vDrugAlert.findMany()
  for (const row of alerts) {
    const exists = await getDb().sysReminder.findFirst({ where: { bizType: 'drug', bizId: row.drugId, remindType: 'stock_alert', status: 'pending' } })
    if (exists) continue
    await getDb().sysReminder.create({
      data: { orgId: row.orgId, remindType: 'stock_alert', bizType: 'drug', bizId: row.drugId, title: '库存警戒', content: row.drugName, remindAt: new Date(), status: 'pending' },
    })
  }
}
