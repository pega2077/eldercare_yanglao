export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

export function requireReason(reason: string | undefined, message: string): string {
  const value = reason?.trim()
  if (!value) throw new ApiError(400, message)
  return value
}
