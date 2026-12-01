import { Prisma, prisma, type PrismaClient } from '@yanglao/prisma'
import { ApiError } from '../lib/errors.js'

export type Db = Prisma.TransactionClient | PrismaClient

let testTx: Db | null = null

export function setTestTx(tx: Db | null): void {
  testTx = tx
}

export function getDb(): Db {
  return testTx ?? prisma
}

export function rootPrisma(): PrismaClient {
  return prisma
}

export async function transaction<T>(fn: (db: Db) => Promise<T>): Promise<T> {
  if (testTx) return fn(testTx)
  return prisma.$transaction((tx) => fn(tx), { timeout: 20000 })
}

export function isUniqueViolation(error: unknown): boolean {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return true
  return error instanceof Error && /duplicate key|unique constraint/i.test(error.message)
}

export function rethrow(error: unknown): never {
  if (isUniqueViolation(error)) throw new ApiError(409, '数据冲突，请检查是否重复')
  throw error
}

export async function bump(
  updateMany: (args: {
    where: { id: bigint; version: number; deleted: boolean }
    data: Record<string, unknown>
  }) => Promise<{ count: number }>,
  id: bigint,
  version: number,
  data: Record<string, unknown>,
): Promise<void> {
  const result = await updateMany({
    where: { id, version, deleted: false },
    data: { ...data, version: { increment: 1 } },
  })
  if (result.count === 0) throw new ApiError(409, '数据已被他人修改，请刷新后重试')
}

export function orgFilter(orgId: bigint, groupWide: boolean): { orgId?: bigint } {
  return groupWide ? {} : { orgId }
}

export async function nextBizNo(_db: Db, prefix: string, latest: string | null): Promise<string> {
  const head = `${prefix}${new Date().toISOString().slice(0, 10).replace(/-/g, '')}`
  const seq = latest?.startsWith(head) ? Number(latest.slice(head.length)) + 1 : 1
  return `${head}${String(seq).padStart(4, '0')}`
}
