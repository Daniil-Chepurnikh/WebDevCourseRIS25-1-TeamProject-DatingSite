export type ErrorCode =
  | 'VALIDATION'
  | 'EMAIL_TAKEN'
  | 'INVALID_CREDENTIALS'
  | 'NOT_FOUND'
  | 'FORBIDDEN'
  | 'BLOCKED'
  | 'HIDDEN'
  | 'ALREADY_MATCHED'
  | 'ALREADY_REQUESTED'
  | 'ALREADY_ANSWERED'
  | 'CUPID_LIMIT'
  | 'CUPID_DISABLED'
  | 'UNAUTHORIZED';

export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function isPgError(e: unknown, code: string): boolean {
  return typeof e === 'object' && e !== null && 'code' in e && (e as { code?: unknown }).code === code;
}
