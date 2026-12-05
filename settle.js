const done = (p) => p.buy_ins != null && p.final_hands != null;

export const allSubmitted = (players) => players.length >= 2 && players.every(done);

// Chips on the table minus chips bought, in hands. Must be 0 to close.
export const gap = (players) =>
  Math.round(players.filter(done).reduce((s, p) => s + Number(p.final_hands) - p.buy_ins, 0) * 100) / 100;

export const net = (p, handValue) =>
  done(p) ? Math.round((Number(p.final_hands) - p.buy_ins) * handValue * 100) / 100 : null;

export function settle(players, handValue) {
  const bal = players.map((p) => ({ name: p.name, c: Math.round(net(p, handValue) * 100) }));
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
export const summary = (night, players, url) =>
  [
    `\u200F🐑 כבש והשכונה · ${night.name} (יד = ${Number(night.hand_value)}₪)`,
    '',
    ...settle(players, night.hand_value).map((t) => `\u200F${t.from} משלם ל${t.to}: ${t.amount}₪`),
    '',
    url,
  ].join('\n');
