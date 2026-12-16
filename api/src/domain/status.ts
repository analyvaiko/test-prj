import { ACTIVE_STATUSES, type Status } from '../../../shared/schemas';

/** Active = left panel (ToDo, InProgress, Blocked). Inactive = right panel (Done, Cancelled). */
export const isActive = (status: Status): boolean =>
  (ACTIVE_STATUSES as readonly string[]).includes(status);
