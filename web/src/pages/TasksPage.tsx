import { useState } from 'react';
import type { Status, TaskList } from '../../../shared/schemas';
import { api } from '../api/client';
import { CreateTaskForm } from '../components/CreateTaskForm';
import { TaskEditor } from '../components/TaskEditor';
import { TaskLine, type Relations } from '../components/TaskLine';
import { TaskPanel } from '../components/TaskPanel';
import { useTasks } from '../hooks/useTasks';

/** Predecessor and follower names per task, for the line annotations. */
function relationsFor(list: TaskList): Map<string, Relations> {
  const names = new Map([...list.active, ...list.inactive].map((t) => [t.id, t.subject]));
  const map = new Map<string, Relations>();
  const entry = (id: string) => {
    let e = map.get(id);
    if (!e) {
      e = { predecessors: [], followers: [] };
      map.set(id, e);
    }
    return e;
  };
  for (const d of list.dependencies) {
    entry(d.followerId).predecessors.push(names.get(d.predecessorId) ?? '?');
    entry(d.predecessorId).followers.push(names.get(d.followerId) ?? '?');
  }
  return map;
}

export function TasksPage({ onSignedOut }: { onSignedOut: () => void }) {
  const { list, notice, error, change, reload, setError } = useTasks();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  if (!list) return <p role="status">{error ?? 'Loading…'}</p>;

  const all = [...list.active, ...list.inactive];
  const selected = all.find((t) => t.id === selectedId) ?? null;
  const relations = relationsFor(list);

  const renderLine = (task: TaskList['active'][number]) => (
    <TaskLine
      task={task}
      relations={relations.get(task.id)}
      selected={task.id === selectedId}
      onEdit={() => setSelectedId(task.id)}
    />
  );

  async function signOut() {
    try {
      await api.signOut();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Sign-out failed');
      return;
    }
    onSignedOut();
  }

  return (
    <main className="tasks">
      <header>
        <h1>Tasks</h1>
        <button type="button" onClick={() => void signOut()}>
          Sign out
        </button>
      </header>

      {notice && (
        <p role="status" className="notice">
          {notice}{' '}
          <button type="button" onClick={() => void reload()}>
            Reload
          </button>
        </p>
      )}
      {error && <p role="alert" className="error">{error}</p>}

      <div className="layout">
        <div className="column">
          <CreateTaskForm onCreate={(subject) => void change((v) => api.createTask(v, subject))} />
          <TaskPanel
            title="Active"
            items={list.active}
            empty="No active tasks. Add one above."
            renderItem={renderLine}
            onMove={(id, index) => void change((v) => api.moveTask(v, id, index))}
          />
        </div>

        <div className="column">
          <TaskPanel title="Inactive" items={list.inactive} empty="No inactive tasks." renderItem={renderLine} />
        </div>

        <aside className="column">
          <label className="picker">
            Task to edit
            <select value={selectedId ?? ''} onChange={(e) => setSelectedId(e.target.value || null)}>
              <option value="">Select a task</option>
              {all.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.subject}
                </option>
              ))}
            </select>
          </label>
          {selected ? (
            <TaskEditor
              key={selected.id}
              task={selected}
              list={list}
              onStatus={(status: Status) => void change((v) => api.setStatus(v, selected.id, status))}
              onNotes={(notes) => void change(() => api.saveNotes(selected.id, notes))}
              onLink={(p, f) => void change((v) => api.createLink(v, p, f))}
              onUnlink={(id) => void change((v) => api.removeLink(v, id))}
              onDelete={() => {
                setSelectedId(null);
                void change((v) => api.deleteTask(v, selected.id));
              }}
            />
          ) : (
            <p className="muted">Choose a task with Edit, or from the list above, to change its status, notes or links.</p>
          )}
        </aside>
      </div>
    </main>
  );
}
