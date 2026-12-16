import type { ErrorCode } from '../../shared/schemas';

const STATUS: Record<ErrorCode, number> = {
  SUBJECT_REQUIRED: 422,
  SELF_LINK: 422,
  DUPLICATE_LINK: 409,
  DEPENDENCY_CYCLE: 422,
  ORDER_CONTRADICTS: 422,
  PREDECESSOR_ACTIVE: 422,
  TASK_HAS_LINKS: 409,
  TASK_INACTIVE: 422,
  STALE_VIEW: 409,
  NOT_FOUND: 404,
  UNAUTHENTICATED: 401,
  RATE_LIMITED: 429,
  INVALID_REQUEST: 400,
  INTERNAL_ERROR: 500,
};

export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.status = STATUS[code];
  }
}
