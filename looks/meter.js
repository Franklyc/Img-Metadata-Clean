/* 仪器: read the photo like an instrument, then zero it. */
{
const N = 8, TAU = Math.PI * 2;
// An iris: eight blades around a hole of radius r (outer edge 100 or more)
const blades = (r, out = 170) => {
  const turn = r / 100 * .9 + .2, v = i => { const a = i / N * TAU + turn; return [Math.cos(a) * r, Math.sin(a) * r]; };
  const o = [];
  for (let i = 0; i < N; i++) {
    const a = v(i), b = v(i + 1), c = v(i + 2), d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]], n = Math.hypot(...d1) || 1, k = out * 1.6 / n;
    const p = [a, b, [b[0] + d2[0] * k, b[1] + d2[1] * k], [b[0] + d1[0] * k + d2[0] * k, b[1] + d1[1] * k + d2[1] * k], [b[0] + d1[0] * k * .0001, b[1]]];
    // blade i: the edge that runs on from b, and the one that runs on from a
    const e1 = [b[0] + d1[0] * k, b[1] + d1[1] * k], w = [a[0] - v(i - 1)[0], a[1] - v(i - 1)[1]], e0 = [a[0] + w[0] * k, a[1] + w[1] * k];
    o.push({ d: 'M' + [a, b, e1, e0].map(q => q.map(x => x.toFixed(2)).join(' ')).join('L') + 'Z', edge: 'M' + a.map(x => x.toFixed(2)).join(' ') + 'L' + e1.map(x => x.toFixed(2)).join(' '), light: Math.cos((i + 1) / N * TAU + turn + 2.2) });
  }
  return o;
};
const iris = (cls, box) => svg(`<g class="blades">${Array(N).fill('<path/><path class="edge"/>').join('')}</g>`, 'iris ' + cls, box);
const open = (s, r) => blades(Math.max(r, .6)).forEach((b, i) => { const p = s.querySelectorAll('path'); p[i * 2].setAttribute('d', b.d); p[i * 2].style.setProperty('--l', (b.light * .5 + .5).toFixed(2)); p[i * 2 + 1].setAttribute('d', b.edge); });
const ticks = (n, r, long, short, each) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU - Math.PI / 2, l = i % each ? short : long; return `M${(Math.cos(a) * r).toFixed(2)} ${(Math.sin(a) * r).toFixed(2)}L${(Math.cos(a) * (r - l)).toFixed(2)} ${(Math.sin(a) * (r - l)).toFixed(2)}`; }).join('');
const dial = () => svg(`<defs><clipPath id="disc"><circle r="78"/></clipPath></defs><circle r="99" class="ring"/><path class="ticks" d="${ticks(72, 95, 9, 4.5, 6)}"/><g class="world"><circle r="78" class="sea"/><g clip-path="url(#disc)"><path class="net"/><path class="ground" fill-rule="evenodd"/></g></g><path class="cross" d="M-78 0H-9M9 0H78M0 -78V-9M0 9V78"/><circle r="3.4" class="dot"/><path class="index" d="M0 -106l-5 -7h10z"/>`, 'dial', '-114 -116 228 232');
const turn = (g, lat, lon) => { const p = Globe.paths(lat, lon, 78); g.querySelector('.ground').setAttribute('d', p.ground); g.querySelector('.net').setAttribute('d', p.lines); };

LOOKS.meter = {
  theme: 'dark',
  empty(choose, words) {
    const s = iris('big', '-100 -100 200 200'), b = button('lens', '', choose, svg(`<path class="ticks" d="${ticks(120, 99, 5, 2.6, 10)}"/>`, 'scale', '-100 -100 200 200'), el('span', 'barrel', el('span', 'well', el('span', 'glass'), s)), el('span', 'words', svg(ICON.plus), words));
    let r = 50; open(s, 12); run(900, t => open(s, 12 + 38 * t));
    const to = z => { const a = r; r = z; run(320, t => open(s, a + (z - a) * t)); };
    b.onpointerenter = () => to(58); b.onpointerleave = () => to(50);
    return b;
  },
  label: (act, n, busy, all) => [el('b', '', act === 'save' ? '保存' : '清除'), all > 1 && act !== 'none' && el('small', '', n + ' 张')],
  view(q) {
    const num = (label, before, v, after) => el('div', 'num', el('dt', '', label), el('dd', '', before && el('small', '', before), el('b', '', q.state === 'ready' ? String(v) : '––'), after && el('small', '', after)));
    const dead = q.state !== 'ready', side = el('div', 'side'), s = q.shot, panel = el('div', 'panel');
    panel.append(el('div', 'file', el('div', '', el('h2', '', q.name), el('p', '', q.line)), q.remove()));
    if (dead) panel.append(el('div', 'state ' + q.state, el('span', 'lamp', q.state === 'clean' && svg(ICON.check)), el('div', '', el('p', 'verdict', q.state === 'clean' ? '已清除' : q.state === 'none' ? '没有隐藏信息' : q.why), q.state === 'clean' && el('p', 'gone', q.gone()))));
    if (q.at && q.state !== 'error') panel.append(el('div', 'place', dial(), el('div', '', el('p', 'city', dead ? '' : q.city ? q.city + '附近' : '拍摄地点'), ...[Globe.dms(q.at[0], 'N', 'S'), Globe.dms(q.at[1], 'E', 'W')].map(([a, b]) => el('p', 'deg', el('small', '', a), el('b', '', dead ? '––' : b))))));
    if (s && q.state !== 'error') panel.append(el('dl', 'nums', s.t && num('快门', '', s.t, 's'), s.f && num('光圈', 'f/', s.f), s.iso && num('感光度', '', s.iso), s.mm && num('焦距', '', s.mm, 'mm')));
    const keys = q.rest('place', s ? 'shot' : '');
    if (keys.length && q.state !== 'error') panel.append(el('dl', 'rows', keys.map(k => el('div', '', el('dt', '', q.label(k)), el('dd', dead ? '' : 'long', dead ? '––' : q.all[k])))));
    side.append(panel);
    const f = q.frame([el('span', 'corners'), iris('shut', '-100 -100 200 200')]);
    return el('article', 'view ' + q.state, el('div', 'plate', f), side);
  },
  arrive(view, q, first, fresh) {
    const g = view.querySelector('.dial'), s = view.querySelector('.shut');
    if (g && q.state === 'ready') { const [lat, lon] = q.at; first ? run(1000, t => turn(g, lat * t, lon - 60 * (1 - t))) : turn(g, lat, lon); }
    if (s && (first || fresh)) { s.classList.add('on'); open(s, 1); run(520, t => open(s, 1 + 149 * t), t => t * t * (3 - 2 * t)).then(() => s.classList.remove('on')); }
    if (fresh) view.classList.add('fresh');
  },
  async leave(view) {
    const s = view.querySelector('.shut'), cells = [...view.querySelectorAll('.num b,.deg b,.rows dd,.city')].map((e, i) => [e, e.textContent, i]);
    view.classList.add('leaving');
    // Every reading runs down to nothing, one after the other
    const count = run(620, t => { for (const [e, text, i] of cells) { const k = (t - i * .04) / .5; if (k >= 1) e.textContent = e.className === 'city' ? '' : '––'; else if (k > 0) e.textContent = text.slice(0, 60).replace(/\d/g, () => Math.random() * 10 | 0).slice(0, Math.max(2, Math.ceil(Math.min(60, text.length) * (1 - k)))); } }, t => t);
    if (s) { await wait(260); s.classList.add('on'); await run(300, t => open(s, 150 - 149.4 * t), t => t * t); }
    await count; await wait(60);
  }
};
}
