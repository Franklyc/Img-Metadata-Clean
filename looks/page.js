/* 书页: the photo as a plate in a book, what it gives away as its caption. */
{
// A landscape in one ink, wiped pale at the foot of each ridge
const wash = (n, o) => `<linearGradient id="w${n}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--wash)" stop-opacity="${o}"/><stop offset="1" stop-color="var(--wash)" stop-opacity="0"/></linearGradient>`;
const ridge = (n, d) => `<path d="${d}" fill="var(--leaf)"/><path d="${d}" fill="url(#w${n})"/>`;
const relief = `<defs>${[.5, .2, .34, .54, .8, .95].map((o, n) => wash(n, o)).join('')}</defs>
<rect width="220" height="118" fill="url(#w0)"/><circle cx="150" cy="92" r="15" class="sun"/>
${ridge(1, 'M0 150C8 146 14 136 24 134S38 142 46 136 62 104 74 102 86 116 94 118 106 108 114 112 128 134 138 134 152 120 162 122 182 140 192 138 212 126 220 128V200H0Z')}
${ridge(2, 'M0 172C10 170 18 158 30 158S46 168 58 164 78 146 90 148 110 170 124 168 148 140 162 138 180 156 190 156 210 146 220 150V226H0Z')}
${ridge(3, 'M0 188C14 180 24 176 36 180S62 198 78 196 104 182 118 184 150 202 166 198 200 176 220 180V250H0Z')}
${ridge(4, 'M220 208C206 206 196 214 184 216S158 218 146 226 128 238 118 240H220V290H220Z')}
<g class="brush"><path d="M0 252H86M104 256H190M22 264H74M120 268H206M8 276H60M88 280H168"/><path class="boat" d="M58 244c8 4 22 4 30 0-3 7-26 7-30 0zM72 243V230M72 231c5 3 8 7 8 11h-8"/></g>`;
const map = () => svg('<defs><pattern id="sea" width="4" height="3.2" patternUnits="userSpaceOnUse"><path class="wave" d="M0 1.6H4"/></pattern><clipPath id="disc"><circle r="96"/></clipPath></defs><g clip-path="url(#disc)"><rect x="-100" y="-100" width="200" height="200" fill="url(#sea)" stroke="none"/><path class="ground" fill-rule="evenodd"/><path class="net"/></g><circle r="96" class="rim"/><circle r="99.5" class="rim thin"/><path class="star" d="M0-9L2-2 9 0 2 2 0 9-2 2-9 0-2-2Z"/>', 'map', '-101 -101 202 202');
const turn = (g, lat, lon) => { const p = Globe.paths(lat, lon, 190); g.querySelector('.ground').setAttribute('d', p.ground); g.querySelector('.net').setAttribute('d', p.lines); };
const chars = s => [...s].map(c => el('span', 'ch', c));
// Latin words stay whole when the line breaks
const ink = (s, keep) => keep && s.includes(keep) ? s.split(keep).flatMap((part, i) => [...(i ? [el('span', 'word', chars(keep))] : []), ...ink(part)]) : s.split(/(拍摄|[A-Za-z0-9.:\-]+)/).filter(Boolean).map(w => /^[A-Za-z0-9拍]/.test(w) ? el('span', 'word', chars(w)) : chars(w)).flat();

LOOKS.page = {
  empty(choose, words) {
    const title = el('span', 'title', '图片元数据', el('br'), '彻底清除工具'); title.setAttribute('aria-hidden', true);
    return button('spread', '', choose, el('span', 'leaf', svg(relief, '', '0 0 220 300')), title, el('span', 'cta', words));
  },
  view(q) {
    const side = el('div', 'side'), a = q.all;
    if (q.state === 'ready') {
      const when = a.time?.split('\n')[0], where = q.city, what = a.device?.split('\n')[0];
      // The facts read as one sentence: when, where, with what
      const s = [when && when.replace(/(\d+)/g, ' $1 ').replace(/ : /, ':').replace(/\s+/g, ' ').trim(), where && `${when ? '在' : ''}${where}附近`, what && `${when || where ? '用 ' : ''}${what}${when || where ? ' ' : ''}拍摄`].filter(Boolean).join('，');
      const lead = s && el('p', 'lead', ink(s, where && (when ? '在' : '') + where + '附近'));
      const dl = el('dl', 'index'), line = (k, v) => dl.append(el('div', v.length > 40 ? 'block' : '', el('dt', '', k), el('i'), el('dd', v.length > 40 ? 'long' : '', v)));
      if (q.at) line(q.label('place'), Globe.dms(q.at[0], '北纬', '南纬').join(' ') + '\n' + Globe.dms(q.at[1], '东经', '西经').join(' '));
      for (const k of q.rest('place', when ? 'time' : '', what ? 'device' : '')) line(q.label(k), a[k]);
      side.append(...[lead && el('div', 'open', q.at && map(), lead), dl].filter(Boolean));
      if (!lead) side.classList.add('bare');
    } else side.append(el('div', 'over ' + q.state, el('p', 'verdict', q.state === 'clean' && svg(ICON.check), q.state === 'clean' ? '已清除' : q.state === 'none' ? '没有隐藏信息' : q.why), q.state === 'clean' && el('p', 'gone', q.gone())));
    const f = q.frame(), mat = f && el('div', 'mat', f);
    if (mat) mat.style.setProperty('--mr', f.style.getPropertyValue('--r'));
    const foot = el('div', 'file', el('div', '', el('h2', '', q.name), el('p', '', q.line)), q.remove());
    return el('article', 'view ' + q.state, el('div', 'plate', mat, foot), side);
  },
  arrive(view, q, first, fresh) {
    const m = view.querySelector('.map');
    if (m) turn(m, ...q.at);
    if (first) { view.classList.add('first'); view.querySelectorAll('.lead .ch').forEach((c, i) => c.style.animationDelay = 200 + i * 14 + 'ms'); }
    if (fresh) view.classList.add('fresh');
  },
  async leave(view) {
    view.classList.remove('first');
    // The ink lifts off the paper, letter by letter
    view.querySelectorAll('.lead .ch').forEach(c => { c.style.animationDelay = ''; c.style.transitionDelay = Math.random() * 420 + 'ms'; });
    view.querySelectorAll('.index>div').forEach((d, i) => d.style.setProperty('--d', 80 + i * 60 + 'ms'));
    view.offsetWidth; view.classList.add('leaving');
    await wait(1000);
  }
};
}
