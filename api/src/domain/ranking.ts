/**
 * Ranking rules (data-model.md R1, R4). Pure functions, no database.
 *
 * `order` is the ids of active tasks, top to bottom. Positions are indexes in that array.
 * `predecessors` and `followers` are the ids of the moved task's ACTIVE predecessors and followers.
 * Inactive links are excluded by the caller, so they never restrict ranking (FR-016).
 */
export function moveInOrder(
  order: string[],
  id: string,
  target: number,
  predecessors: string[],
  followers: string[],
): string[] {
  const rest = order.filter((x) => x !== id);
  const indexesOf = (ids: string[]) => ids.map((x) => rest.indexOf(x)).filter((i) => i >= 0);

  // Insert at index t puts `id` directly before rest[t].
  // It must come after every predecessor (t >= p + 1) and no later than every follower (t <= f).
  const lo = Math.max(-1, ...indexesOf(predecessors)) + 1;
  const hi = Math.min(rest.length, ...indexesOf(followers));
  const index = Math.min(Math.max(target, lo), hi);

  rest.splice(index, 0, id);
  return rest;
}
