import { ErrorSchema, TaskListSchema, type Status, type TaskList } from '../../../shared/schemas';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

async function request(method: string, path: string, body?: unknown, version?: number): Promise<unknown> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (version !== undefined) headers['If-Match'] = String(version);

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 204) return undefined;

  const data: unknown = await res.json().catch(() => ({}));
  if (!res.ok) {
    const parsed = ErrorSchema.safeParse(data);
    if (parsed.success) {
      throw new ApiError(res.status, parsed.data.code, parsed.data.message, parsed.data.details);
    }
    throw new ApiError(res.status, 'INTERNAL_ERROR', 'Request failed');
  }
  return data;
}

const asList = async (promise: Promise<unknown>): Promise<TaskList> => TaskListSchema.parse(await promise);

export const api = {
  signIn: (email: string, password: string) => request('POST', '/session', { email, password }),
  signOut: () => request('DELETE', '/session'),
  getTasks: () => asList(request('GET', '/tasks')),
  createTask: (version: number, subject: string) =>
    asList(request('POST', '/tasks', { subject }, version)),
  setStatus: (version: number, id: string, status: Status) =>
    asList(request('PATCH', `/tasks/${id}`, { status }, version)),
  saveNotes: (id: string, notes: string) => asList(request('PATCH', `/tasks/${id}`, { notes })),
  deleteTask: (version: number, id: string) => asList(request('DELETE', `/tasks/${id}`, undefined, version)),
  moveTask: (version: number, id: string, targetPosition: number) =>
    asList(request('POST', `/tasks/${id}/move`, { targetPosition }, version)),
  createLink: (version: number, predecessorId: string, followerId: string) =>
    asList(request('POST', '/dependencies', { predecessorId, followerId }, version)),
  removeLink: (version: number, dependencyId: string) =>
    asList(request('DELETE', `/dependencies/${dependencyId}`, undefined, version)),
};
