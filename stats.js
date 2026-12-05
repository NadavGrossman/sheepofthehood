import { net } from './settle.js';

// rows: one member's seat in one closed night, with its night's hand_value and the member's profile.
export function stats(rows) {
  const by = new Map();
  for (const r of rows) {
    const v = net(r, r.nights.hand_value);
    const s = by.get(r.user_id) ?? { user_id: r.user_id, ...r.profiles, nights: 0, total: 0, best: -Infinity, worst: Infinity };
    by.set(r.user_id, { ...s, nights: s.nights + 1, total: Math.round((s.total + v) * 100) / 100, best: Math.max(s.best, v), worst: Math.min(s.worst, v) });
  }
  return [...by.values()];
}
