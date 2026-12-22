// What every screen shares: the database client, who is signed in, the page chrome and the two dialogs.
import './vendor/supabase.js';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { avatar, randomCode } from './avatars.js';
import { PEEKERS } from './peekers.js';

export const $ = (id) => document.getElementById(id);
export const h = (tag, props, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
export const fail = (error) => { if (error) alert(error.message); return !error; };
// Amounts are always laid out left-to-right so the sign and ₪ stay put inside Hebrew text.
export const money = (text, className = '') => h('span', { dir: 'ltr', className }, text);
export const signed = (v) => (v > 0 ? '+' : '') + v + '₪';
export const tone = (v) => (v > 0 ? 'pos' : v < 0 ? 'neg' : '');
export const face = (code, ...classes) => { const a = avatar(code); a.classList.add('rounded-full', ...classes); return a; };
export const missing = () => { $('missing').hidden = false; };

export const params = new URLSearchParams(location.search);
export const nightId = params.get('n');
// Row-level security shows a night to anyone whose request names it in this header, so the night link is a read-only pass.
// Only the data API gets it: the auth server's CORS rules reject headers it doesn't know.
const withNight = (url, init = {}) => {
  if (!nightId || !String(url).includes('/rest/v1/')) return fetch(url, init);
  const headers = new Headers(init.headers);
  headers.set('x-night', nightId);
  // keepalive lets a save that goes out as the page closes still arrive.
  return fetch(url, { ...init, headers, keepalive: true });
};
export const db = self.supabase.createClient(SUPABASE_URL, SUPABASE_KEY,
  // No cross-tab lock: a frozen background tab can hold it forever, leaving every new page stuck on the loader.
  { global: { fetch: withNight }, auth: { lock: (name, timeout, fn) => fn() } });

export const user = (await db.auth.getSession()).data.session?.user ?? null;
// Coming back to the same address is what carries an invite or a night link through the Google round trip.
export const signIn = () => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.href.split('#')[0] } });
export const signOut = async () => { await db.auth.signOut(); forget(); location.href = './'; };

// Shown at once from this browser's last page, and refreshed in the background for the next one.
const remembered = (key, load) => {
  const fresh = load().then((v) => { if (v) localStorage[key] = JSON.stringify([user.id, v]); return v; });
  const [uid, v] = JSON.parse(localStorage[key] ?? '[]');
  return uid === user.id ? v : fresh;
};
// Call after changing the profile or the group list, so the next page doesn't show the old one.
export const forget = () => {
  sessionStorage.clear();
  for (const k of Object.keys(localStorage)) if (k === 'profile' || k === 'groups' || k.startsWith('group:')) localStorage.removeItem(k);
};

// profile: everyone signed in has one from their first visit, so member lists and stats never meet a nameless user.
// groups: the signed-in user's groups, for the side panel and the home list.
export let profile = null, groups = [];
if (user) {
  [profile, groups] = await Promise.all([
    remembered('profile', async () => (await db.from('profiles').select().eq('id', user.id).maybeSingle()).data),
    remembered('groups', async () => (await db.from('groups').select('id, name').order('name')).data),
  ]);
  groups ??= [];
  if (!profile) {
    const m = user.user_metadata ?? {};
    const { data, error } = await db.from('profiles')
      .insert({ id: user.id, name: (m.full_name || m.name || 'כבש').trim().slice(0, 30), avatar: randomCode() }).select().single();
    fail(error);
    profile = data;
  }
}

export const page = (title) => {
  $('title').textContent = title;
  document.title = `${title} · כבש והשכונה`;
};
$('logo').append(avatar('000000'));
$('menuBtn').hidden = !user;
$('account').hidden = !!user;
$('account').onclick = signIn;
$('menuBtn').onclick = () => { $('nav').checked = true; };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('nav').checked = false; });
for (const b of document.querySelectorAll('.signOut')) b.onclick = signOut;
if (profile) {
  $('navMe').append(face(profile.avatar, 'w-12'), h('b', { dir: 'auto', className: 'truncate' }, profile.name));
  $('navGroups').append(...groups.map((g) => h('li', {}, h('a', { href: '?g=' + g.id, dir: 'auto' }, g.name))));
}

// A list row that slides left to uncover a delete button; `remove` runs once the user confirms.
export function swipeRow(content, ask, remove) {
  const bin = h('button', { type: 'button', className: 'trash btn btn-error', ariaLabel: 'מחיקה' }, '🗑');
  bin.onclick = () => confirm(ask) && remove();
  return h('li', { className: 'swipe' }, content, bin);
}

// Buttons [data-tab] in root's tablist show the matching [data-panel]; the choice lives in the URL hash.
export function tabs(root) {
  const all = [...root.querySelectorAll('[data-tab]')].filter((t) => !t.hidden);
  const show = (name) => {
    for (const t of all) { const on = t.dataset.tab === name; t.classList.toggle('tab-active', on); t.ariaSelected = on; }
    for (const p of root.querySelectorAll('[data-panel]')) p.hidden = p.dataset.panel !== name;
    history.replaceState(null, '', '#' + name);
  };
  root.querySelector('[role=tablist]').onclick = (e) => e.target.dataset.tab && show(e.target.dataset.tab);
  const asked = location.hash.slice(1);
  show(all.some((t) => t.dataset.tab === asked) ? asked : all[0].dataset.tab);
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const who = pick(PEEKERS), peeker = $('peeker');
peeker.ariaLabel = who.name;
peeker.querySelector('.peek-art').innerHTML = who.img ? `<img src="${who.img}" alt="">` : who.svg;
peeker.hidden = false;
peeker.onclick = () => {
  peeker.querySelector('.peek-say').textContent = pick(who.say);
  peeker.classList.add('out');
  clearTimeout(peeker.t);
  peeker.t = setTimeout(() => peeker.classList.remove('out'), 3200);
};

const copies = (btn, text, label) => {
  btn.textContent = label;
  btn.onclick = async () => { await navigator.clipboard.writeText(text); btn.textContent = 'הועתק ✓'; };
};
// A group's invite code, for typing into "join an existing group" instead of following the link.
export function codeBox(code) {
  const btn = h('button', { type: 'button', className: 'btn btn-sm btn-outline' });
  copies(btn, code, 'העתקת קוד');
  return h('div', { className: 'flex flex-col items-center gap-2 text-center' }, h('b', {}, 'קוד קבוצה'),
    h('code', { dir: 'ltr', className: 'text-2xl font-black tracking-widest break-all select-all' }, code), btn);
}

export function shareLink(title, url, code) {
  $('inviteTitle').textContent = title;
  // Only sharing needs the QR library, so it stays off every other page load.
  import('https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm').then((qr) => qr.default.toCanvas($('qr'), url, { width: 260, margin: 1 }));
  copies($('copy'), url, 'העתקת קישור');
  $('inviteCode').replaceChildren(...(code ? [codeBox(code)] : []));
  $('inviteDlg').showModal();
}
$('navInvite').onclick = () => { $('nav').checked = false; shareLink('הזמנה לכבש והשכונה', location.origin + location.pathname); };

// The name + sheep dialog. `keep` puts a current sheep first in the picker; onSubmit returning false keeps it open.
export function askSheep({ title, go, name = '', keep, onSubmit }) {
  const form = $('add');
  const fill = () => $('picker').replaceChildren(...[keep ?? randomCode(), ...Array.from({ length: 11 }, randomCode)].map((code, i) =>
    h('label', { className: 'relative cursor-pointer' },
      h('input', { type: 'radio', name: 'avatar', value: code, checked: !i, className: 'sr-only', ariaLabel: 'כבש ' + (i + 1) }), avatar(code))));
  $('sitTitle').textContent = title;
  $('sitGo').textContent = go;
  form.name.value = name;
  fill();
  $('shuffle').onclick = fill;
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (await onSubmit(form.name.value.trim(), form.avatar.value) !== false) $('sitDlg').close();
  };
  $('sitDlg').showModal();
}
