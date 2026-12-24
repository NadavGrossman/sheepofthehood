const done = (p) => p.buy_ins != null && p.final_hands != null;

export const allSubmitted = (players) => players.length >= 2 && players.every(done);

// Chips on the table minus chips bought, in hands. Must be 0 to close.
export const gap = (players) =>
  Math.round(players.filter(done).reduce((s, p) => s + Number(p.final_hands) - p.buy_ins, 0) * 100) / 100;

// Hands bought that no final count accounts for yet; below zero means more were counted than bought.
export const handsLeft = (players) =>
  Math.round(players.reduce((s, p) => s + (p.buy_ins ?? 0) - Number(p.final_hands ?? 0), 0) * 100) / 100;

// The hands sheet's next pending change: never 0, and never taking away more than the player has.
export const nextDraft = (draft, step, have) => {
  const next = draft + step || step;
  return have + next < 0 ? draft : next;
};

export const net = (p, handValue) =>
  done(p) ? Math.round((Number(p.final_hands) - p.buy_ins) * handValue * 100) / 100 : null;

// An order's total in equal shares; the agorot that don't divide go to the first ones, so the shares add up exactly.
export const split = (total, n) => {
  const c = Math.round(total * 100);
  return Array.from({ length: n }, (_, i) => (Math.floor(c / n) + (i < c % n)) / 100);
};

// food: one row per share of an order. It moves money between seats here and nowhere else, so net() stays poker only.
export function settle(players, handValue, food = []) {
  const bal = players.map((p) => ({ id: p.id, name: p.name, c: Math.round(net(p, handValue) * 100) }));
  const of = Object.fromEntries(bal.map((b) => [b.id, b]));
  for (const f of food) {
    const c = Math.round(f.amount * 100);
    of[f.payer_id].c += c;
    of[f.player_id].c -= c;
  }
  const debtors = bal.filter((b) => b.c < 0).sort((a, b) => a.c - b.c);
  const creditors = bal.filter((b) => b.c > 0).sort((a, b) => b.c - a.c);
  const out = [];
  let i = 0, j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amt = Math.min(-debtors[i].c, creditors[j].c);
    out.push({ from: debtors[i].name, to: creditors[j].name, amount: amt / 100 });
    debtors[i].c += amt;
    creditors[j].c -= amt;
    if (!debtors[i].c) i++;
    if (!creditors[j].c) j++;
  }
  return out;
}

// Each line starts with a right-to-left mark so WhatsApp lays it out as Hebrew even when names are in Latin letters.
export const summary = (night, players, url, food) =>
  [
    `\u200F🐑 כבש והשכונה · ${night.name} (יד = ${Number(night.hand_value)}₪)`,
    '',
    ...settle(players, night.hand_value, food).map((t) => `\u200F${t.from} משלם ל${t.to}: ${t.amount}₪`),
    '',
    url,
  ].join('\n');
