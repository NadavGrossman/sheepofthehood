// The night screen: the table, its tallies and the settle-up.
import { settle, split, gap, net, allSubmitted, handsLeft, nextDraft, summary } from './settle.js';
import { avatar, randomCode } from './avatars.js';
import { $, h, fail, money, signed, tone, face, page, forget, db, user, params, nightId, signIn, shareLink } from './lib.js';

const handsText = (n) => (n === 1 ? 'יד אחת' : `${n} ידיים`);
// The plain night link is a view-only pass; with the group's invite code after it, the visitor can also take a seat.
const link = () => `${location.origin}${location.pathname}?n=${nightId}`;
const joinCode = params.get('join'), JOINING = 'joining';
// members stays empty for anyone outside the group: the database only lists a group to its own members.
let night, players = [], food = [], members = [], inviteCode, nightAdmins = new Set(), writes = 0;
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
  wireHands();
  wireCount();
  $('joinNight').onclick = joinNight;
  $('reopen').onclick = () => setClosed(false);

  $('seats').onclick = $('list').onclick = (e) => {
    const p = players.find((p) => p.id === e.target.closest('[data-id]')?.dataset.id);
    if (p && isAdmin(user?.id)) openHands(p);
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
const offText = (g) => `${g > 0 ? 'עודף' : 'חוסר'} של ${handsText(Math.abs(g))}`;
const finalPatch = (p, v) => {
  p.final_hands = v === '' ? null : Number(v);
  return { final_hands: p.final_hands };
};

// The hands sheet: one player's change is drafted here and only counts once the button that spells it out is pressed.
let handsId = null, draft = 1, leaving = false;
const sheetPlayer = () => players.find((p) => p.id === handsId);
function openHands(p) {
  handsId = p.id;
  draft = 1;
  leaving = false;
  $('handsWho').replaceChildren(face(p.avatar, 'w-10'), h('span', { dir: 'auto', className: 'min-w-0 truncate' }, p.name));
  renderHands();
  $('handsDlg').showModal();
}

function renderHands() {
  const p = sheetPlayer();
  if (!p) return $('handsDlg').close();
  const have = p.buy_ins ?? 0, final = p.final_hands;
  // Another manager may have taken hands away meanwhile.
  if (have + draft < 0) draft = -have || 1;
  const add = draft > 0;
  $('handsDraft').textContent = (add ? '+' : '−') + Math.abs(draft);
  $('handsPreview').replaceChildren(`היו ${have}, יהיו ${have + draft} · `, money((have + draft) * Number(night.hand_value) + '₪'));
  $('handsGo').textContent = `${add ? 'הוספת' : 'הורדת'} ${handsText(Math.abs(draft))}`;
  $('handsGo').className = 'btn btn-lg btn-block ' + (add ? 'btn-accent' : 'btn-error');
  $('hands').hidden = leaving;
  $('leave').hidden = !leaving;
  $('leaveBtn').hidden = leaving;
  $('leaveBtn').textContent = final == null ? 'לקום' : `סופי: ${final} ✓`;
  $('adminBtn').hidden = !p.user_id;
  $('adminBtn').disabled = permanent(p.user_id);
  $('adminBtn').textContent = p.is_admin ? 'מנהל ✓' : 'מנהל';
  $('adminBtn').classList.toggle('btn-accent', !!p.is_admin);
}

function wireHands() {
  $('hands').onclick = (e) => {
    const step = e.target.closest('[data-step]')?.dataset.step;
    if (!step) return;
    draft = nextDraft(draft, Number(step), sheetPlayer().buy_ins ?? 0);
    renderHands();
  };
  $('hands').onsubmit = (e) => {
    e.preventDefault();
    // The sheet stays pressable while it slides away; a second tap must not add again.
    if (!$('handsDlg').open) return;
    const p = sheetPlayer();
    $('handsDlg').close();
    navigator.vibrate?.(10);
    p.buy_ins = (p.buy_ins ?? 0) + draft;
    save(p.id, { buy_ins: p.buy_ins });
    render();
  };
  $('leaveBtn').onclick = () => {
    const p = sheetPlayer();
    if (seated(p) && blockLeave(p)) return;
    leaving = true;
    renderHands();
    const input = $('leave').final;
    input.value = p.final_hands ?? '';
    // Emptying a saved count puts the player back in the game.
    input.required = seated(p);
    input.focus();
  };
  $('leave').onsubmit = (e) => {
    e.preventDefault();
    const p = sheetPlayer();
    $('handsDlg').close();
    save(p.id, finalPatch(p, e.target.final.value));
    render();
  };
  $('adminBtn').onclick = () => { const p = sheetPlayer(); setNightAdmin(p.user_id, !p.is_admin); };
  $('removeBtn').onclick = async () => {
    const p = sheetPlayer();
    if (blockLeave(p) || blockFed(p) || !confirm(`להסיר את ${p.name}?`)) return;
    $('handsDlg').close();
    fail((await db.from('players').delete().eq('id', p.id)).error);
    load();
  };
}

// The count sheet: everyone's final hands in one pass, and the night closes from here once they add up.
function wireCount() {
  $('close').onclick = () => { renderCount(); $('countDlg').showModal(); };
  $('counts').onchange = (e) => {
    if (!e.target.reportValidity()) return;
    const p = players.find((p) => p.id === e.target.closest('li').dataset.id);
    save(p.id, finalPatch(p, e.target.value));
    render();
  };
  $('counts').onkeydown = (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const all = [...$('counts').querySelectorAll('input')], i = all.indexOf(e.target);
    const next = [...all.slice(i + 1), ...all.slice(0, i)].find((input) => !input.value);
    if (next) next.focus(); else e.target.blur();
  };
  $('count').onsubmit = (e) => { e.preventDefault(); setClosed(true); };
}

function renderCount() {
  const el = $('counts'), sig = JSON.stringify(players.map((p) => [p.id, p.avatar, p.name]));
  if (el.dataset.sig !== sig) {
    el.dataset.sig = sig;
    el.replaceChildren(...players.map((p) => {
      const li = h('li', { className: 'flex items-center gap-2 py-2' }, face(p.avatar, 'w-9'),
        h('div', { className: 'flex-1 min-w-0' }, h('b', { dir: 'auto', className: 'block truncate' }, p.name), h('span', { className: 'bought text-sm opacity-70' })),
        h('input', { type: 'number', inputMode: 'decimal', enterKeyHint: 'next', min: 0, step: 'any', placeholder: 'סופי', ariaLabel: `ידיים בסוף של ${p.name}`,
          className: 'input input-bordered w-24 px-1 text-center text-lg font-bold placeholder:font-normal' }));
      li.dataset.id = p.id;
      return li;
    }));
  }
  players.forEach((p, i) => {
    const li = el.children[i], input = li.querySelector('input'), final = String(p.final_hands ?? '');
    li.querySelector('.bought').textContent = `קנה ${handsText(p.buy_ins ?? 0)}`;
    // Only a changed saved value replaces the field, and never while it is being typed in.
    if (li.dataset.final !== final && input !== document.activeElement) { li.dataset.final = final; input.value = final; }
  });
  const left = handsLeft(players), all = allSubmitted(players), saving = queue.size > 0 || sending;
  $('countStatus').textContent = saving && all && !left ? 'שומר…'
    : all && !left ? 'הכול מתאזן ✓'
    : `נספרו ${players.filter((p) => !seated(p)).length} מתוך ${players.length} · `
      + (left < 0 || all ? offText(-left) : `עוד על השולחן: ${handsText(left)}`);
  $('countStatus').className = 'font-medium' + (left < 0 || (all && left) ? ' text-error' : '');
  $('countGo').disabled = !all || left !== 0 || saving;
}

// Taps pile up per player and go out as one write; a dropped connection retries instead of interrupting the game.
const queue = new Map();
let sending = false;
function save(id, patch) {
  writes++;
  queue.set(id, { ...queue.get(id), ...patch });
  // The night can't be ended on numbers the server hasn't got yet; the reload after the flush turns this back on.
  $('countGo').disabled = true;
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
  if (closed || !boss) { $('handsDlg').close(); $('countDlg').close(); }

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
  renderSeats(closed, hv, mine, boss);
  renderPanel(closed ? null : mine, hv);
  if ($('handsDlg').open) renderHands();
  if ($('countDlg').open) renderCount();

  const off = !closed && submitted && g !== 0;
  $('status').hidden = !off;
  $('status').textContent = off ? offText(g) : '';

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

function renderSeats(closed, hv, mine, boss) {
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
    seat.disabled = closed || !boss;
    seat.ariaLabel = `${p.name}, ${handsText(p.buy_ins ?? 0)}`;
    seat.className = 'seat' + (p === mine ? ' me' : '') + (p.is_admin ? ' admin' : '');
    const text = closed ? signed(v) : `${p.buy_ins ?? 0}${p.final_hands != null ? ' ✓' : ''}`;
    if (sub.dataset.t === closed + text) return;
    sub.dataset.t = closed + text;
    sub.className = closed ? tone(v) : '';
    sub.replaceChildren(...(closed ? [] : [h('i', { className: 'chip' })]), text);
  });
}

// The viewer's own seat under the table, read-only: hands in play, or the result after getting up.
function renderPanel(p, hv) {
  $('panel').hidden = !p;
  if (!p) return;
  const out = !seated(p), v = net(p, hv);
  $('panel').replaceChildren(h('div', { className: 'card-body p-4 gap-0 text-center' },
    h('strong', { className: 'text-4xl font-black tabular-nums leading-none ' + (out ? tone(v) : '') }, out ? signed(v) : 'ידיים: ' + (p.buy_ins ?? 0)),
    ...(out ? [] : [money((p.buy_ins ?? 0) * hv + '₪', 'text-sm opacity-70')])));
}

// Everyone's tallies in one list, for whoever runs the night; a tap opens the hands sheet.
function renderList(closed, hv) {
  const el = $('list'), sig = JSON.stringify([closed, hv, players.map((p) => [p.id, p.avatar, p.name, p.buy_ins, p.final_hands])]);
  if (el.dataset.sig === sig) return;
  el.dataset.sig = sig;
  el.replaceChildren(...players.map((p) => {
    const v = net(p, hv);
    const row = h('button', { type: 'button', disabled: closed, className: 'flex items-center gap-2 py-3 w-full text-start' },
      face(p.avatar, 'w-9'), h('b', { dir: 'auto', className: 'flex-1 min-w-0 truncate' }, p.name),
      ...(closed ? [money(signed(v), 'font-black ' + tone(v))] : [
        ...(seated(p) ? [] : [h('span', { className: 'badge badge-success' }, `סופי ${p.final_hands}`)]),
        money((p.buy_ins ?? 0) * hv + '₪', 'text-sm opacity-70'),
        h('strong', { className: 'w-8 text-center text-xl tabular-nums' }, p.buy_ins ?? 0)]));
    row.dataset.id = p.id;
    return h('li', {}, row);
  }));
}
