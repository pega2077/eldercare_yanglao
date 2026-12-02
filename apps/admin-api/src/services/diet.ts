import { actor } from '../lib/context.js'
import { ApiError } from '../lib/errors.js'
import { blocked, changed, removed } from '../lib/revise.js'
import { withElderName } from '../lib/elder-name.js'
import { parseDate } from '../lib/ids.js'
import { getDb, transaction, type Db } from '../repositories/db.js'
import { assertOrgWritable } from './access.js'
import { auditLog } from './audit.js'

const org = () => actor().orgId

export async function listDishes() {
  return getDb().dietDish.findMany({
    where: { orgId: org(), deleted: false },
    include: { nutrients: { where: { deleted: false } } },
    orderBy: { name: 'asc' },
  })
}

async function writeNutrients(db: Db, dishId: bigint, nutrients?: { nutrientName: string; amount: string; unit: string }[]) {
  if (!nutrients) return
  await db.dietNutrient.updateMany({ where: { dishId, deleted: false }, data: { deleted: true } })
  for (const nutrient of nutrients) {
    await db.dietNutrient.create({ data: { dishId, nutrientName: nutrient.nutrientName, amount: nutrient.amount, unit: nutrient.unit } })
  }
}

export async function updateDish(id: bigint, version: number, input: { name?: string; mealCategory?: string; price?: string; status?: string; nutrients?: { nutrientName: string; amount: string; unit: string }[] }) {
  return transaction(async (db) => {
    const result = await db.dietDish.updateMany({
      where: { id, orgId: org(), version, deleted: false },
      data: { name: input.name, mealCategory: input.mealCategory, price: input.price, status: input.status, updatedBy: actor().userId, version: { increment: 1 } },
    })
    changed(result.count)
    await writeNutrients(db, id, input.nutrients)
    await auditLog({ module: 'diet', action: 'edit', bizType: 'dish', bizId: id, summary: '更新菜品' })
    return db.dietDish.findFirst({ where: { id }, include: { nutrients: { where: { deleted: false } } } })
  })
}

export async function deleteDish(id: bigint) {
  const used = await getDb().dietMenuItem.count({ where: { dishId: id } })
  blocked(used, '已上过菜单的菜品只能停用')
  const result = await getDb().dietDish.updateMany({
    where: { id, orgId: org(), deleted: false },
    data: { deleted: true, updatedBy: actor().userId },
  })
  removed(result.count)
  await auditLog({ module: 'diet', action: 'delete', bizType: 'dish', bizId: id, summary: '删除菜品' })
}

export async function saveDish(input: { id?: string; version?: number; name: string; mealCategory?: string; price?: string; status?: string; nutrients?: { nutrientName: string; amount: string; unit: string }[] }) {
  if (input.id) return updateDish(BigInt(input.id), Number(input.version ?? 0), input)
  await assertOrgWritable()
  return transaction(async (db) => {
    const dish = await db.dietDish.create({
      data: { orgId: org(), name: input.name, mealCategory: input.mealCategory, price: input.price ?? '0', status: 'enabled', createdBy: actor().userId },
    })
    await writeNutrients(db, dish.id, input.nutrients)
    return dish
  })
}

export async function listMenus(date?: string) {
  return getDb().dietMenu.findMany({
    where: { orgId: org(), deleted: false, ...(date ? { menuDate: parseDate(date) } : {}) },
    include: { items: true },
    orderBy: { menuDate: 'desc' },
  })
}

export async function saveMenu(input: { menuDate: string; mealType: string; dishIds: string[] }) {
  await assertOrgWritable()
  return transaction(async (db) => {
    const menu = await db.dietMenu.create({
      data: { orgId: org(), menuDate: parseDate(input.menuDate), mealType: input.mealType, status: 'draft', createdBy: actor().userId },
    })
    for (const [index, dishId] of input.dishIds.entries()) {
      await db.dietMenuItem.create({ data: { menuId: menu.id, dishId: BigInt(dishId), sortNo: index } })
    }
    return menu
  })
}

function hitTaboo(content: string, dishName: string) {
  return content && dishName.includes(content)
}

export async function publishMenu(id: bigint) {
  const menu = await getDb().dietMenu.findFirst({ where: { id, orgId: org(), deleted: false }, include: { items: { include: { dish: true } } } })
  if (!menu) throw new ApiError(404, '菜单不存在')
  await transaction(async (db) => {
    const admissions = await db.chkAdmission.findMany({
      where: { orgId: org(), deleted: false, status: 'in_residence' },
      include: { elder: { include: { taboos: { where: { deleted: false } } } } },
    })
    for (const admission of admissions) {
      for (const item of menu.items) {
        const taboo = admission.elder.taboos.some((row) => hitTaboo(row.content, item.dish.name))
        const order = await db.dietMealOrder.create({
          data: {
            orgId: org(),
            menuId: menu.id,
            elderId: admission.elderId,
            admissionId: admission.id,
            bedId: admission.bedId,
            dishId: item.dishId,
            qty: 1,
            source: 'menu',
            status: taboo ? 'review' : 'confirmed',
            needReview: taboo,
            createdBy: actor().userId,
          },
        })
        if (!taboo) {
          const bed = await db.bedBed.findFirst({ where: { id: admission.bedId }, include: { room: true } })
          await db.dietDelivery.create({
            data: {
              orgId: org(),
              mealOrderId: order.id,
              deliveryDate: menu.menuDate,
              mealType: menu.mealType,
              floorId: bed?.room.floorId,
              elderId: admission.elderId,
              bedId: admission.bedId,
              status: 'pending',
              createdBy: actor().userId,
            },
          })
        }
      }
    }
    await db.dietMenu.update({ where: { id }, data: { status: 'published', updatedBy: actor().userId } })
  })
  await auditLog({ module: 'diet', action: 'publish', bizType: 'menu', bizId: id, summary: '发布菜单' })
}

export async function listTaboos(elderId?: string) {
  return getDb().dietTaboo.findMany({ where: { orgId: org(), deleted: false, ...(elderId ? { elderId: BigInt(elderId) } : {}) } })
}

export async function saveTaboo(input: { elderId: string; content: string; severity?: string; tabooType?: string }) {
  const row = await getDb().dietTaboo.create({
    data: { orgId: org(), elderId: BigInt(input.elderId), content: input.content, severity: input.severity, tabooType: input.tabooType ?? 'food', createdBy: actor().userId },
  })
  await getDb().dietMealOrder.updateMany({
    where: { elderId: BigInt(input.elderId), deleted: false, status: { in: ['confirmed', 'review'] } },
    data: { needReview: true, status: 'review' },
  })
  return row
}

export async function listDietPlans(elderId?: string) {
  return getDb().dietElderPlan.findMany({ where: { orgId: org(), deleted: false, ...(elderId ? { elderId: BigInt(elderId) } : {}) } })
}

export async function saveDietPlan(input: { elderId: string; admissionId?: string; dietType: string; startDate: string; endDate?: string }) {
  return getDb().dietElderPlan.create({
    data: {
      orgId: org(),
      elderId: BigInt(input.elderId),
      admissionId: input.admissionId ? BigInt(input.admissionId) : null,
      dietType: input.dietType,
      startDate: parseDate(input.startDate),
      endDate: input.endDate ? parseDate(input.endDate) : null,
      status: 'active',
      createdBy: actor().userId,
    },
  })
}

export async function listDeliveries(date?: string) {
  const day = parseDate(date && date.length > 0 ? date : new Date().toISOString())
  const rows = await getDb().dietDelivery.findMany({
    where: { orgId: org(), deleted: false, deliveryDate: day },
    orderBy: [{ mealType: 'asc' }, { floorId: 'asc' }, { bedId: 'asc' }],
    include: { mealOrder: { include: { dish: true, bed: { include: { room: { include: { floor: true } } } } } }, floor: true },
  })
  const named = await withElderName(rows)
  return named.map((row) => ({
    ...row,
    dishName: row.mealOrder.dish.name,
    floorName: row.floor?.name ?? row.mealOrder.bed?.room.floor.name ?? null,
    bedLabel: row.mealOrder.bed ? `${row.mealOrder.bed.room.roomNo}-${row.mealOrder.bed.bedNo}` : null,
    needReview: row.mealOrder.needReview && row.mealOrder.status === 'review',
  }))
}

export async function signDelivery(id: bigint, status: string, remark?: string) {
  if (!['delivered', 'refused', 'undelivered'].includes(status)) throw new ApiError(400, '送餐状态不正确')
  const order = await getDb().dietDelivery.findFirst({ where: { id, orgId: org(), deleted: false }, include: { mealOrder: true } })
  if (!order) throw new ApiError(404, '送餐单不存在')
  if (order.status !== 'pending') throw new ApiError(409, '送餐单已登记')
  if (order.mealOrder.needReview && order.mealOrder.status === 'review') throw new ApiError(400, '忌口待复核，不能送餐')
  const result = await getDb().dietDelivery.updateMany({
    where: { id, status: 'pending', deleted: false },
    data: { status, remark, deliveredAt: status === 'delivered' ? new Date() : null, delivererId: actor().employeeId, updatedBy: actor().userId },
  })
  if (result.count === 0) throw new ApiError(409, '送餐单已登记')
}

export async function intake(elderId: string, date?: string) {
  return getDb().vDietIntake.findMany({
    where: { orgId: org(), elderId: BigInt(elderId), ...(date ? { deliveryDate: parseDate(date) } : {}) },
  })
}
