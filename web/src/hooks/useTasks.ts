import { useCallback, useEffect, useRef, useState } from 'react';
import { TaskListSchema, type TaskList } from '../../../shared/schemas';
import { api, ApiError } from '../api/client';

const messageOf = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong');

/**
 * Holds the current list and applies changes one at a time.
 * Each change uses the list version the page last saw (If-Match, FR-018).
 * A stale version is rejected by the server, and the server's current list is shown with a notice.
 */
export function useTasks() {
  const [list, setList] = useState<TaskList | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const latest = useRef<TaskList | null>(null);
  const queue = useRef<Promise<void>>(Promise.resolve());

  const apply = useCallback((next: TaskList) => {
    latest.current = next;
    setList(next);
  }, []);

  const reload = useCallback(async () => {
    try {
      apply(await api.getTasks());
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    }
  }, [apply]);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Queued so two quick changes in one tab do not send the same version.
  const change = useCallback(
    (fn: (version: number) => Promise<TaskList>) => {
      const run = async () => {
        const current = latest.current;
        if (!current) return;
        try {
          apply(await fn(current.version));
          setNotice(null);
          setError(null);
        } catch (e) {
          if (e instanceof ApiError && e.code === 'STALE_VIEW') {
            apply(TaskListSchema.parse(e.details));
            setNotice(
              'The list changed in another tab or device, so your change was not applied. The current order is shown.',
            );
          } else {
            setError(messageOf(e));
          }
        }
      };
      queue.current = queue.current.then(run);
      return queue.current;
    },
    [apply],
  );

  return { list, notice, error, change, reload, setError };
}
