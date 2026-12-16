import type { ReactNode } from 'react';
import { SortableTaskList } from './SortableTaskList';

type Props<T extends { id: string }> = {
  title: string;
  items: T[];
  empty: string;
  renderItem: (item: T) => ReactNode;
  /** Only the active (left) panel is ranked. */
  onMove?: (id: string, index: number) => void;
};

export function TaskPanel<T extends { id: string }>({ title, items, empty, renderItem, onMove }: Props<T>) {
  return (
    <section className="panel" aria-label={title}>
      <h2>{title}</h2>
      {items.length === 0 ? (
        <p className="muted">{empty}</p>
      ) : onMove ? (
        <SortableTaskList items={items} renderItem={renderItem} onMove={onMove} />
      ) : (
        <ul className="plain">
          {items.map((item) => (
            <li key={item.id}>{renderItem(item)}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
