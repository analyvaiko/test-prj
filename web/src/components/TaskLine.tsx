import { ACTIVE_STATUSES, type Task } from '../../../shared/schemas';

export type Relations = { predecessors: string[]; followers: string[] };

type Props = {
  task: Task;
  relations?: Relations;
  selected: boolean;
  onEdit: () => void;
};

/** One line: "[Subject] - [Status]". Inactive tasks are struck through (FR-004, FR-008). */
export function TaskLine({ task, relations, selected, onEdit }: Props) {
  const inactive = !(ACTIVE_STATUSES as readonly string[]).includes(task.status);
  const hasLinks = relations && (relations.predecessors.length > 0 || relations.followers.length > 0);

  return (
    <div className={`task-line${inactive ? ' inactive' : ''}${selected ? ' selected' : ''}`}>
      <span className="text">
        <span className="subject">{task.subject}</span> - <span className="status">{task.status}</span>
      </span>
      {hasLinks && (
        <small className="links">
          {relations.predecessors.length > 0 && <>after: {relations.predecessors.join(', ')} </>}
          {relations.followers.length > 0 && <>before: {relations.followers.join(', ')}</>}
        </small>
      )}
      <button type="button" className="edit" onClick={onEdit} aria-label={`Edit ${task.subject}`}>
        Edit
      </button>
    </div>
  );
}
