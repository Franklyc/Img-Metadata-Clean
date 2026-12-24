/* 书页: the photo as a plate in a book, what it gives away as its caption. */
{
const relief = `<defs><linearGradient id="lit" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="hi"/><stop offset=".6" class="mid"/></linearGradient><filter id="press" x="-10%" y="-10%" width="120%" height="120%"><feDropShadow dx="0" dy="-1.2" stdDeviation=".9" flood-color="#fff" class="f1"/><feDropShadow dx="0" dy="1" stdDeviation="1.6" flood-color="#5b4a2f" flood-opacity=".22"/></filter></defs>
<circle cx="146" cy="82" r="23" class="sun"/>
<g filter="url(#press)"><path class="m1" d="M0 168C16 158 26 160 38 146S58 118 70 116 88 138 98 146 116 142 126 130 146 104 158 106 178 136 190 146 206 150 220 146V300H0Z"/></g>
<g filter="url(#press)"><path class="m2" d="M0 206C22 200 34 186 52 180S84 196 104 200 146 178 166 176 200 192 220 190V300H0Z"/></g>
<g filter="url(#press)"><path class="m3" d="M0 238C30 232 58 222 90 226S150 246 176 240 206 230 220 232V300H0Z"/></g>
<path class="mist" d="M20 214H96M112 219H188M34 250H128M150 256H204M18 270H84M104 276H190"/>`;
const map = () => svg('<defs><pattern id="sea" width="4" height="3.2" patternUnits="userSpaceOnUse"><path class="wave" d="M0 1.6H4"/></pattern><clipPath id="disc"><circle r="96"/></clipPath></defs><g clip-path="url(#disc)"><rect x="-100" y="-100" width="200" height="200" fill="url(#sea)" stroke="none"/><path class="ground"/><path class="net"/></g><circle r="96" class="rim"/><circle r="99.5" class="rim thin"/><path class="star" d="M0-9L2-2 9 0 2 2 0 9-2 2-9 0-2-2Z"/>', 'map', '-101 -101 202 202');
const turn = (g, lat, lon) => { const p = Globe.paths(lat, lon, 190); g.querySelector('.ground').setAttribute('d', p.ground); g.querySelector('.net').setAttribute('d', p.lines); };
const chars = s => [...s].map(c => el('span', 'ch', c));
// Latin words stay whole when the line breaks
const ink = s => s.split(/([A-Za-z0-9.:\-]+)/).filter(Boolean).map(w => /^[A-Za-z0-9]/.test(w) ? el('span', 'word', chars(w)) : chars(w)).flat();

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
      const lead = s && el('p', 'lead', ink(s));
      const dl = el('dl', 'index'), line = (k, v) => dl.append(el('div', v.length > 40 ? 'block' : '', el('dt', '', k), el('i'), el('dd', v.length > 40 ? 'long' : '', v)));
      if (q.at) line(q.label('place'), Globe.dms(q.at[0], '北纬', '南纬').join(' ') + '\n' + Globe.dms(q.at[1], '东经', '西经').join(' '));
      for (const k of q.rest('place', when ? 'time' : '', what ? 'device' : '')) line(q.label(k), a[k]);
      side.append(...[lead && el('div', 'open', lead, q.at && map()), dl].filter(Boolean));
      if (!lead) side.classList.add('bare');
    } else side.append(el('div', 'over ' + q.state, el('p', 'verdict', q.state === 'clean' && svg(ICON.check), q.state === 'clean' ? '已清除' : q.state === 'none' ? '没有隐藏信息' : q.why), q.state === 'clean' && el('p', 'gone', q.gone)));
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
