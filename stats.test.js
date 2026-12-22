import test from 'node:test';
import assert from 'node:assert/strict';
import { stats } from './stats.js';

const row = (user_id, buy_ins, final_hands, hand_value = 25) =>
  ({ user_id, buy_ins, final_hands, nights: { hand_value }, profiles: { name: user_id.toUpperCase(), avatar: '000000' } });

test('one line per player: nights, total, best and worst night, wins, latest streak and each night', () => {
  const s = stats([row('a', 2, 0), row('b', 1, 3), row('a', 1, 2.5, 10), row('b', 2, 0.5, 10), row('a', 1, 2)]);
  assert.deepEqual(s, [
    { user_id: 'a', name: 'A', avatar: '000000', nights: 3, total: -10, best: 25, worst: -50, wins: 2, streak: 2, nets: [-50, 15, 25] },
    { user_id: 'b', name: 'B', avatar: '000000', nights: 2, total: 35, best: 50, worst: -15, wins: 1, streak: -1, nets: [50, -15] },
  ]);
});

test('a break-even night ends the streak', () => assert.equal(stats([row('a', 1, 2), row('a', 1, 1)])[0].streak, 0));

test('no rows, no lines', () => assert.deepEqual(stats([]), []));
