/* 相片: the page takes its colour from the photo. */
{
const hues = img => {
  const c = document.createElement('canvas'), n = 28; c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data, bins = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
  let light = 0;
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  for (let i = 0; i < d.length; i += 4) {
    const r = lin(d[i]), gg = lin(d[i + 1]), b = lin(d[i + 2]);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * gg + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * gg + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * gg + .6299787005 * b);
    const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s, C = Math.hypot(A, B);
    light += L * 4 / d.length;
    if (L < .2 || L > .97) continue;
    const bin = bins[Math.floor((Math.atan2(B, A) / Math.PI + 1) * 11.999)], w = C;
    bin[0] += w; bin[1] += A * w; bin[2] += B * w; bin[3] += C * w;
  }
  const best = bins.sort((a, b) => b[0] - a[0])[0];
  if (!best[0]) return [250, 0, light];
  return [(Math.atan2(best[2], best[1]) * 180 / Math.PI + 360) % 360, Math.min(.115, best[3] / best[0] * 1.25), light];
};
// Three small prints: each shape is lit from above and pales into haze at its foot
const print = (id, sky, layers, extra = '') => {
  const ramp = (n, c) => `<linearGradient id="${id + n}" x1="0" y1="0" x2="0" y2="1">${c.map((x, i) => `<stop offset="${i / (c.length - 1)}" stop-color="${x}"/>`).join('')}</linearGradient>`;
  return `<defs>${ramp('s', sky)}${layers.map((l, i) => ramp(i, l[1])).join('')}</defs><rect width="240" height="300" fill="url(#${id}s)"/>${extra}${layers.map((l, i) => `<path fill="url(#${id + i})" d="${l[0]}"/>${l[2] || ''}`).join('')}`;
};
const PRINTS = [
  print('a', ['#6f94a0', '#b9cbbd', '#efe6c4'], [
    ['M0 142C18 134 30 120 48 118S78 132 92 128 122 98 142 100 176 128 192 126 226 112 240 114V230H0Z', ['#8ba9a0', '#cfd8bd']],
    ['M0 178C26 170 40 150 64 152S104 176 126 172 164 146 186 148 222 162 240 158V260H0Z', ['#5f8b80', '#a9c2a4']],
    ['M0 214C30 208 58 190 90 196S140 218 168 210 214 188 240 192V300H0Z', ['#3c6d62', '#7fa488']],
    ['M0 252C40 240 84 236 122 246S196 262 240 238V300H0Z', ['#234c45', '#47765f']]]),
  print('b', ['#182c44', '#2f5470', '#7d9aa3', '#d3cfb9'], [
    ['M0 178C22 172 40 158 64 160S108 178 130 174 172 154 196 158 228 168 240 166V204H0Z', ['#3c5f73', '#7f9aa2']],
    ['M0 202H240V300H0Z', ['#5f818d', '#1d3b50'], '<path fill="#f5ecd2" opacity=".75" d="M154 208h30v2.4h-30zM148 217h40v2.4h-40zM157 227h26v2.6h-26zM143 239h50v2.8h-50zM156 252h30v2.8h-30zM138 266h58v3h-58z"/>'],
    ['M0 246C26 240 52 246 74 258S104 284 112 300H0Z', ['#10263a', '#0c1c2c']]],
    '<circle cx="169" cy="78" r="30" fill="#f5ecd2" opacity=".13"/><circle cx="169" cy="78" r="15" fill="#f8f0da"/>'),
  print('c', ['#5f8fae', '#a9c3c6', '#f0dcb6', '#f3bd86'], [
    ['M0 170C14 166 24 152 40 150S62 160 76 154 104 118 124 120 150 146 164 146 190 132 206 134 230 146 240 144V210H0Z', ['#a88a94', '#eab894']],
    ['M0 188C24 184 44 170 70 172S116 186 142 180 190 164 212 168 234 174 240 172V212H0Z', ['#7c6a7e', '#d09a88']],
    ['M0 206H240V300H0Z', ['#f2c08e', '#7d8c9a'], '<path fill="#fff4d6" opacity=".9" d="M62 211h40v2.4H62zM54 220h56v2.6H54zM66 230h32v2.6H66zM48 242h68v2.8H48zM62 256h40v3H62zM50 271h62v3H50z"/>'],
    ['M240 232C216 230 200 240 182 246S148 258 134 272 116 292 112 300H240Z', ['#4b4457', '#2e2c3c'], '<path fill="#2e2c3c" d="M196 243c-5-12-4-26 0-40 5 13 6 28 3 41zM210 241c-4-9-4-21 0-32 4 11 5 22 2 32z"/>']],
    '<circle cx="82" cy="160" r="52" fill="#fff0cc" opacity=".28"/><circle cx="82" cy="160" r="24" fill="#fff6df"/>')
];
const globe = () => svg('<defs><radialGradient id="sea" cx=".36" cy=".28" r=".85"><stop offset="0" class="s1"/><stop offset=".62" class="s2"/><stop offset="1" class="s3"/></radialGradient><clipPath id="disc"><circle r="100"/></clipPath><radialGradient id="lit" cx=".33" cy=".22" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><circle r="100" fill="url(#sea)" stroke="none"/><g clip-path="url(#disc)"><path class="net"/><path class="ground" fill-rule="evenodd"/></g><circle r="100" fill="url(#lit)" stroke="none"/><circle r="99.5" class="rim"/><g class="pin"><circle r="26"/><circle r="13"/><circle r="6"/></g>', 'globe', '-100 -100 200 200');
const turn = (g, lat, lon) => { const p = Globe.paths(lat, lon, 100); g.querySelector('.ground').setAttribute('d', p.ground); g.querySelector('.net').setAttribute('d', p.lines); };
let air;

LOOKS.photo = {
  empty(choose, words) {
    return button('tray', '', choose, el('span', 'fan', PRINTS.map((p, i) => el('span', 'print p' + i, svg(p, '', '0 0 240 300')))), el('span', 'cta', words));
  },
  tint(item) {
    air ??= document.body.insertAdjacentElement('afterbegin', el('div', 'air'));
    air.hidden = false;
    const s = document.documentElement.style;
    if (!item || item.dead) { s.setProperty('--h', 243); s.setProperty('--c', .06); air.style.backgroundImage = ''; return; }
    if (!item.hue) {
      item.hue = hues(item.photo);
      const c = document.createElement('canvas'); c.width = 24; c.height = 32;
      c.getContext('2d').drawImage(item.photo, 0, 0, 24, 32); item.air = `url(${c.toDataURL()})`;
    }
    s.setProperty('--h', item.hue[0].toFixed(1)); s.setProperty('--c', item.hue[1].toFixed(4)); s.setProperty('--l', item.hue[2].toFixed(2)); air.style.backgroundImage = item.air;
  },
  view(q) {
    const cell = (k, cls = '') => el('div', 'cell ' + cls, el('dt', '', q.label(k)), el('dd', cls.includes('wide') ? 'long' : '', q.all[k]));
    const head = el('div', 'file', el('div', '', el('h2', '', q.name), el('p', '', q.line)), q.item.dead && q.remove());
    const side = el('div', 'side');
    if (q.state === 'ready') {
      if (q.at) side.append(el('div', 'place', el('div', '', el('p', 'city', q.city ? q.city + '附近' : '拍摄地点'), el('p', 'at', Globe.dms(q.at[0], '北纬', '南纬').join(' '), el('br'), Globe.dms(q.at[1], '东经', '西经').join(' '))), globe()));
      const s = q.shot, dl = el('dl', 'cells');
      for (const k of ['time', 'device']) if (q.all[k]) dl.append(cell(k));
      if (s) dl.append(el('div', 'cell wide shot', el('dt', '', q.label('shot')), el('dd', '', [s.mm && [s.mm, 'mm'], s.f && ['f/', s.f], s.t && [s.t, 's'], s.iso && ['ISO', s.iso]].filter(Boolean).map(p => el('span', '', p.map(x => typeof x === 'number' || /^\d/.test(x) ? el('b', '', String(x)) : el('small', '', x)))))));
      const small = k => ['serial', 'software', 'author'].includes(k);
      for (const k of q.rest('place', 'time', 'device', 'shot').sort((a, b) => small(b) - small(a))) dl.append(cell(k, small(k) ? '' : 'wide'));
      side.append(dl, head);
    } else {
      const p = el('p', 'verdict', q.state === 'clean' && svg(ICON.check), q.state === 'clean' ? '已清除' : q.state === 'none' ? '没有隐藏信息' : q.why);
      side.append(el('div', 'over ' + q.state, p, q.state === 'clean' && el('p', 'gone', q.gone())), head);
    }
    return el('article', 'view ' + q.state + (q.at && q.state === 'ready' ? ' placed' : ''), el('div', 'plate', q.item.dead ? null : q.frame([el('span', 'light'), q.remove()])), side);
  },
  arrive(view, q, first, fresh) {
    const g = view.querySelector('.globe');
    if (g) { const [lat, lon] = q.at; if (first) { g.classList.add('coming'); run(1300, t => turn(g, lat, lon - 80 * (1 - t))).then(() => g.classList.remove('coming')); } else turn(g, lat, lon); }
    if (first) view.classList.add('first');
    if (fresh) view.classList.add('fresh');
  },
  async leave(view, q) {
    view.classList.add('leaving');
    [...view.querySelectorAll('.city,.at,.cell')].forEach((e, i) => e.style.transitionDelay = i * 45 + 'ms');
    const g = view.querySelector('.globe'), at = q.info.at;
    if (g) run(850, t => turn(g, at[0], at[1] + 90 * t), t => t * t);
    await wait(900);
  },
  quit() { if (air) air.hidden = true; }
};
}
