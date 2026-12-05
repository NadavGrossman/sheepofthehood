import test from 'node:test';
import assert from 'node:assert/strict';
import { settle, gap, allSubmitted } from './settle.js';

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
