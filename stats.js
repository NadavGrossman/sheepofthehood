import { net } from './settle.js';

// rows: one member's seat in one closed night, oldest first, with its night's hand_value and the member's profile.
// streak counts the latest run: +3 is three winning nights in a row, -2 two losing ones.
export function stats(rows) {
  const by = new Map();
  for (const r of rows) {
    const v = net(r, r.nights.hand_value);
    const s = by.get(r.user_id) ?? { user_id: r.user_id, ...r.profiles, nights: 0, total: 0, best: -Infinity, worst: Infinity, wins: 0, streak: 0, nets: [] };
    by.set(r.user_id, { ...s, nights: s.nights + 1, total: Math.round((s.total + v) * 100) / 100, best: Math.max(s.best, v), worst: Math.min(s.worst, v),
      wins: s.wins + (v > 0), streak: v > 0 ? Math.max(s.streak, 0) + 1 : v < 0 ? Math.min(s.streak, 0) - 1 : 0, nets: [...s.nets, v] });
  }
  return [...by.values()];
}
