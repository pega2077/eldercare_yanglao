import cron from 'node-cron'
import { env } from '../config/env.js'
import { releaseExpiredHolds } from '../services/chk.js'
import { remindFeeDue } from '../services/fee.js'
import { generateBills } from '../services/fee.js'
import { remindMed } from '../services/med.js'
import { writeDailySnapshot } from '../services/rpt.js'
import { getDb } from '../repositories/db.js'
import { addDays, parseDate } from '../lib/ids.js'

async function remindReassessAndHolds() {
  const soon = addDays(new Date(), 1)
  const assessments = await getDb().chkAssessment.findMany({
    where: { deleted: false, status: 'confirmed', nextAssessDate: { lte: soon, gte: parseDate(new Date().toISOString()) } },
  })
  for (const row of assessments) {
    const exists = await getDb().sysReminder.findFirst({ where: { bizType: 'assessment', bizId: row.id, remindType: 'reassess', status: 'pending' } })
    if (exists) continue
    await getDb().sysReminder.create({
      data: { orgId: row.orgId, remindType: 'reassess', bizType: 'assessment', bizId: row.id, title: '评估复评', content: '评估即将到期', remindAt: new Date(), status: 'pending' },
    })
  }
  const holds = await getDb().chkBedHold.findMany({ where: { status: 'holding', deleted: false, holdUntil: { lte: new Date(Date.now() + 30 * 60 * 1000), gt: new Date() } } })
  for (const hold of holds) {
    const exists = await getDb().sysReminder.findFirst({ where: { bizType: 'hold', bizId: hold.id, remindType: 'bed_hold', status: 'pending' } })
    if (exists) continue
    await getDb().sysReminder.create({
      data: { orgId: hold.orgId, remindType: 'bed_hold', bizType: 'hold', bizId: hold.id, title: '选房锁定即将超时', content: '请尽快办理入院或重新选房', remindAt: new Date(), status: 'pending' },
    })
  }
}

export function startScheduler(): void {
  if (!env.ENABLE_SCHEDULER) return
  cron.schedule('* * * * *', () => {
    void releaseExpiredHolds().catch((error: unknown) => console.error(error))
    void remindReassessAndHolds().catch((error: unknown) => console.error(error))
    void remindMed().catch((error: unknown) => console.error(error))
    void remindFeeDue().catch((error: unknown) => console.error(error))
  })
  cron.schedule('10 0 * * *', () => {
    void writeDailySnapshot().catch((error: unknown) => console.error(error))
  })
  cron.schedule('0 1 1 * *', () => {
    void generateBills().catch((error: unknown) => console.error(error))
  })
}
