/* 相片: the page takes its colour from the photo. */
{
const hues = img => {
  const c = document.createElement('canvas'), n = 28; c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data, bins = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  for (let i = 0; i < d.length; i += 4) {
    const r = lin(d[i]), gg = lin(d[i + 1]), b = lin(d[i + 2]);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * gg + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * gg + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * gg + .6299787005 * b);
    const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s, C = Math.hypot(A, B);
    if (L < .2 || L > .97) continue;
    const bin = bins[Math.floor((Math.atan2(B, A) / Math.PI + 1) * 11.999)], w = C;
    bin[0] += w; bin[1] += A * w; bin[2] += B * w; bin[3] += C * w;
  }
  const best = bins.sort((a, b) => b[0] - a[0])[0];
  if (!best[0]) return [250, 0];
  return [(Math.atan2(best[2], best[1]) * 180 / Math.PI + 360) % 360, Math.min(.115, best[3] / best[0] * 1.25)];
};
const scene = (id, sky, body) => `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${sky.map((c, i) => `<stop offset="${i / (sky.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient></defs><rect width="240" height="300" fill="url(#${id})"/>${body}`;
const PRINTS = [
  scene('p1', ['#8fa79c', '#c9d2b4', '#eadfb8'], '<path fill="#9db39a" d="M0 150C40 120 70 128 104 142S180 110 240 132V300H0Z"/><path fill="#6f9480" d="M0 186C50 160 92 196 140 178S210 156 240 170V300H0Z"/><path fill="#48735f" d="M0 226C44 214 80 236 130 222S206 204 240 216V300H0Z"/><path fill="#2f5548" d="M0 262C60 246 120 276 240 250V300H0Z"/>'),
  scene('p3', ['#22384d', '#4a6b80', '#b7b9ac'], '<circle cx="168" cy="84" r="17" fill="#f3ead2"/><path fill="#36566a" d="M0 176C30 168 60 152 92 160S140 178 170 172 220 160 240 166V200H0Z"/><path fill="#2a4a5d" d="M0 196H240V300H0Z"/><path fill="#8fa3a4" d="M152 204h34v3h-34zM144 216h48v3h-48zM156 229h26v3h-26zM140 244h52v3h-52zM158 260h22v3h-22z" opacity=".8"/>'),
  scene('p2', ['#86a9bd', '#c6cfca', '#f3d9b4', '#f0bd8c'], '<circle cx="86" cy="150" r="25" fill="#fff3da"/><path fill="#c79d8a" d="M0 168C24 150 44 158 66 146S104 118 128 130 176 164 200 150 226 142 240 148V206H0Z"/><path fill="#8d7a80" d="M0 186C40 168 66 184 100 176S160 160 188 172 224 178 240 172V206H0Z"/><path fill="#d9b092" d="M0 204H240V300H0Z"/><path fill="#8d7a80" opacity=".5" d="M0 204H240V214C200 226 150 212 110 222S40 212 0 220Z"/><path fill="#fff0d2" d="M64 212h44v3H64zM56 224h58v3H56zM70 238h32v3H70zM52 254h64v3H52zM72 272h30v3H72z" opacity=".85"/><path fill="#5c5661" d="M240 236C214 232 196 246 178 250S146 262 132 276 118 300 118 300H240Z"/>')
];
const globe = () => svg('<defs><radialGradient id="sea" cx=".36" cy=".28" r=".85"><stop offset="0" class="s1"/><stop offset=".62" class="s2"/><stop offset="1" class="s3"/></radialGradient><clipPath id="disc"><circle r="100"/></clipPath><radialGradient id="lit" cx=".33" cy=".22" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".5"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><circle r="100" fill="url(#sea)" stroke="none"/><g clip-path="url(#disc)"><path class="net"/><path class="ground"/></g><circle r="100" fill="url(#lit)" stroke="none"/><circle r="99.5" class="rim"/><g class="pin"><circle r="26"/><circle r="13"/><circle r="6"/></g>', 'globe', '-104 -104 208 208');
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
    if (!item || item.dead) { s.setProperty('--h', 62); s.setProperty('--c', .055); air.style.backgroundImage = ''; return; }
    if (!item.hue) {
      item.hue = hues(item.photo);
      const c = document.createElement('canvas'); c.width = 24; c.height = 32;
      c.getContext('2d').drawImage(item.photo, 0, 0, 24, 32); item.air = `url(${c.toDataURL()})`;
    }
    s.setProperty('--h', item.hue[0].toFixed(1)); s.setProperty('--c', item.hue[1].toFixed(4)); air.style.backgroundImage = item.air;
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
      for (const k of q.rest('place', 'time', 'device', 'shot')) dl.append(cell(k, k === 'serial' || k === 'software' || k === 'author' ? '' : 'wide'));
      side.append(dl, head);
    } else {
      const p = el('p', 'verdict', q.state === 'clean' && svg(ICON.check), q.state === 'clean' ? '已清除' : q.state === 'none' ? '没有隐藏信息' : q.why);
      side.append(el('div', 'over ' + q.state, p, q.state === 'clean' && el('p', 'gone', q.gone)), head);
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
