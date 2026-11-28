import { getDb } from '../repositories/db.js'

export async function withElderName<T extends { elderId: bigint | null }>(rows: T[]): Promise<(T & { elderName: string | null })[]> {
  const ids = [...new Set(rows.flatMap((row) => (row.elderId == null ? [] : [row.elderId])))]
  const elders = ids.length === 0
    ? []
    : await getDb().eldElder.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
  const names = new Map(elders.map((elder) => [elder.id.toString(), elder.name]))
  return rows.map((row) => ({
    ...row,
    elderName: row.elderId == null ? null : names.get(row.elderId.toString()) ?? null,
  }))
}
