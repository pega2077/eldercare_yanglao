import bcrypt from 'bcrypt'
import { DICTS, PERMISSIONS } from '@yanglao/shared'
import { prisma } from './index.js'

export const SEED_ADMIN_USERNAME = 'admin'
export const SEED_ADMIN_PASSWORD = 'Admin@123456'

async function main() {
  const group = await prisma.orgInstitution.upsert({
    where: { code: 'GROUP' },
    update: {},
    create: {
      orgType: 'group',
      code: 'GROUP',
      name: '示例集团',
      status: 'enabled',
      sortNo: 0,
    },
  })

  const org = await prisma.orgInstitution.upsert({
    where: { code: 'DEMO' },
    update: {},
    create: {
      parentId: group.id,
      orgType: 'institution',
      code: 'DEMO',
      name: '示例养老院',
      shortName: '示例院',
      contactName: '张院长',
      phone: '010-00000000',
      address: '示例路 1 号',
      status: 'enabled',
      sortNo: 1,
    },
  })

  await prisma.orgInstitution.upsert({
    where: { code: 'OTHER' },
    update: {},
    create: {
      parentId: group.id,
      orgType: 'institution',
      code: 'OTHER',
      name: '未授权机构',
      status: 'enabled',
      sortNo: 2,
    },
  })

  const passwordHash = await bcrypt.hash(SEED_ADMIN_PASSWORD, 10)
  const user = await prisma.sysUser.upsert({
    where: { username: SEED_ADMIN_USERNAME },
    update: { passwordHash, status: 'enabled', defaultOrgId: org.id },
    create: {
      username: SEED_ADMIN_USERNAME,
      passwordHash,
      displayName: '超级管理员',
      defaultOrgId: org.id,
      status: 'enabled',
    },
  })

  const existingRole = await prisma.sysRole.findFirst({
    where: { code: 'super_admin', orgId: null, deleted: false },
  })
  const role = existingRole
    ? await prisma.sysRole.update({
        where: { id: existingRole.id },
        data: { dataScope: 'group', status: 'enabled', name: '超级管理员' },
      })
    : await prisma.sysRole.create({
        data: {
          orgId: null,
          code: 'super_admin',
          name: '超级管理员',
          dataScope: 'group',
          status: 'enabled',
          remark: '种子角色，数据范围为集团',
        },
      })

  await prisma.sysUserOrgScope.upsert({
    where: { userId_orgId: { userId: user.id, orgId: org.id } },
    update: { deleted: false },
    create: { userId: user.id, orgId: org.id },
  })

  await prisma.sysUserRole.upsert({
    where: { userId_roleId_orgId: { userId: user.id, roleId: role.id, orgId: org.id } },
    update: { deleted: false },
    create: { userId: user.id, roleId: role.id, orgId: org.id },
  })

  const idByCode = new Map<string, bigint>()
  for (const perm of PERMISSIONS) {
    const saved = await prisma.sysPermission.upsert({
      where: { code: perm.code },
      update: { name: perm.name, permType: perm.permType, module: perm.module, sortNo: perm.sortNo, status: 'enabled' },
      create: {
        code: perm.code,
        name: perm.name,
        permType: perm.permType,
        module: perm.module,
        sortNo: perm.sortNo,
        status: 'enabled',
      },
    })
    idByCode.set(perm.code, saved.id)
  }
  for (const perm of PERMISSIONS) {
    if (!perm.parentCode) continue
    const parentId = idByCode.get(perm.parentCode)
    if (!parentId) continue
    await prisma.sysPermission.update({
      where: { code: perm.code },
      data: { parentId },
    })
  }

  const permIds = [...idByCode.values()]
  for (const permissionId of permIds) {
    await prisma.sysRolePermission.upsert({
      where: { roleId_permissionId: { roleId: role.id, permissionId } },
      update: { deleted: false },
      create: { roleId: role.id, permissionId },
    })
  }

  for (const dict of DICTS) {
    let type = await prisma.sysDictType.findFirst({ where: { code: dict.code, orgId: null, deleted: false } })
    if (!type) {
      type = await prisma.sysDictType.create({
        data: { code: dict.code, name: dict.name, orgId: null },
      })
    }
    for (const [index, item] of dict.items.entries()) {
      const exists = await prisma.sysDictItem.findFirst({
        where: { typeId: type.id, itemCode: item.code, orgId: null, deleted: false },
      })
      if (!exists) {
        await prisma.sysDictItem.create({
          data: {
            typeId: type.id,
            orgId: null,
            itemCode: item.code,
            itemLabel: item.label,
            sortNo: index,
            status: 'enabled',
          },
        })
      }
    }
  }

  const shifts = [
    { name: '早班', startTime: new Date('1970-01-01T08:00:00Z'), endTime: new Date('1970-01-01T16:00:00Z'), crossMidnight: false },
    { name: '中班', startTime: new Date('1970-01-01T16:00:00Z'), endTime: new Date('1970-01-01T00:00:00Z'), crossMidnight: false },
    { name: '夜班', startTime: new Date('1970-01-01T00:00:00Z'), endTime: new Date('1970-01-01T08:00:00Z'), crossMidnight: true },
  ]
  for (const shift of shifts) {
    const found = await prisma.careShift.findFirst({ where: { orgId: org.id, name: shift.name, deleted: false } })
    if (!found) {
      await prisma.careShift.create({ data: { orgId: org.id, status: 'enabled', ...shift } })
    }
  }

  const levels = [
    { code: 'SELF', name: '自理', sortNo: 1 },
    { code: 'SEMI', name: '半护理', sortNo: 2 },
    { code: 'FULL', name: '全护理', sortNo: 3 },
  ]
  for (const level of levels) {
    const found = await prisma.careLevel.findFirst({ where: { orgId: org.id, code: level.code, deleted: false } })
    if (!found) {
      await prisma.careLevel.create({ data: { orgId: org.id, status: 'enabled', description: level.name, ...level } })
    }
  }

  const building = await prisma.bedBuilding.findFirst({ where: { orgId: org.id, code: 'A1', deleted: false } })
  const demoBuilding = building ?? await prisma.bedBuilding.create({
    data: { orgId: org.id, code: 'A1', name: '一号楼', status: 'enabled' },
  })
  const floor = await prisma.bedFloor.findFirst({ where: { buildingId: demoBuilding.id, code: '1', deleted: false } })
  const demoFloor = floor ?? await prisma.bedFloor.create({
    data: { orgId: org.id, buildingId: demoBuilding.id, code: '1', name: '一层', status: 'enabled' },
  })
  const room = await prisma.bedRoom.findFirst({ where: { floorId: demoFloor.id, roomNo: '101', deleted: false } })
  const demoRoom = room ?? await prisma.bedRoom.create({
    data: { orgId: org.id, floorId: demoFloor.id, roomNo: '101', status: 'enabled' },
  })
  for (const bedNo of ['01', '02']) {
    const found = await prisma.bedBed.findFirst({ where: { roomId: demoRoom.id, bedNo, deleted: false } })
    if (!found) {
      const bed = await prisma.bedBed.create({ data: { orgId: org.id, roomId: demoRoom.id, bedNo, status: 'vacant' } })
      await prisma.bedStatusLog.create({ data: { orgId: org.id, bedId: bed.id, toStatus: 'vacant', reason: '建床' } })
    }
  }
  const scale = await prisma.chkAssessScale.findFirst({ where: { orgId: org.id, code: 'BASIC', deleted: false } })
  if (!scale) {
    await prisma.chkAssessScale.create({
      data: {
        orgId: org.id,
        code: 'BASIC',
        name: '入院评估',
        status: 'enabled',
        items: { create: [{ itemNo: '1', title: '生活自理', sortNo: 1 }] },
      },
    })
  }

  console.log(`seed admin username=${SEED_ADMIN_USERNAME} password=${SEED_ADMIN_PASSWORD} org=${org.code}`)
}

main()
  .catch((error: unknown) => {
    console.error(error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
