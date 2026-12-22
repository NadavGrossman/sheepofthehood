// The night screen: the table, its tallies and the settle-up.
import { settle, split, gap, net, allSubmitted, summary } from './settle.js';
import { avatar, randomCode } from './avatars.js';
import { $, h, fail, money, signed, tone, face, page, forget, db, user, params, nightId, signIn, shareLink } from './lib.js';

const handsText = (n) => (n === 1 ? 'יד אחת' : `${n} ידיים`);
// The plain night link is a view-only pass; with the group's invite code after it, the visitor can also take a seat.
const link = () => `${location.origin}${location.pathname}?n=${nightId}`;
const joinCode = params.get('join'), JOINING = 'joining';
// members stays empty for anyone outside the group: the database only lists a group to its own members.
let night, players = [], food = [], members = [], inviteCode, nightAdmins = new Set(), selected = null, writes = 0, leaving = null;
let listView = location.hash === '#list';

if (nightId) openNight();

// Motion on the table. These run from script, so the reduced-motion rule in style.css doesn't reach them.
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
function countTo(el, to) {
  const from = Number(el.dataset.v ?? to), t0 = performance.now();
  el.dataset.v = to;
  cancelAnimationFrame(el.raf);
  const tick = (t) => {
    const k = calm || from === to ? 1 : Math.min(1, (t - t0) / 400);
    el.textContent = (k < 1 ? Math.round(from + (to - from) * k) : to) + '₪';
    if (k < 1) el.raf = requestAnimationFrame(tick);
  };
  tick(t0);
}
// `what` leaves from `from` and fades on its way to `to`; both are { left, top } inside the table.
function fly(what, from, to, ms) {
  if (calm) return;
  const el = h('span', { className: 'fly', ariaHidden: 'true' }, what);
  $('seats').append(el);
  el.animate([{ ...from, opacity: 1 }, { ...to, opacity: 0 }], { duration: ms, easing: 'ease-in' }).onfinish = () => el.remove();
}
const MIDDLE = { left: '50%', top: '50%' };
const celebrate = () => ['🐑', '🪙', '🐑', '🪙', '🐑', '🪙', '🐑', '🪙'].forEach((e, i, all) => {
  const a = (i * 2 * Math.PI) / all.length;
  fly(e, MIDDLE, { left: 50 + 48 * Math.cos(a) + '%', top: 50 + 48 * Math.sin(a) + '%' }, 900);
});
let wasClosed;

async function openNight() {
  // Members share the link that also lets the visitor join; everyone else can only pass on the view link.
  $('inviteBtn').onclick = () => (inviteCode ? shareLink('הזמנה לערב', `${link()}&join=${inviteCode}`) : shareLink('צפייה בערב', link()));
  $('viewBtn').onclick = () => { listView = !listView; history.replaceState(null, '', listView ? '#list' : location.pathname + location.search); render(); };
  wireAdd();
  wireFood();
  $('joinNight').onclick = joinNight;
  $('close').onclick = () => setClosed(true);
  $('reopen').onclick = () => setClosed(false);

  $('seats').onclick = (e) => {
    const id = e.target.closest('.seat')?.dataset.id;
    if (!isAdmin(user?.id) || !players.some((p) => p.id === id)) return;
    selected = selected === id ? null : id;
    render();
  };
  const panel = $('panel');
  panel.onclick = async (e) => {
    const p = players.find((p) => p.id === panel.dataset.pid);
    if (!p) return;
    const step = e.target.closest('[data-step]')?.dataset.step;
    if (step) bump(p, step);
    else if (e.target.closest('.admin')) setNightAdmin(p.user_id, !p.is_admin);
    else if (e.target.closest('.leave')) {
      if (seated(p) && blockLeave(p)) return;
      leaving = p.id;
      render();
      panel.querySelector('input').focus();
    } else if (e.target.closest('.done')) {
      selected = null;
      render();
    } else if (e.target.closest('.remove') && !blockLeave(p) && !blockFed(p) && confirm(`להסיר את ${p.name}?`)) {
      fail((await db.from('players').delete().eq('id', p.id)).error);
      load();
    }
  };
  panel.onsubmit = (e) => {
    e.preventDefault();
    const p = players.find((p) => p.id === panel.dataset.pid), v = panel.querySelector('input').value;
    const patch = finalPatch(p, v);
    leaving = null;
    render();
    save(p.id, patch);
  };

  $('list').onclick = (e) => {
    const step = e.target.closest('[data-step]')?.dataset.step;
    if (step) bump(players.find((p) => p.id === e.target.closest('li').dataset.id), step);
  };
  $('list').onchange = (e) => {
    const li = e.target.closest('li'), p = players.find((p) => p.id === li.dataset.id);
    const patch = finalPatch(p, e.target.value);
    render();
    save(p.id, patch);
  };

  // Back from signing in to take a seat: carry on where the visitor left off.
  if (user && sessionStorage[JOINING]) await joinNight(); else await load();
  if (!night) return;
  // shortcut: 5s polling instead of realtime, which can't see the x-night header the public link relies on.
  // Leaving the page sends whatever is still waiting, so a tap right before the back arrow isn't lost.
  document.addEventListener('visibilitychange', () => (document.hidden ? flush() : load()));
  addEventListener('pagehide', flush);
  setInterval(() => document.hidden || load(), 5000);
}

const me = () => players.find((p) => user && p.user_id === user.id);
const seated = (p) => p.final_hands == null;
const permanent = (uid) => members.some((m) => m.user_id === uid && m.is_admin);
// Mirrors is_night_admin in schema.sql, which is what actually enforces it.
const isAdmin = (uid) => !!uid && (permanent(uid) || nightAdmins.has(uid));
// UI guard only: the last admin still playing can't get up while others are, so someone at the table can always run it.
function blockLeave(p) {
  const others = players.filter((q) => q !== p && seated(q));
  const stuck = p.is_admin && others.length && !others.some((q) => q.is_admin);
  if (stuck) alert('קודם ממנים מנהל אחר');
  return stuck;
}
// The database refuses too: a share with no seat behind it would leave the order's total short.
function blockFed(p) {
  const fed = food.some((f) => f.payer_id === p.id || f.player_id === p.id);
  if (fed) alert('קודם מוחקים את הזמנות האוכל שלו');
  return fed;
}
const finalPatch = (p, v) => {
  p.final_hands = v === '' ? null : Number(v);
  return { final_hands: p.final_hands };
};

function bump(p, step) {
  navigator.vibrate?.(10);
  p.buy_ins = Math.max(0, (p.buy_ins ?? 0) + Number(step));
  render();
  save(p.id, { buy_ins: p.buy_ins });
}

// Taps pile up per player and go out as one write; a dropped connection retries instead of interrupting the game.
const queue = new Map();
let sending = false;
function save(id, patch) {
  writes++;
  queue.set(id, { ...queue.get(id), ...patch });
  // The night can't be ended on numbers the server hasn't got yet; the reload after the flush turns this back on.
  $('close').disabled = true;
  clearTimeout(save.timer);
  save.timer = setTimeout(flush, 400);
}

async function flush() {
  clearTimeout(save.timer);
  if (sending) return;
  sending = true;
  while (queue.size) {
    const [id, patch] = queue.entries().next().value;
    queue.delete(id);
    const { error, status } = await db.from('players').update(patch).eq('id', id);
    // No status means the request never arrived: keep the change, newer taps winning, and try again.
    if (error && !status) {
      queue.set(id, { ...patch, ...queue.get(id) });
      $('unsaved').hidden = false;
      await new Promise((r) => setTimeout(r, 2000));
    } else fail(error);
  }
  sending = false;
  $('unsaved').hidden = true;
  // Counts as a write so a refresh that started before the save landed can't put the old numbers back.
  writes++;
  load();
}

// Visitors sign in first and come back here; then the invite code (or membership) seats them.
async function joinNight() {
  if (!user) { sessionStorage[JOINING] = 1; return signIn(); }
  sessionStorage.removeItem(JOINING);
  if (!fail((await db.rpc('join_night', { p_code: joinCode, p_night: nightId })).error)) return load();
  forget();
  location.replace(link());
}

async function setClosed(closed) {
  fail((await db.rpc('set_closed', { p_night: nightId, p_closed: closed })).error);
  load();
}

async function setNightAdmin(uid, on) {
  const q = db.from('night_admins');
  fail((await (on ? q.insert({ night_id: nightId, user_id: uid }) : q.delete().eq('night_id', nightId).eq('user_id', uid))).error);
  await load();
}

const stepBtn = (d, label) => {
  const b = h('button', { type: 'button', className: 'btn btn-circle btn-sm text-lg ' + (d > 0 ? 'btn-accent' : 'btn-neutral'), textContent: d > 0 ? '+' : '−', ariaLabel: label });
  b.dataset.step = d;
  return b;
};

// The add dialog: unseated group members plus any guests typed in, each with a tick and a starting number of hands.
let picks = [];
function openAdd() {
  picks = members.filter((m) => !players.some((p) => p.user_id === m.user_id))
    .map((m) => ({ user_id: m.user_id, ...m.profiles, hands: 1, on: false }));
  $('guest').hidden = true;
  $('guestBtn').hidden = false;
  renderPicks();
  $('addDlg').showModal();
}

function renderPicks() {
  $('picks').replaceChildren(...picks.map((p, i) => {
    const li = h('li', { className: 'flex items-center gap-2 py-2' },
      h('label', { className: 'flex items-center gap-2 flex-1 min-w-0 cursor-pointer' },
        h('input', { type: 'checkbox', className: 'checkbox checkbox-accent', checked: p.on }), face(p.avatar, 'w-9'),
        h('b', { dir: 'auto', className: 'truncate' }, p.name), ...(p.user_id ? [] : [h('span', { className: 'badge badge-sm' }, 'אורח')])),
      h('span', { dir: 'ltr', className: 'flex items-center gap-1' }, stepBtn(-1, 'פחות ידיים'),
        h('strong', { className: 'w-6 text-center text-lg tabular-nums' }, p.hands), stepBtn(1, 'עוד יד')));
    li.dataset.i = i;
    return li;
  }));
  $('addGo').disabled = !picks.some((p) => p.on);
}

function wireAdd() {
  $('addOther').onclick = openAdd;
  $('addInvite').onclick = () => { $('addDlg').close(); $('inviteBtn').click(); };
  $('guestBtn').onclick = () => { $('guestBtn').hidden = true; $('guest').hidden = false; $('guest').name.focus(); };
  $('guest').onsubmit = (e) => {
    e.preventDefault();
    picks.unshift({ name: e.target.name.value.trim(), avatar: randomCode(), hands: 1, on: true });
    e.target.reset();
    renderPicks();
  };
  $('picks').onchange = (e) => { picks[e.target.closest('li').dataset.i].on = e.target.checked; renderPicks(); };
  $('picks').onclick = (e) => {
    const step = e.target.closest('[data-step]')?.dataset.step;
    if (!step) return;
    const p = picks[e.target.closest('li').dataset.i];
    p.hands = Math.max(1, p.hands + Number(step));
    p.on = true;
    renderPicks();
  };
  $('addGo').onclick = async () => {
    // Two seats at one table can't share a name, so a clash gets a number after it.
    const taken = new Set(players.map((p) => p.name));
    const rows = picks.filter((p) => p.on).map(({ user_id = null, name, avatar, hands }) => {
      let free = name;
      for (let i = 2; taken.has(free); i++) free = `${name.slice(0, 27)} ${i}`;
      taken.add(free);
      return { night_id: nightId, user_id, name: free, avatar, buy_ins: hands };
    });
    const { error } = await db.from('players').insert(rows);
    await load();
    if (fail(error)) $('addDlg').close();
  };
}

// The food dialog: who paid, how much, and who shares it. Equal shares unless the switch is off, then an amount each.
let eats = [];
// One share per ticked player, in the order of the list.
function shares() {
  const f = $('food'), on = eats.filter((e) => e.on);
  const amounts = f.equal.checked ? split(Number(f.total.value), on.length) : on.map((e) => Number(e.amount));
  return on.map((e, i) => ({ player_id: e.id, amount: amounts[i] }));
}

function renderEaters() {
  const equal = $('food').equal.checked;
  $('eaters').replaceChildren(...eats.map((e, i) => {
    const li = h('li', { className: 'flex items-center gap-2 py-2' },
      h('label', { className: 'flex items-center gap-2 flex-1 min-w-0 cursor-pointer' },
        h('input', { type: 'checkbox', className: 'checkbox checkbox-accent', checked: e.on }), face(e.avatar, 'w-9'),
        h('b', { dir: 'auto', className: 'truncate' }, e.name)),
      equal ? money('', 'share font-bold tabular-nums')
        : h('input', { type: 'number', inputMode: 'decimal', min: 0, step: 0.01, value: e.amount, disabled: !e.on, placeholder: '₪', ariaLabel: `הסכום של ${e.name}`,
            className: 'input input-bordered input-sm w-20 px-1 text-center font-bold placeholder:font-normal' }));
    li.dataset.i = i;
    return li;
  }));
  refreshFood();
}

// Runs on every keystroke, so it only touches text: rebuilding the list would take the focus away.
function refreshFood() {
  const total = Math.round(Number($('food').total.value) * 100), rows = shares();
  const left = total - rows.reduce((s, r) => s + Math.round(r.amount * 100), 0);
  let k = 0;
  eats.forEach((e, i) => {
    const el = $('eaters').children[i].querySelector('.share');
    if (el) el.textContent = e.on && total > 0 ? rows[k].amount + '₪' : '';
    if (e.on) k++;
  });
  $('foodLeft').hidden = !(total > 0) || !left;
  $('foodLeft').textContent = left > 0 ? `נשארו ${left / 100}₪ לחלק` : `חולקו ${-left / 100}₪ יותר מדי`;
  $('foodGo').disabled = !(total > 0) || !rows.length || left !== 0;
}

function wireFood() {
  const f = $('food');
  $('addFood').onclick = () => {
    eats = players.map(({ id, name, avatar }) => ({ id, name, avatar, on: true, amount: '' }));
    f.reset();
    f.payer.replaceChildren(...players.map((p) => h('option', { value: p.id, textContent: p.name })));
    f.payer.value = (me() ?? players[0]).id;
    renderEaters();
    $('foodDlg').showModal();
  };
  f.oninput = (e) => {
    const li = e.target.closest('li');
    if (li && e.target.type === 'number') eats[li.dataset.i].amount = e.target.value;
    refreshFood();
  };
  f.onchange = (e) => {
    if (e.target.type !== 'checkbox') return;
    const li = e.target.closest('li');
    if (li) eats[li.dataset.i].on = e.target.checked;
    renderEaters();
  };
  f.onsubmit = async (e) => {
    e.preventDefault();
    const order_id = crypto.randomUUID();
    const rows = shares().filter((s) => s.amount > 0).map((s) => ({ night_id: nightId, order_id, payer_id: f.payer.value, ...s }));
    const { error } = await db.from('food').insert(rows);
    await load();
    if (fail(error)) $('foodDlg').close();
  };
  $('orders').onclick = async (e) => {
    const id = e.target.closest('[data-order]')?.dataset.order;
    if (!id || !confirm('למחוק את ההזמנה?')) return;
    fail((await db.from('food').delete().eq('order_id', id)).error);
    load();
  };
}

async function load() {
  const w = writes;
  // One request for the whole screen. Visitors may not read groups at all; a signed-in outsider just gets none back.
  const { data, error, status } = await db.from('nights')
    .select('*, players(*), night_admins(user_id), food(*)' + (user ? ', groups(invite_code, group_members(user_id, is_admin, profiles(name, avatar)))' : ''))
    .eq('id', nightId).order('name', { referencedTable: 'players' }).maybeSingle();
  // A refresh that failed on the way leaves the screen as it is; the next one catches up.
  if (error && night) return;
  if (error && !status) { $('stuck').hidden = false; return; }
  $('night').hidden = $('inviteBtn').hidden = !data;
  $('missing').hidden = !!data;
  // A fetch that raced a tap would put the old count back for a moment; the save's own reload follows.
  if (!data || w !== writes || queue.size || sending) return;
  night = data; players = data.players; food = data.food; nightAdmins = new Set(data.night_admins.map((r) => r.user_id));
  members = data.groups?.group_members ?? []; inviteCode = data.groups?.invite_code;
  $('back').href = '?g=' + night.group_id;
  $('back').hidden = !members.length;
  render();
}

function render() {
  const closed = !!night.closed_at, hv = Number(night.hand_value), mine = me(), boss = isAdmin(user?.id);
  // Crowns are for group members; the public link shows the table without roles.
  for (const p of players) p.is_admin = members.length > 0 && isAdmin(p.user_id);
  if (!boss) listView = false;
  $('viewBtn').hidden = !boss;
  page(night.name);
  if (!players.some((p) => p.id === selected)) selected = null;

  const g = gap(players), submitted = allSubmitted(players), ready = submitted && g === 0;
  const transfers = ready ? settle(players, hv, food) : [];

  const hands = players.reduce((s, p) => s + (p.buy_ins ?? 0), 0);
  countTo($('pot'), hands * hv);
  if (wasClosed === false && closed) celebrate();
  wasClosed = closed;
  $('potSub').replaceChildren(h('b', { dir: 'auto' }, night.name), `${handsText(hands)} × `, money(hv + '₪'));
  $('seatView').hidden = listView;
  $('list').hidden = !listView || !players.length;
  $('viewBtn').ariaLabel = listView ? 'תצוגת שולחן' : 'תצוגת רשימה';
  $('viewBtn').classList.toggle('btn-active', listView);
  renderList(closed, hv);
  renderSeats(closed, hv, mine);
  // The controls under the table belong to the viewer, or to whichever seat they tapped.
  const sel = players.find((p) => p.id === selected);
  renderPanel(closed ? null : sel ?? mine, !boss ? 'view' : sel && sel !== mine ? 'manage' : 'own', hv);

  const off = !closed && submitted && g !== 0;
  $('status').hidden = !off;
  $('status').textContent = off ? `${g > 0 ? 'עודף' : 'חוסר'} של ${handsText(Math.abs(g))}` : '';

  const byName = Object.fromEntries(players.map((p) => [p.name, p]));
  const who = (name) => h('span', { className: 'flex items-center gap-2 flex-1 min-w-0 font-medium' },
    face(byName[name].avatar, 'w-9'), h('span', { dir: 'auto', className: 'truncate' }, name));
  $('payouts').hidden = !closed;
  const paySig = JSON.stringify(transfers);
  if ($('transfers').dataset.sig !== paySig) {
    $('transfers').dataset.sig = paySig;
    $('transfers').replaceChildren(...(transfers.length
      ? transfers.map((t, i) => h('li', { className: 'flex items-center gap-2 py-3', style: `--i:${i}` },
          who(t.from), h('span', { className: 'opacity-60', ariaLabel: 'משלם ל' }, '←'), who(t.to),
          money(t.amount + '₪', 'badge badge-accent badge-lg font-black min-w-16')))
      : [h('li', { className: 'py-3 opacity-70' }, 'אין תשלומים.')]));
  }

  renderOrders(!closed && boss);
  $('addOther').hidden = closed || !boss;
  $('addFood').hidden = closed || !boss || players.length < 2;
  $('joinNight').hidden = closed || !!mine || !(joinCode || members.length);
  $('wa').hidden = !closed;
  $('wa').href = 'https://wa.me/?text=' + encodeURIComponent(summary(night, players, link(), food));
  $('close').hidden = closed || players.length < 2 || !boss;
  $('close').disabled = !ready || queue.size > 0 || sending;
  $('reopen').hidden = !closed || !boss;
}

// The night's food orders: who paid, the total, and each share. Whoever runs an open night can delete one.
function renderOrders(editable) {
  const orders = new Map();
  for (const f of food) orders.set(f.order_id, [...(orders.get(f.order_id) ?? []), f]);
  $('foodCard').hidden = !orders.size;
  const sig = JSON.stringify([food, editable, players.map((p) => [p.id, p.name, p.avatar])]);
  if ($('orders').dataset.sig === sig) return;
  $('orders').dataset.sig = sig;
  // No time on an order, so they keep a fixed order by id; shares follow the players' own order.
  $('orders').replaceChildren(...[...orders].sort(([a], [b]) => a.localeCompare(b)).map(([id, rows]) => {
    const payer = players.find((p) => p.id === rows[0].payer_id);
    const total = rows.reduce((s, r) => s + Math.round(r.amount * 100), 0) / 100;
    const bin = h('button', { type: 'button', className: 'btn btn-ghost btn-sm btn-circle', ariaLabel: 'מחיקת ההזמנה' }, '🗑');
    bin.dataset.order = id;
    return h('li', { className: 'flex items-center gap-2 py-3' },
      face(payer.avatar, 'w-9'),
      h('div', { className: 'flex-1 min-w-0' },
        h('b', { dir: 'auto', className: 'block truncate' }, payer.name),
        h('p', { className: 'text-sm opacity-70' }, players.flatMap((p) => rows.filter((r) => r.player_id === p.id).map((r) => `${p.name} ${r.amount}₪`)).join(' · '))),
      money(total + '₪', 'badge badge-accent badge-lg font-black min-w-16'), ...(editable ? [bin] : []));
  }));
}

function renderSeats(closed, hv, mine) {
  // The viewer sits at the bottom of the table, everyone else around from there.
  const order = [...players.filter((p) => p === mine), ...players.filter((p) => p !== mine)];
  const el = $('seats'), n = order.length;
  // Sheep are rebuilt only when the seating changes; redrawing them on every tap makes the table flicker.
  const sig = JSON.stringify([mine?.id, order.map((p) => [p.id, p.avatar, p.name])]);
  if (el.dataset.sig !== sig) {
    el.dataset.sig = sig;
    el.className = n > 9 ? 'tiny' : n > 6 ? 'small' : '';
    el.replaceChildren(...order.map((p, i) => {
      const angle = Math.PI / 2 + (i * 2 * Math.PI) / n;
      const seat = h('button', { type: 'button' }, avatar(p.avatar),
        h('span', { className: 'plate' }, h('b', { dir: 'auto' }, p.name), h('span', { dir: 'ltr' })));
      seat.dataset.id = p.id;
      seat.style.left = 50 + 37 * Math.cos(angle) + '%';
      seat.style.top = 50 + 43 * Math.sin(angle) + '%';
      return seat;
    }));
  }
  order.forEach((p, i) => {
    const seat = el.children[i], sub = seat.querySelector('.plate span'), v = net(p, hv);
    // A hand bought, here or on someone else's phone, sends a chip to the pot.
    if (p.buy_ins > seat.dataset.b) fly(h('i', { className: 'chip' }), { left: seat.style.left, top: seat.style.top }, MIDDLE, 500);
    seat.dataset.b = p.buy_ins ?? 0;
    seat.disabled = closed;
    seat.ariaPressed = p.id === selected;
    seat.ariaLabel = `${p.name}, ${handsText(p.buy_ins ?? 0)}`;
    seat.className = 'seat' + (p.id === selected ? ' sel' : '') + (p === mine ? ' me' : '') + (p.is_admin ? ' admin' : '');
    const text = closed ? signed(v) : `${p.buy_ins ?? 0}${p.final_hands != null ? ' ✓' : ''}`;
    if (sub.dataset.t === closed + text) return;
    sub.dataset.t = closed + text;
    sub.className = closed ? tone(v) : '';
    sub.replaceChildren(...(closed ? [] : [h('i', { className: 'chip' })]), text);
  });
}

// Hands bought, then final stack + checkout. Mode 'manage' (someone else's seat) adds their name, admin toggle and remove/done;
// 'view' is the read-only count a seated non-admin sees.
function renderPanel(p, mode, hv) {
  const manage = mode === 'manage';
  const panel = $('panel');
  panel.hidden = !p;
  if (!p) return;
  // Rebuild only when the player changes, so taps and typing never lose focus.
  const key = p.id + p.avatar + mode;
  if (panel.dataset.key !== key) {
    panel.dataset.key = key;
    panel.dataset.pid = p.id;
    delete panel.dataset.final;
    const head = (...buttons) => h('div', { className: 'flex items-center gap-2' },
      face(p.avatar, 'w-10'), h('b', { dir: 'auto', className: 'flex-1 min-w-0 truncate text-lg' }, p.name), ...buttons,
      h('button', { type: 'button', className: 'btn btn-ghost btn-sm btn-circle done', textContent: '✕', ariaLabel: 'סגירה' }));
    const count = () => h('div', { className: 'count text-center', ariaLive: 'polite' },
      h('strong', { className: 'block text-4xl font-black tabular-nums leading-none' }), money('', 'text-sm opacity-70'));
    const step = (d, label, cls) => {
      const b = h('button', { type: 'button', className: `btn btn-circle btn-lg text-3xl shadow ${cls}`, textContent: d > 0 ? '+' : '−', ariaLabel: label });
      b.dataset.step = d;
      return b;
    };
    const form = () => h('form', { className: 'card-body gap-4 p-4' },
      ...(manage ? [head(h('button', { type: 'button', className: 'btn btn-sm admin' }),
        h('button', { type: 'button', className: 'btn btn-ghost btn-sm text-error remove', textContent: 'הסרה' }))] : []),
      h('div', { dir: 'ltr', className: 'flex items-center justify-between bg-base-200 rounded-box p-2' },
        step(-1, 'הורדת יד', 'btn-neutral'),
        count(),
        step(1, 'קניית יד נוספת', 'btn-accent')),
      h('button', { type: 'button', className: 'leave btn btn-lg btn-block' }),
      h('div', { className: 'final flex items-center gap-2' },
        h('input', { type: 'number', inputMode: 'decimal', min: 0, step: 'any', placeholder: 'ידיים בסוף', ariaLabel: 'ידיים בסוף',
          className: 'input input-bordered input-lg flex-1 min-w-0 text-center font-bold placeholder:font-normal placeholder:text-base' }),
        h('button', { className: 'btn btn-lg btn-neutral', textContent: 'אישור' })));
    if (mode === 'view') panel.replaceChildren(h('div', { className: 'card-body p-4' }, count()));
    else panel.replaceChildren(form());
  }
  const strong = panel.querySelector('.count strong'), out = mode === 'view' && !seated(p), v = net(p, hv);
  strong.textContent = out ? signed(v) : (mode === 'view' ? 'ידיים: ' : '') + (p.buy_ins ?? 0);
  strong.className = 'block text-4xl font-black tabular-nums leading-none ' + (out ? tone(v) : '');
  panel.querySelector('.count span').textContent = out ? '' : (p.buy_ins ?? 0) * hv + '₪';
  if (mode === 'view') return;
  const toggle = panel.querySelector('.admin');
  if (toggle) {
    toggle.textContent = p.is_admin ? 'מנהל ✓' : 'מנהל';
    toggle.classList.toggle('btn-accent', !!p.is_admin);
    toggle.hidden = !p.user_id;
    toggle.disabled = permanent(p.user_id);
  }
  const input = panel.querySelector('input'), leave = panel.querySelector('.leave'), final = String(p.final_hands ?? '');
  // Only overwrite the field when the saved value changes, so a number typed but not yet confirmed survives the refresh.
  if (panel.dataset.final !== final) { panel.dataset.final = final; input.value = final; }
  input.required = !final;
  // The final-hands field only appears after "getting up", so nobody fills it mid-game.
  leave.hidden = leaving === p.id;
  panel.querySelector('.final').hidden = leaving !== p.id;
  leave.textContent = final ? `סופי: ${final} ✓` : 'לקום';
  leave.className = 'leave btn btn-lg btn-block ' + (final ? 'btn-success' : 'btn-outline');
}

// Everyone's tallies in one list, for whoever runs the night: − / + per player and the final hands field.
function renderList(closed, hv) {
  const el = $('list');
  const sig = JSON.stringify(players.map((p) => [p.id, p.avatar, p.name]));
  if (el.dataset.sig !== sig) {
    el.dataset.sig = sig;
    el.replaceChildren(...players.map((p) => {
      const li = h('li', { className: 'flex items-center gap-2 py-2' },
        face(p.avatar, 'w-9'), h('b', { dir: 'auto', className: 'flex-1 min-w-0 truncate' }, p.name),
        money('', 'net font-black'),
        h('span', { dir: 'ltr', className: 'steps flex items-center gap-1' }, stepBtn(-1, 'הורדת יד'),
          h('strong', { className: 'w-6 text-center text-lg tabular-nums' }), stepBtn(1, 'קניית יד נוספת')),
        h('input', { type: 'number', inputMode: 'decimal', min: 0, step: 'any', placeholder: 'סופי', ariaLabel: `ידיים בסוף של ${p.name}`,
          className: 'input input-bordered input-sm w-16 px-1 text-center font-bold placeholder:font-normal' }));
      li.dataset.id = p.id;
      return li;
    }));
  }
  players.forEach((p, i) => {
    const li = el.children[i], input = li.querySelector('input'), netEl = li.querySelector('.net'), v = net(p, hv), final = String(p.final_hands ?? '');
    li.querySelector('strong').textContent = p.buy_ins ?? 0;
    if (li.dataset.final !== final) { li.dataset.final = final; input.value = final; }
    input.disabled = closed;
    li.querySelector('.steps').hidden = closed;
    netEl.hidden = !closed;
    netEl.className = 'net font-black ' + tone(v);
    netEl.textContent = closed ? signed(v) : '';
  });
}
