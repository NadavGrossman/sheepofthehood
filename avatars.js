// Generated streetwear sheep. Avatar code = six trait digits: background, wool, jacket, hoodie, headwear, extra.
// Every digit is valid for every trait (index wraps), so any 6-digit code draws a sheep.
// The painted look comes from the #sheepPaint / #sheepGrain / #sheepGlow defs in index.html.
const BG = ['#7d9ea6', '#a3b59b', '#d6a94a', '#c9918f', '#8088a8', '#c77b54', '#b9aa90'];
const WOOL = [
  { w: '#e2cd9c', s: '#c0a56c', f: '#f4efe8', fs: '#d6ccc0', line: '#8a6f6a' },
  { w: '#f3efe6', s: '#cbc3b3', f: '#f6f2ec', fs: '#d9d1c6', line: '#8a6f6a' },
  { w: '#8b6b4b', s: '#674c33', f: '#ecdcc6', fs: '#cdb99f', line: '#7a5f52' },
  { w: '#4d4a55', s: '#33313a', f: '#4a4651', fs: '#34313b', line: '#1b191f' },
];
const JACKET = ['#c8672b', '#6f7a3f', '#2f3e5c', '#7c2f3a', '#c99a2e', '#5a7fa3', '#2e2d33'];
const INNER = [
  { h: '#efe6d3', shirt: '#f1ece2', stripes: ['#b94f48', '#3d5a80'] },
  { h: '#9aa0a6', shirt: '#f4f4f0', stripes: [] },
  { h: '#2b2b30', shirt: '#e8e2d4', stripes: ['#2b2b30'] },
  { h: '#b5463c', shirt: '#2b2b30', stripes: [] },
  { h: '#8fae9a', shirt: '#f1ece2', stripes: ['#d6a94a'] },
];

const beanie = (a, b) => `<path d="M34.5,33C34,15 66,15 65.5,33Z" fill="${a}"/><rect x="33" y="28.5" width="34" height="7" rx="3.2" fill="${b}"/><path d="M39,29.5v5M44.5,29.5v5M50,29.5v5M55.5,29.5v5M61,29.5v5" stroke="#000" stroke-opacity=".18" stroke-width=".9"/>`;
const HEAD = [
  '',
  beanie('#b5463c', '#8f342c'),
  beanie('#d6a94a', '#ad842c'),
  `<path d="M35,33C34,17 66,17 65,33Z" fill="#2f3e5c"/><path d="M33,33C38,29.5 62,29.5 67,33C62,37.5 38,37.5 33,33Z" fill="#223049"/><circle cx="50" cy="18.6" r="1.4" fill="#223049"/>`,
  `<path d="M38,31C37,18 63,18 62,31Z" fill="#6f7a3f"/><path d="M28,35C34,27.5 66,27.5 72,35C63,38.5 37,38.5 28,35Z" fill="#59632f"/>`,
  `<path d="M33.5,43C30,12 70,12 66.500,43" fill="none" stroke="#2d2c31" stroke-width="3.2" stroke-linecap="round"/><g fill="#2d2c31"><rect x="29.5" y="37" width="7" height="12" rx="3"/><rect x="63.5" y="37" width="7" height="12" rx="3"/></g><g fill="#c8672b"><rect x="29.5" y="40" width="2.2" height="6" rx="1"/><rect x="68.3" y="40" width="2.2" height="6" rx="1"/></g>`,
];

const SHADES = `<g fill="#1f1d22"><rect x="35.2" y="40.6" width="12.6" height="8" rx="3.4"/><rect x="52.2" y="40.6" width="12.6" height="8" rx="3.4"/><rect x="47" y="42.4" width="6" height="1.6"/></g><path d="M37.5,43h4M54.5,43h4" stroke="#fff" stroke-opacity=".35" stroke-width="1.1" stroke-linecap="round"/>`;
const CHAIN = `<path d="M38,77Q50,93 62,77" fill="none" stroke="#d9a520" stroke-width="2.2" stroke-dasharray="2.6 1.4" stroke-linecap="round"/><circle cx="50" cy="87.5" r="4.2" fill="#e3b53a"/><circle cx="50" cy="87.5" r="2.2" fill="#b98a1c"/>`;
const EXTRA = [
  '',
  SHADES,
  `<g fill="#fff" fill-opacity=".14" stroke="#d9a520" stroke-width="1.2"><circle cx="41.5" cy="44.5" r="5.3"/><circle cx="58.5" cy="44.5" r="5.3"/></g><path d="M46.8,44.2q3.2-1.6 6.4,0" fill="none" stroke="#d9a520" stroke-width="1.2"/>`,
  CHAIN,
  SHADES + CHAIN,
  `<circle cx="13" cy="48.5" r="2.4" fill="none" stroke="#e3b53a" stroke-width="1.3"/>`,
];

const TRAITS = [BG, WOOL, JACKET, INNER, HEAD, EXTRA];
const pick = (list, digit) => list[digit % list.length];
const blob = (pts, fill, dx = 0, dy = 0) => pts.map(([x, y, r]) => `<circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="${fill}"/>`).join('');

function svg(code) {
  const d = [...(/^\d{6}$/.test(code) ? code : '000000')].map(Number);
  const c = pick(WOOL, d[1]), j = pick(JACKET, d[2]), inn = pick(INNER, d[3]);
  const wool = (pts) => blob(pts, c.s, 0.9, 1.3) + blob(pts, c.w);
  const ear = `<path d="M36,42C27,36 14,38 7,46C15,51 28,50 37,46Z" fill="${c.f}"/><path d="M33,42.5C26,39.5 17,41 11.5,45.5C18,48 26,47.5 34,45Z" fill="#d79c9c"/>`;
  const eye = (x) => `<g transform="translate(${x} 44.5)"><path d="M-4,0Q0,-3.4 4,0Q0,2.8 -4,0Z" fill="#c8892c"/><rect x="-2.2" y="-.9" width="4.4" height="1.8" rx=".9" fill="#1d1a1a"/><path d="M-4.6,-.2Q0,-4.8 4.6,-.2Q0,-1.5 -4.6,-.2Z" fill="${c.fs}"/><path d="M-4.6,-.2Q0,-1.500 4.6,-.2" stroke="${c.line}" stroke-width=".7" fill="none"/></g>`;
  const stripes = [76, 81, 86, 91, 96].map((y, i) => inn.stripes.length
    ? `<path d="M40,${y}H60" stroke="${inn.stripes[i % inn.stripes.length]}" stroke-width="1.7"/>` : '').join('');
  const panelR = 'M97,100C95,83 85,75 71,72L57,71L54.5,100Z';
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
<rect width="100" height="100" fill="${pick(BG, d[0])}"/><rect width="100" height="100" fill="url(#sheepGlow)"/>
<g filter="url(#sheepPaint)" transform="translate(50 47) scale(1.14) translate(-50 -50)">
<path d="M40,70H60V100H40Z" fill="${inn.shirt}"/>${stripes}
<path d="M3,100C5,83 15,75 29,72L43,71L45.5,100Z" fill="${j}"/><path d="${panelR}" fill="${j}"/><path d="${panelR}" fill="#000" opacity=".14"/>
<path d="M43,71L45.5,100M57,71L54.5,100" stroke="#000" stroke-opacity=".28" stroke-width="1"/>
<path d="M26,73L33,71.5L36,100H28Z" fill="#2d2c31"/><path d="M74,73L67,71.5L64,100H72Z" fill="#2d2c31"/>
<path d="M23,75C20,58 35,49 50,49C65,49 80,58 77,75C69,82 60,79 50,86C40,79 31,82 23,75Z" fill="${inn.h}"/>
<path d="M32,72C32,62 40,56 50,56C60,56 68,62 68,72C62,76 56,76 50,81C44,76 38,76 32,72Z" fill="#000" opacity=".16"/>
<path d="M45,81V93M55,81V93" stroke="${inn.h}" stroke-width="1.4" stroke-linecap="round"/><circle cx="45" cy="93.6" r="1.1" fill="#2d2c31"/><circle cx="55" cy="93.6" r="1.1" fill="#2d2c31"/>
${wool([[35, 65, 6], [41, 69.5, 6], [50, 71.5, 6.5], [59, 69.5, 6], [65, 65, 6]])}
${ear}<g transform="translate(100 0) scale(-1 1)">${ear}</g>
<path d="M36,36C36,25 64,25 64,36C65,48 61,60 58,66C56,71 44,71 42,66C39,60 35,48 36,36Z" fill="${c.f}"/>
<path d="M50,27C60,27 64,31 64,36C65,48 61,60 58,66C56.5,69.5 53,70.5 50,70.5Z" fill="${c.fs}" opacity=".55"/>
<path d="M46.5,60Q50,58.5 53.5,60Q52,63.5 50,63.5Q48,63.5 46.5,60Z" fill="#d48a8a"/>
<path d="M50,63.5V66M45,66.5Q50,69 55,66.2" stroke="${c.line}" stroke-width=".9" fill="none" stroke-linecap="round"/>
${eye(41.5)}${eye(58.5)}
${wool([[37, 33, 4.2], [63, 33, 4.2], [40, 29, 5.5], [60, 29, 5.5], [45.5, 26, 6], [54.5, 26, 6], [50, 24, 6.5], [44, 31, 4.5], [56, 31, 4.5], [50, 30.5, 5]])}
${pick(HEAD, d[4])}${pick(EXTRA, d[5])}
</g>
<rect width="100" height="100" filter="url(#sheepGrain)" opacity=".4"/>
</svg>`;
}

export function avatar(code) {
  const el = document.createElement('span');
  el.className = 'sheep';
  el.innerHTML = svg(code);
  return el;
}

export const randomCode = () => TRAITS.map((t) => Math.floor(Math.random() * t.length)).join('');
