import { useState } from 'react';
import type { Dependency, Task, TaskList } from '../../../shared/schemas';

type Props = {
  task: Task;
  list: TaskList;
  onLink: (predecessorId: string, followerId: string) => void;
  onUnlink: (dependencyId: string) => void;
};

/** Sets predecessor and follower tasks (FR-011). Refusals come back from the server and show in the page banner. */
export function DependencyPicker({ task, list, onLink, onUnlink }: Props) {
  const all = [...list.active, ...list.inactive];
  const subjectOf = (id: string) => all.find((t) => t.id === id)?.subject ?? 'Unknown task';
  const others = all.filter((t) => t.id !== task.id);

  const predecessors = list.dependencies.filter((d) => d.followerId === task.id);
  const followers = list.dependencies.filter((d) => d.predecessorId === task.id);

  return (
    <fieldset className="links-editor">
      <legend>Links</legend>
      <LinkGroup
        title="Predecessors (must stay above)"
        links={predecessors}
        label={(d: Dependency) => subjectOf(d.predecessorId)}
        onRemove={(d) => onUnlink(d.id)}
      />
      <Adder
        label="Add predecessor"
        tasks={others}
        onAdd={(id) => onLink(id, task.id)}
      />
      <LinkGroup
        title="Followers (must stay below)"
        links={followers}
        label={(d: Dependency) => subjectOf(d.followerId)}
        onRemove={(d) => onUnlink(d.id)}
      />
      <Adder label="Add follower" tasks={others} onAdd={(id) => onLink(task.id, id)} />
    </fieldset>
  );
}

function LinkGroup({
  title,
  links,
  label,
  onRemove,
}: {
  title: string;
  links: Dependency[];
  label: (d: Dependency) => string;
  onRemove: (d: Dependency) => void;
}) {
  if (links.length === 0) return null;
  return (
    <div>
      <strong>{title}</strong>
      <ul>
        {links.map((d) => (
          <li key={d.id}>
            {label(d)}{' '}
            <button type="button" onClick={() => onRemove(d)} aria-label={`Remove link to ${label(d)}`}>
              Remove
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Adder({ label, tasks, onAdd }: { label: string; tasks: Task[]; onAdd: (id: string) => void }) {
  const [choice, setChoice] = useState('');
  if (tasks.length === 0) return null;
  return (
    <div className="adder">
      <select value={choice} onChange={(e) => setChoice(e.target.value)} aria-label={label}>
        <option value="">Choose a task</option>
        {tasks.map((t) => (
          <option key={t.id} value={t.id}>
            {t.subject}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={!choice}
        onClick={() => {
          onAdd(choice);
          setChoice('');
        }}
      >
        {label}
      </button>
    </div>
  );
}
