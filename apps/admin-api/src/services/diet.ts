import { actor } from '../lib/context.js'
import { ApiError } from '../lib/errors.js'
import { parseDate } from '../lib/ids.js'
import { getDb, transaction } from '../repositories/db.js'
import { assertOrgWritable } from './access.js'
import { auditLog } from './audit.js'

const org = () => actor().orgId

export async function listDishes() {
  return getDb().dietDish.findMany({ where: { orgId: org(), deleted: false }, include: { nutrients: true }, orderBy: { name: 'asc' } })
}

export async function saveDish(input: { id?: string; name: string; mealCategory?: string; price?: string; status?: string; nutrients?: { nutrientName: string; amount: string; unit: string }[] }) {
  if (input.id && input.status === 'disabled') {
    const used = await getDb().dietMenuItem.count({ where: { dishId: BigInt(input.id) } })
    if (used === 0) {
      return getDb().dietDish.update({ where: { id: BigInt(input.id) }, data: { status: 'disabled' } })
    }
    return getDb().dietDish.update({ where: { id: BigInt(input.id) }, data: { status: 'disabled', updatedBy: actor().userId } })
  }
  return transaction(async (db) => {
    const dish = input.id
      ? await db.dietDish.update({ where: { id: BigInt(input.id) }, data: { name: input.name, mealCategory: input.mealCategory, price: input.price, status: input.status, updatedBy: actor().userId } })
      : await db.dietDish.create({ data: { orgId: org(), name: input.name, mealCategory: input.mealCategory, price: input.price ?? '0', status: 'enabled', createdBy: actor().userId } })
    if (input.nutrients) {
      await db.dietNutrient.deleteMany({ where: { dishId: dish.id } })
      for (const nutrient of input.nutrients) {
        await db.dietNutrient.create({ data: { dishId: dish.id, nutrientName: nutrient.nutrientName, amount: nutrient.amount, unit: nutrient.unit } })
      }
    }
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
  return getDb().dietDelivery.findMany({
    where: { orgId: org(), deleted: false, ...(date ? { deliveryDate: parseDate(date) } : {}) },
    orderBy: [{ floorId: 'asc' }, { bedId: 'asc' }],
  })
}

export async function signDelivery(id: bigint, status: string, remark?: string) {
  if (!['delivered', 'refused', 'undelivered'].includes(status)) throw new ApiError(400, '送餐状态不正确')
  const order = await getDb().dietDelivery.findFirst({ where: { id, orgId: org(), deleted: false }, include: { mealOrder: true } })
  if (!order) throw new ApiError(404, '送餐单不存在')
  if (order.mealOrder.needReview && order.mealOrder.status === 'review') throw new ApiError(400, '忌口待复核，不能送餐')
  await getDb().dietDelivery.update({
    where: { id },
    data: { status, remark, deliveredAt: status === 'delivered' ? new Date() : null, delivererId: actor().employeeId, updatedBy: actor().userId },
  })
}

export async function intake(elderId: string, date?: string) {
  return getDb().vDietIntake.findMany({
    where: { orgId: org(), elderId: BigInt(elderId), ...(date ? { deliveryDate: parseDate(date) } : {}) },
  })
}
