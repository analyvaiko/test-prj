import { useState } from 'react';
import { STATUSES, type Status, type Task, type TaskList } from '../../../shared/schemas';
import { DependencyPicker } from './DependencyPicker';

type Props = {
  task: Task;
  list: TaskList;
  onStatus: (status: Status) => void;
  onNotes: (notes: string) => void;
  onLink: (predecessorId: string, followerId: string) => void;
  onUnlink: (dependencyId: string) => void;
  onDelete: () => void;
};

/** Notes, status and links for the selected task. Remounted per task via key. */
export function TaskEditor({ task, list, onStatus, onNotes, onLink, onUnlink, onDelete }: Props) {
  const [notes, setNotes] = useState(task.notes ?? '');
  const hasLinks = list.dependencies.some((d) => d.predecessorId === task.id || d.followerId === task.id);

  return (
    <div className="editor">
      <h3>{task.subject}</h3>

      <label>
        Status
        <select value={task.status} onChange={(e) => onStatus(e.target.value as Status)}>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>

      <label>
        Notes
        <textarea
          value={notes}
          maxLength={10000}
          rows={4}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={() => {
            if (notes !== (task.notes ?? '')) onNotes(notes);
          }}
        />
      </label>

      <DependencyPicker task={task} list={list} onLink={onLink} onUnlink={onUnlink} />

      <button
        type="button"
        className="danger"
        disabled={hasLinks}
        title={hasLinks ? 'Remove the task’s links before deleting it' : undefined}
        onClick={() => {
          if (window.confirm(`Delete “${task.subject}”? This cannot be undone.`)) onDelete();
        }}
      >
        Delete task
      </button>
    </div>
  );
}
