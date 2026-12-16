// Self-check for the pure ordering rules (data-model.md R4, R5). Run with: npm run check:domain -w api
import assert from 'node:assert/strict';
import { moveInOrder } from '../src/domain/ranking';
import { contradictsOrder, wouldCycle } from '../src/domain/dependencies';

// Move clamping (R4): a task stops directly below its predecessor and directly above its follower.
assert.deepEqual(moveInOrder(['A', 'B', 'C'], 'C', 0, [], []), ['C', 'A', 'B'], 'free move to top');
assert.deepEqual(moveInOrder(['A', 'B', 'C'], 'B', 0, ['A'], []), ['A', 'B', 'C'], 'predecessor stops the move');
assert.deepEqual(moveInOrder(['A', 'B', 'C'], 'A', 99, [], ['B']), ['A', 'B', 'C'], 'follower B stops A from moving down');
assert.deepEqual(moveInOrder(['A', 'B', 'C', 'D'], 'D', 0, ['B', 'C'], []), ['A', 'B', 'C', 'D'], 'lowest of several predecessors stops the move');
assert.deepEqual(moveInOrder(['A', 'B'], 'B', -5, [], []), ['B', 'A'], 'negative target clamps to top');

// Cycle detection (R5): adding p -> f cycles exactly when p is reachable from f.
const chain = [{ predecessorId: 'A', followerId: 'B' }, { predecessorId: 'B', followerId: 'C' }];
assert.equal(wouldCycle(chain, 'C', 'A'), true, 'closing a chain is a cycle');
assert.equal(wouldCycle(chain, 'A', 'C'), false, 'skipping ahead is not a cycle');
assert.equal(wouldCycle([], 'A', 'B'), false, 'no links, no cycle');
assert.equal(wouldCycle([], 'A', 'A'), true, 'self-loop counts as a cycle (SELF_LINK is also checked first in the service)');

// Order contradiction (FR-015): only when both are ranked and the predecessor is below the follower.
const position = new Map([['A', 0], ['B', 1]]);
assert.equal(contradictsOrder(position, 'A', 'B'), false, 'predecessor above follower is fine');
assert.equal(contradictsOrder(position, 'B', 'A'), true, 'predecessor below follower contradicts');
assert.equal(contradictsOrder(position, 'A', 'X'), false, 'inactive task never contradicts');

console.log('domain checks passed');
