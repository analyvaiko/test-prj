export type Link = { predecessorId: string; followerId: string };

/** Adding predecessor -> follower makes a cycle exactly when predecessor is already reachable from follower (R5, FR-014). */
export function wouldCycle(links: Link[], predecessorId: string, followerId: string): boolean {
  const next = new Map<string, string[]>();
  for (const l of links) {
    next.set(l.predecessorId, [...(next.get(l.predecessorId) ?? []), l.followerId]);
  }
  const seen = new Set<string>();
  const stack = [followerId];
  while (stack.length > 0) {
    const node = stack.pop()!;
    if (node === predecessorId) return true;
    if (seen.has(node)) continue;
    seen.add(node);
    stack.push(...(next.get(node) ?? []));
  }
  return false;
}

/** True when both tasks are active and the predecessor is ranked below the follower (FR-015). */
export function contradictsOrder(
  position: Map<string, number>,
  predecessorId: string,
  followerId: string,
): boolean {
  const p = position.get(predecessorId);
  const f = position.get(followerId);
  return p !== undefined && f !== undefined && p > f;
}
