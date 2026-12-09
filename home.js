// Everything outside a night: welcome, home, settings, joining by invite, and one group's page.
import { $, h, fail, money, signed, tone, face, missing, page, forget, tabs, swipeRow, db, user, profile, groups, params, nightId, signIn, askSheep, shareLink, codeBox } from './lib.js';
import { avatar } from './avatars.js';
import { stats } from './stats.js';
import { net } from './settle.js';

const groupId = params.get('g'), code = params.get('join');

// Night invites from before the spectator view pointed here; send them on to the night.
if (code && params.get('to')) location.replace(`?n=${params.get('to')}&join=${code}`);
else if (!nightId) {
  if (!user) openWelcome();
  else if (code) join();
  else if (groupId) openGroup();
  else if (params.has('me')) openSettings();
  else openHome();
}

function openWelcome() {
  $('bar').hidden = true;
  $('welcome').hidden = false;
  $('crew').append(...['123214', '342051', '000000', '415532', '561103'].map(avatar));
  $('signIn').onclick = signIn;
}

async function join() {
  const { data, error } = await db.rpc('join_group', { p_code: code });
  if (error) return missing();
  forget();
  location.replace('?g=' + data);
}

// Members' seats in closed nights, as far as this user may see them; `narrow` picks one group or one player.
async function closedSeats(narrow) {
  const { data, error } = await narrow(db.from('players')
    .select('user_id, buy_ins, final_hands, nights!inner(group_id, hand_value, created_at), profiles!inner(name, avatar)')
    .not('user_id', 'is', null).not('nights.closed_at', 'is', null));
  fail(error);
  return data ?? [];
}

const COLS = [['name', 'שחקן'], ['nights', 'ערבים'], ['total', 'סה״כ'], ['best', 'שיא'], ['worst', 'שפל']];
function statsTable(el, rows, sort = { key: 'total', dir: -1 }) {
  const lines = stats(rows).sort((a, b) =>
    sort.dir * (sort.key === 'name' ? a.name.localeCompare(b.name, 'he') : a[sort.key] - b[sort.key]));
  if (!lines.length) return el.replaceChildren(h('p', { className: 'opacity-70 py-2' }, 'אין נתונים.'));
  el.replaceChildren(h('table', { className: 'table table-sm' },
    h('thead', {}, h('tr', {}, ...COLS.map(([key, label]) => {
      const on = sort.key === key;
      const btn = h('button', { type: 'button', className: 'font-bold whitespace-nowrap' }, label + (on ? (sort.dir > 0 ? ' ▲' : ' ▼') : ''));
      btn.onclick = () => statsTable(el, rows, { key, dir: on ? -sort.dir : -1 });
      return h('th', { className: 'px-1', ariaSort: on ? (sort.dir > 0 ? 'ascending' : 'descending') : 'none' }, btn);
    }))),
    h('tbody', {}, ...lines.map((s, i) => h('tr', { className: s.user_id === user.id ? 'bg-base-200' : '' },
      h('td', { className: 'px-1' }, h('span', { className: 'flex items-center gap-2' },
        h('span', { className: 'w-4 text-center opacity-60 tabular-nums' }, i + 1), face(s.avatar, 'w-7'), h('b', { dir: 'auto' }, s.name))),
      h('td', { className: 'px-1 tabular-nums' }, s.nights),
      ...['total', 'best', 'worst'].map((k) => h('td', { className: 'px-1' }, money(signed(s[k]), 'font-bold ' + tone(s[k])))))))));
}

// Running total night by night, as a line over a dashed zero baseline.
function chart(el, values) {
  let sum = 0;
  const pts = [0, ...values.map((v) => (sum += v))], hi = Math.max(...pts), span = hi - Math.min(...pts) || 1;
  const x = (i) => (300 * i) / (pts.length - 1), y = (v) => 4 + (72 * (hi - v)) / span;
  el.innerHTML = `<svg viewBox="0 0 300 80" class="w-full h-24" preserveAspectRatio="none" role="img" aria-label="רווח מצטבר">
    <line x1="0" x2="300" y1="${y(0)}" y2="${y(0)}" stroke="currentColor" stroke-opacity=".3" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>
    <polyline fill="none" stroke="oklch(var(--a))" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"
      points="${pts.map((v, i) => `${x(i)},${y(v)}`).join(' ')}"/></svg>`;
}

async function openHome() {
  $('meCard').append(face(profile.avatar, 'w-14'), h('b', { dir: 'auto', className: 'truncate text-2xl font-black text-neutral' }, profile.name));
  $('inviteBtn').hidden = false;
  $('inviteBtn').onclick = () => $('navInvite').click();
  const forms = [$('joinGroup'), $('newGroup')];
  $('addGroup').onclick = () => { $('groupChoice').hidden = false; for (const f of forms) f.hidden = true; $('groupDlg').showModal(); };
  const choose = (form) => () => { $('groupChoice').hidden = true; form.hidden = false; form.elements[0].focus(); };
  $('joinExisting').onclick = choose(forms[0]);
  $('createNew').onclick = choose(forms[1]);
  // A pasted invite link works as well as the bare code.
  forms[0].onsubmit = (e) => { e.preventDefault(); location.href = '?join=' + encodeURIComponent(e.target.code.value.split('join=').pop().trim()); };
  $('addGroup').classList.toggle('btn-accent', !groups.length);
  $('newGroup').onsubmit = async (e) => {
    e.preventDefault();
    const { data, error } = await db.rpc('create_group', { p_name: e.target.name.value.trim() });
    if (!fail(error)) return;
    forget();
    location.href = '?g=' + data;
  };
  const seats = (await closedSeats((q) => q.eq('user_id', user.id))).sort((a, b) => a.nights.created_at.localeCompare(b.nights.created_at));
  // Each group is its own card with an arrow, so it reads as the next thing to tap.
  $('groups').replaceChildren(...(groups.length
    ? groups.map((g) => {
        const total = stats(seats.filter((r) => r.nights.group_id === g.id))[0]?.total ?? 0;
        return h('li', {}, h('a', { className: 'flex items-center gap-3 p-4 bg-base-100 rounded-box shadow-xl', href: '?g=' + g.id },
          h('span', { className: 'text-2xl leading-none opacity-50', ariaHidden: 'true' }, '›'),
          h('b', { dir: 'auto', className: 'flex-1 min-w-0 truncate text-lg' }, g.name), money(signed(total), 'font-bold ' + tone(total))));
      })
    : [h('li', { className: 'text-center text-neutral/70 py-3' }, 'עוד אין קבוצות.')]));
  tabs($('me'));
  $('me').hidden = false;
  const [s] = stats(seats);
  if (!s) return $('myChart').replaceChildren(h('p', { className: 'opacity-70' }, 'אין נתונים.'));
  $('myTotal').textContent = signed(s.total);
  $('myTotal').className = tone(s.total);
  chart($('myChart'), seats.map((r) => net(r, r.nights.hand_value)));
  $('myTiles').replaceChildren(...[['ערבים', s.nights], ['שיא', signed(s.best)], ['שפל', signed(s.worst)]].map(([label, v]) =>
    h('div', { className: 'bg-base-200 rounded-box py-2' }, money(v, 'block text-lg font-black'), h('span', { className: 'text-xs opacity-70' }, label))));
}

function openSettings() {
  page('הגדרות');
  $('settings').hidden = false;
  $('myFace').append(face(profile.avatar, 'w-24'));
  $('myName').textContent = profile.name;
  $('editProfile').onclick = () => askSheep({ title: 'פרופיל', go: 'שמירה', name: profile.name, keep: profile.avatar,
    onSubmit: async (name, avatar) => {
      if (!fail((await db.from('profiles').update({ name, avatar }).eq('id', user.id)).error)) return false;
      forget();
      location.reload();
    } });
}

async function openGroup() {
  const [group, members, nights, seats] = await Promise.all([
    db.from('groups').select().eq('id', groupId).maybeSingle(),
    db.from('group_members').select('user_id, is_admin, profiles(name, avatar)').eq('group_id', groupId),
    db.from('nights').select('id, name, closed_at, created_at').eq('group_id', groupId).order('created_at', { ascending: false }),
    closedSeats((q) => q.eq('nights.group_id', groupId)),
  ]);
  if (!group.data) return missing();
  const g = group.data, admin = members.data.some((m) => m.user_id === user.id && m.is_admin);
  $('group').hidden = $('inviteBtn').hidden = false;
  page(g.name);

  $('settingsTab').hidden = !admin;
  tabs($('group'));

  const invite = () => shareLink('הזמנה לקבוצה', `${location.origin}${location.pathname}?join=${g.invite_code}`, g.invite_code);
  $('groupCode').replaceChildren(codeBox(g.invite_code));
  $('inviteBtn').onclick = $('addMember').onclick = invite;
  $('resetInvite').onclick = async () => {
    if (!confirm('הקישור הישן יפסיק לעבוד. להחליף?')) return;
    if (fail((await db.from('groups').update({ invite_code: crypto.randomUUID() }).eq('id', groupId)).error)) location.reload();
  };
  const edit = $('groupForm');
  edit.name.value = g.name;
  edit.hand.value = g.hand_value;
  edit.onsubmit = async (e) => {
    e.preventDefault();
    if (!fail((await db.from('groups').update({ name: edit.name.value.trim(), hand_value: Number(edit.hand.value) }).eq('id', groupId)).error)) return;
    forget();
    location.reload();
  };

  const form = $('create');
  form.name.value = 'פוקר ' + new Date().toLocaleDateString('he-IL');
  form.hand.value = g.hand_value;
  $('addNight').onclick = () => $('nightDlg').showModal();
  form.onsubmit = async (e) => {
    e.preventDefault();
    const { data, error } = await db.rpc('create_night', { p_group: groupId, p_name: form.name.value.trim(), p_hand_value: Number(form.hand.value) });
    if (fail(error)) location.href = '?n=' + data;
  };

  // Deleting is for group admins: they slide the row left and confirm.
  const gone = async (query) => { if (fail((await query).error)) location.reload(); };
  $('nights').replaceChildren(...(nights.data.length
    ? nights.data.map((n) => {
        const row = h('a', { className: 'flex items-center gap-2 py-3 bg-base-100', href: '?n=' + n.id },
          h('b', { dir: 'auto', className: 'flex-1 min-w-0 truncate' }, n.name),
          ...(n.closed_at ? [] : [h('span', { className: 'badge badge-accent' }, 'פתוח')]),
          h('span', { className: 'text-sm opacity-70' }, new Date(n.created_at).toLocaleDateString('he-IL')));
        return admin ? swipeRow(row, `למחוק את ${n.name}?`, () => gone(db.from('nights').delete().eq('id', n.id))) : h('li', {}, row);
      })
    : [h('li', { className: 'py-3 opacity-70' }, 'עוד אין ערבים.')]));

  $('members').replaceChildren(...members.data.map((m) => {
    const promote = h('button', { type: 'button', className: 'btn btn-sm', textContent: 'מינוי למנהל' });
    promote.onclick = async () => {
      if (!confirm(`למנות את ${m.profiles.name} למנהל?`)) return;
      if (fail((await db.from('group_members').update({ is_admin: true }).eq('group_id', groupId).eq('user_id', m.user_id)).error)) location.reload();
    };
    const row = h('div', { className: 'flex items-center gap-2 py-2 bg-base-100' }, face(m.profiles.avatar, 'w-9'),
      h('b', { dir: 'auto', className: 'flex-1 min-w-0 truncate' }, m.profiles.name),
      ...(m.is_admin ? [h('span', { className: 'badge' }, 'מנהל 👑')] : admin ? [promote] : []));
    return admin && !m.is_admin
      ? swipeRow(row, `להסיר את ${m.profiles.name} מהקבוצה?`, () => gone(db.from('group_members').delete().eq('group_id', groupId).eq('user_id', m.user_id)))
      : h('li', {}, row);
  }));

  // Nights are dated by when they started, in local time, so reopening one never moves it between ranges.
  const day = (r) => new Date(r.nights.created_at).toLocaleDateString('sv');
  const show = () => statsTable($('groupStats'), seats.filter((r) =>
    (!$('from').value || day(r) >= $('from').value) && (!$('to').value || day(r) <= $('to').value)));
  $('from').onchange = $('to').onchange = show;
  show();
}
