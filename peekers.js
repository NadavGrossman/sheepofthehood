// Characters that peek in from the screen edge. One is picked at random per page load; each tap shows one of its lines.
// To add one: append { name, say: [lines], svg } with art drawn in a 0 0 100 100 box, or { name, say, img: 'file.png' } for a square image.
// Keep every head about 85 units tall and centred in the box so they all peek at the same size.
const art = (inner) => `<svg viewBox="0 0 100 100" aria-hidden="true">${inner}</svg>`;

export const PEEKERS = [
  {
    name: 'דוב',
    say: ['באת לפה לצוד בכלל?'],
    svg: art(`<g filter="url(#sheepPaint)" transform="translate(50 50) scale(1.12) translate(-50 -51)">
        <circle cx="24" cy="26" r="13" fill="#6b4a2f"/><circle cx="76" cy="26" r="13" fill="#6b4a2f"/>
        <circle cx="24" cy="26" r="6.5" fill="#c9a27c"/><circle cx="76" cy="26" r="6.5" fill="#c9a27c"/>
        <ellipse cx="50" cy="55" rx="37" ry="34" fill="#7d5736"/>
        <path d="M50,21C70,21 87,36 87,55C87,74 70,89 50,89Z" fill="#000" opacity=".1"/>
        <ellipse cx="50" cy="68" rx="17" ry="13.500" fill="#d8b892"/>
        <path d="M43,60Q50,56 57,60Q55,66.500 50,66.500Q45,66.500 43,60Z" fill="#2a1d16"/>
        <path d="M50,66.500V71M43.500,72.500Q50,77 56.500,72.500" fill="none" stroke="#2a1d16" stroke-width="1.6" stroke-linecap="round"/>
        <circle cx="36" cy="48" r="3.6" fill="#2a1d16"/><circle cx="64" cy="48" r="3.6" fill="#2a1d16"/>
        <circle cx="37.200" cy="46.800" r="1.100" fill="#fff"/><circle cx="65.200" cy="46.800" r="1.100" fill="#fff"/>
        <path d="M29.500,41Q36,37.500 42,41M58,41Q64,37.500 70.500,41" fill="none" stroke="#4a3220" stroke-width="2" stroke-linecap="round"/>
      </g>`),
  },
  {
    name: 'הג׳ינג׳י',
    say: ['אני משחק רק עם אסים'],
    svg: art(`<g filter="url(#sheepPaint)" transform="translate(50 52) scale(1.32) translate(-50 -45)">
      <circle cx="29" cy="48" r="4.5" fill="#eebf9f"/><circle cx="71" cy="48" r="4.5" fill="#eebf9f"/>
      <ellipse cx="50" cy="46" rx="21" ry="25" fill="#f2c7a8"/>
      <path d="M29,45C29,66 38,74 50,74C62,74 71,66 71,45C68,54 61,56 50,56C39,56 32,54 29,45Z" fill="#c46d31"/>
      <path d="M41,60Q50,69 59,60Q50,63 41,60Z" fill="#fff"/>
      <path d="M41,60Q50,69 59,60" fill="none" stroke="#7d3f1c" stroke-width="1.2" stroke-linecap="round"/>
      <g fill="#a34f1c"><circle cx="31" cy="31" r="8"/><circle cx="39" cy="23" r="9"/><circle cx="50" cy="19" r="10"/><circle cx="61" cy="23" r="9"/><circle cx="69" cy="31" r="8"/><circle cx="36" cy="33" r="6"/><circle cx="64" cy="33" r="6"/><circle cx="50" cy="28" r="9"/><circle cx="43" cy="30" r="6"/><circle cx="57" cy="30" r="6"/></g>
      <circle cx="41" cy="45" r="2.5" fill="#2a1d16"/><circle cx="59" cy="45" r="2.5" fill="#2a1d16"/>
      <path d="M36,40Q41,37 46,40M54,40Q59,37 64,40" fill="none" stroke="#8a4318" stroke-width="2" stroke-linecap="round"/>
      <path d="M50,46Q47,53 50,54" fill="none" stroke="#c98f6c" stroke-width="1.5" stroke-linecap="round"/>
    </g>`),
  },
  {
    name: 'נירו',
    say: ['שים לי גחלים על האש'],
    svg: art(`<g filter="url(#sheepPaint)" transform="translate(50 52) scale(1.32) translate(-50 -45)">
      <circle cx="29" cy="50" r="4.5" fill="#8f5f3f"/><circle cx="71" cy="50" r="4.5" fill="#8f5f3f"/>
      <ellipse cx="50" cy="48" rx="21" ry="25" fill="#a06d48"/>
      <circle cx="65" cy="61" r="7.5" fill="#a97550"/>
      <path d="M28,36C28,18 39,12 50,12C61,12 72,18 72,36Z" fill="#1c1c1f"/>
      <path d="M26,36Q50,28 74,36Q76,41 72,41Q50,35 28,41Q24,41 26,36Z" fill="#0e0e10"/>
      <rect x="43" y="19" width="14" height="6" rx="2" fill="#fff"/><circle cx="57" cy="22" r="3" fill="#d42a2a"/>
      <circle cx="41" cy="48" r="2.5" fill="#1d1410"/><circle cx="59" cy="48" r="2.5" fill="#1d1410"/>
      <path d="M36,44Q41,42 46,44M54,44Q59,42 64,44" fill="none" stroke="#2a1d16" stroke-width="2" stroke-linecap="round"/>
      <path d="M50,49Q47,56 50,57" fill="none" stroke="#7a4e30" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M42,64Q50,62 58,64" fill="none" stroke="#4a2c1c" stroke-width="1.8" stroke-linecap="round"/>
      <g fill="#4f9a3a" stroke="#2f6b22" stroke-width=".6">
        <path d="M56,64Q66,58 72,62Q66,68 56,64Z"/><path d="M55,65Q64,70 67,77Q58,75 55,65Z"/><path d="M54,64Q60,55 68,54Q64,62 54,64Z"/>
      </g>
    </g>`),
  },
  {
    name: 'חנן',
    say: ['אני צריך נס'],
    svg: art(`<g filter="url(#sheepPaint)" transform="translate(50 52) scale(1.32) translate(-50 -45)">
      <circle cx="29" cy="48" r="4.5" fill="#cf9a72"/><circle cx="71" cy="48" r="4.5" fill="#cf9a72"/>
      <circle cx="72" cy="53" r="1.3" fill="#e6c34a"/>
      <ellipse cx="50" cy="46" rx="21" ry="25" fill="#dba77f"/>
      <path d="M29,44C29,66 38,74 50,74C62,74 71,66 71,44C68,53 62,55 50,55C38,55 32,53 29,44Z" fill="#2b1e17"/>
      <path d="M40,58Q50,56 60,58Q58,70 50,70Q42,70 40,58Z" fill="#7a2f2a"/>
      <path d="M41,58.500Q50,57 59,58.500L58.500,62Q50,60.500 41.500,62Z" fill="#fff"/>
      <g fill="#2b1e17"><circle cx="33" cy="30" r="6"/><circle cx="39" cy="23" r="8"/><circle cx="50" cy="19" r="9"/><circle cx="61" cy="23" r="8"/><circle cx="67" cy="30" r="6"/><circle cx="45" cy="27" r="7"/><circle cx="56" cy="27" r="7"/></g>
      <circle cx="41" cy="45" r="2.6" fill="#3a2418"/><circle cx="59" cy="45" r="2.6" fill="#3a2418"/>
      <circle cx="41.800" cy="44.200" r=".8" fill="#fff"/><circle cx="59.800" cy="44.200" r=".8" fill="#fff"/>
      <path d="M35,40Q41,36 47,40M53,40Q59,36 65,40" fill="none" stroke="#2b1e17" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M50,46Q47,52 50,53" fill="none" stroke="#b47f5b" stroke-width="1.5" stroke-linecap="round"/>
    </g>`),
  },
  {
    name: 'אלעד',
    say: ['אני מתלבט אם לשלם, זה תלוי מה יש לו'],
    svg: art(`<g filter="url(#sheepPaint)" transform="translate(50 52) scale(1.32) translate(-50 -45)">
      <ellipse cx="27.500" cy="47" rx="4" ry="5.500" fill="#8a5836"/><ellipse cx="72.500" cy="47" rx="4" ry="5.500" fill="#8a5836"/>
      <path d="M28,40C28,25 38,19 50,19C62,19 72,25 72,40L72,53C72,67 62,76 50,76C38,76 28,67 28,53Z" fill="#9a6540"/>
      <path d="M28,44C27,34 29,28 33,25L34,36Q30,39 28,44ZM72,44C73,34 71,28 67,25L66,36Q70,39 72,44Z" fill="#3a2c25" opacity=".75"/>
      <path d="M32,35C29,22 36,15 44,14C47,9 58,9 64,13C70,15 72,25 68,35C66,28 60,26 52,27C44,25 36,28 32,35Z" fill="#1b1512"/>
      <path d="M33.500,41.500L46.500,40.500M53.500,40.500L66.500,41.500" fill="none" stroke="#1b1512" stroke-width="3.2" stroke-linecap="round"/>
      <ellipse cx="40.500" cy="47" rx="3" ry="2.200" fill="#2a1d16"/><ellipse cx="59.500" cy="47" rx="3" ry="2.200" fill="#2a1d16"/>
      <path d="M36,45.500Q40.500,43.500 45,45.500M55,45.500Q59.500,43.500 64,45.500" fill="none" stroke="#6d4428" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M48,47Q45.500,55.500 47,57Q50,59 53,57Q54,56 53,54" fill="none" stroke="#744a2c" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M41,63Q50,61 59,63Q57,71 50,71Q43,71 41,63Z" fill="#5a1f1f"/>
      <path d="M42.500,63.300Q50,62 57.500,63.300L57,66.500Q50,65.500 43,66.500Z" fill="#fff"/>
      <path d="M48.800,66L50.600,63.200L52.600,66.100Z" fill="#5a1f1f"/>
      <g transform="rotate(18 57 67)"><rect x="55" y="65.600" width="5" height="2.800" fill="#d9944a"/><rect x="60" y="65.600" width="12" height="2.800" fill="#fff"/><rect x="72" y="65.600" width="2" height="2.800" fill="#e2522a"/></g>
      <path d="M74,69Q71,64 75,60Q78,56 75,52" fill="none" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".75"/>
    </g>`),
  },
  {
    name: 'בן',
    say: ['סעמק... תביא לי שמונה ידיים'],
    svg: art(`<g filter="url(#sheepPaint)" transform="translate(50 52) scale(1.32) translate(-50 -45)">
      <path d="M32,52L25,39Q30,40 33,44ZM68,52L75,39Q70,40 67,44Z" fill="#cf9a78"/>
      <path d="M31,40C31,26 39,20 50,20C61,20 69,26 69,40L69,50C69,62 60,72 50,72C40,72 31,62 31,50Z" fill="#e3b391"/>
      <path d="M31,50C31,62 40,72.500 50,72.500C60,72.500 69,62 69,50C67,56 63,59 60,59L40,59C37,59 33,56 31,50Z" fill="#3a2a20"/>
      <path d="M40,60Q50,54 60,60L60,68Q56,75 50,75Q44,75 40,68Z" fill="#2e211a"/>
      <g fill="#3a2a20"><circle cx="33" cy="29" r="6"/><circle cx="38" cy="21" r="7"/><circle cx="46" cy="16" r="7"/><circle cx="55" cy="16" r="7"/><circle cx="62" cy="21" r="7"/><circle cx="67" cy="29" r="6"/><circle cx="50" cy="21" r="6"/><circle cx="42" cy="12" r="3"/><circle cx="58" cy="11" r="3"/></g>
      <path d="M35,40.500Q40,38 45.500,40M54.500,40Q60,38 65,40.500" fill="none" stroke="#2b1e17" stroke-width="2.300" stroke-linecap="round"/>
      <circle cx="41" cy="46.500" r="3.100" fill="#2a1d16"/><circle cx="59" cy="46.500" r="3.100" fill="#2a1d16"/>
      <circle cx="42" cy="45.500" r="1" fill="#fff"/><circle cx="60" cy="45.500" r="1" fill="#fff"/>
      <path d="M49,47Q47,52.500 48.500,53.500Q50,54.500 51.500,53.500" fill="none" stroke="#bd8a68" stroke-width="1.400" stroke-linecap="round"/>
      <path d="M44,63.500Q50,62 56,63.500Q53.500,67.500 50,67.500Q46.500,67.500 44,63.500Z" fill="#d18f88"/>
      <path d="M44,63.500Q50,64.800 56,63.500" fill="none" stroke="#7a3f3a" stroke-width="1.100" stroke-linecap="round"/>
    </g>`),
  },
  {
    name: 'פיני',
    say: ['קל פה כמו ללכת עם ילדה קטנה ליער'],
    svg: art(`<g filter="url(#sheepPaint)" transform="translate(50 52) scale(1.32) translate(-50 -45)">
      <ellipse cx="27" cy="48" rx="4" ry="6" fill="#cc9774"/><ellipse cx="73" cy="48" rx="4" ry="6" fill="#cc9774"/>
      <path d="M28,40C28,24 38,16 50,16C62,16 72,24 72,40L72,52C72,67 62,77 50,77C38,77 28,67 28,52Z" fill="#dcaa88"/>
      <path d="M28,52C28,67 38,77 50,77C62,77 72,67 72,52C70,62 62,60 50,60C38,60 30,62 28,52Z" fill="#5a4a40" opacity=".1"/>
      <path d="M28,44C25,30 30,19 39,15C45,11 56,11 62,15C70,19 75,30 72,44C71,36 68,31 63,29Q56,25 50,29Q44,25 37,29C32,31 29,36 28,44Z" fill="#2c2828"/>
      <path d="M28,44C26,36 27,29 30,24L33,31C30,34 29,38 28,44ZM72,44C74,36 73,29 70,24L67,31C70,34 71,38 72,44Z" fill="#9a9a9d"/>
      <path d="M35,22L37,27M40,17L41,23M46,14L46,21M52,14L53,20M58,16L57,23M63,20L62,26M43,22L44,26M55,21L55,26" fill="none" stroke="#a9a9ac" stroke-width="1.100" stroke-linecap="round"/>
      <path d="M33.500,41.500Q40,38.500 47,41.500M53,41.500Q60,38.500 66.500,41.500" fill="none" stroke="#231d1b" stroke-width="3" stroke-linecap="round"/>
      <ellipse cx="41" cy="47" rx="2.800" ry="1.900" fill="#2a1d16"/><ellipse cx="59" cy="47" rx="2.800" ry="1.900" fill="#2a1d16"/>
      <path d="M37,45.700Q41,44 45,45.700M55,45.700Q59,44 63,45.700" fill="none" stroke="#b5825f" stroke-width="1.400" stroke-linecap="round"/>
      <path d="M48.500,46Q44.500,55.500 46.500,57.500Q50,60 53.500,57.500Q55.500,55.500 53,52" fill="none" stroke="#b5825f" stroke-width="1.700" stroke-linecap="round"/>
      <path d="M42,63Q50,65.500 59,61.500Q57,68.500 50,68.500Q45,68.500 42,63Z" fill="#c9776f"/>
      <path d="M44,64Q50,65.800 57,63.200Q54,66.200 50,66.300Q46.500,66.200 44,64Z" fill="#fff"/>
      <path d="M41,62.500Q50,65.800 60,60.800" fill="none" stroke="#7a3f3a" stroke-width="1.100" stroke-linecap="round"/>
    </g>`),
  },
];
