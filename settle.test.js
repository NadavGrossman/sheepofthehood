import test from 'node:test';
import assert from 'node:assert/strict';
import { settle, split, gap, allSubmitted, handsLeft, nextDraft } from './settle.js';

const p = (name, buy_ins, final_hands) => ({ name, buy_ins, final_hands });

test('settles with at most n-1 transfers that zero every balance', () => {
  const players = [p('A', 2, 0), p('B', 1, 0.5), p('C', 1, 3), p('D', 2, 2.5), p('E', 1, 1)];
  assert.equal(gap(players), 0);
  const t = settle(players, 25);
  assert.ok(t.length <= 3);
  const bal = { A: -50, B: -12.5, C: 50, D: 12.5 };
  for (const { from, to, amount } of t) {
    assert.ok(amount > 0);
    bal[from] += amount;
    bal[to] -= amount;
  }
  assert.deepEqual(bal, { A: 0, B: 0, C: 0, D: 0 });
});

test('gap and allSubmitted', () => {
  assert.equal(gap([p('A', 1, 0), p('B', 1, 1.5)]), -0.5);
  assert.equal(allSubmitted([p('A', 1, 0), p('B', 1, null)]), false);
  assert.equal(allSubmitted([p('A', 1, 0)]), false);
  assert.equal(allSubmitted([p('A', 1, 0), p('B', 1, 2)]), true);
});

test('food shares join the poker balances in one set of transfers', () => {
  const players = [{ id: 'a', ...p('A', 1, 2) }, { id: 'b', ...p('B', 1, 0) }, { id: 'c', ...p('C', 1, 1) }];
  // A bought a 90₪ order for all three; A's own share cancels out.
  const food = split(90, 3).map((amount, i) => ({ payer_id: 'a', player_id: players[i].id, amount }));
  assert.deepEqual(settle(players, 25, food), [{ from: 'B', to: 'A', amount: 55 }, { from: 'C', to: 'A', amount: 30 }]);
  assert.deepEqual(settle(players, 25), [{ from: 'B', to: 'A', amount: 25 }]);
});

test('an equal split hands out the odd agorot and still adds up', () => {
  assert.deepEqual(split(100, 3), [33.34, 33.33, 33.33]);
  assert.deepEqual(split(90, 2), [45, 45]);
});

test('handsLeft counts down to 0 and goes negative on a surplus', () => {
  assert.equal(handsLeft([p('A', 3, null), p('B', 2, 1.5)]), 3.5);
  assert.equal(handsLeft([p('A', 1, 0.7), p('B', 1, 1.3)]), 0);
  assert.equal(handsLeft([p('A', 1, null), p('B', 1, 3)]), -1);
});

test('nextDraft skips 0 and stops at the hands the player has', () => {
  assert.equal(nextDraft(1, 1, 2), 2);
  assert.equal(nextDraft(1, -1, 2), -1);
  assert.equal(nextDraft(-1, 1, 2), 1);
  assert.equal(nextDraft(-2, -1, 2), -2);
  assert.equal(nextDraft(1, -1, 0), 1);
});
