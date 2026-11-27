export type ApiResponse<T> = {
  code: number
  message: string
  data: T
}

export type Page<T> = {
  list: T[]
  total: number
  page: number
  pageSize: number
}

export type Id = string

export const BIZ_PREFIX = {
  consult: 'CS',
  visit: 'VS',
  appointment: 'AP',
  reservation: 'RV',
  assessment: 'AS',
  admission: 'AD',
  contract: 'CT',
  medOrder: 'MO',
  stockBill: 'SB',
  bill: 'BL',
  payment: 'PM',
  notice: 'NT',
  adverseEvent: 'AE',
} as const
