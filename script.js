(() => {
const $ = id => document.getElementById(id);
const pick = $('select-files'), go = $('process-files'), area = $('upload-area');
const touch = matchMedia('(pointer:coarse)').matches, still = matchMedia('(prefers-reduced-motion:reduce)');
const icon = (d, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"><path pathLength="1" d="${d}"/></svg>`;
const plain = d => icon(d).replace(' pathLength="1"', '');
const CHECK = icon('M4 12.8l5.400 5L20 6.500'), CROSS = plain('M7.500 7.500l9 9M16.500 7.500l-9 9'), CHEV = plain('M7.500 10l4.500 4.500L16.500 10').replace('class=""', 'class="chev"');
const ERASE = plain('M8.200 19.500L3.900 15.200a1.700 1.700 0 0 1 0-2.400L12.300 4.400a1.700 1.700 0 0 1 2.400 0l5 5a1.700 1.700 0 0 1 0 2.400L12 19.500zM8 8.700l7.400 7.400M12 19.500h8');
const SAVE = plain('M12 4v11M7.500 10.800L12 15.300l4.500-4.500M4.500 19.500h15');
const LABEL = { place: '拍摄地点', time: '拍摄时间', device: '拍摄设备', serial: '机身序列号', author: '作者', made: '生成参数', note: '描述', lens: '镜头', shot: '拍摄参数', software: '软件', rights: '版权', other: '其他数据' };
const TYPE = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', bmp: 'image/bmp', webp: 'image/webp' };
const EXT = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/bmp': 'bmp' };
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter(k => k != null)); return e; };
const wait = ms => new Promise(r => setTimeout(r, still.matches ? 0 : ms));

/* An item is `ready` (carries something), `none` (carries nothing), `clean` or `error`. */
let items = [], busy = 0, saved = false;
const inState = s => items.filter(i => i.state === s);

/* ---------- where a photo was taken, looked up in the page ---------- */
let cities;
function near([lat, lon]) {
  cities ??= PLACES.split(';').map(c => c.split(','));
  const rad = Math.PI / 180;
  let best = null, far = 50;
  for (const [name, a, b] of cities) {
    const h = Math.sin((a - lat) * rad / 2) ** 2 + Math.cos(lat * rad) * Math.cos(a * rad) * Math.sin((b - lon) * rad / 2) ** 2, km = 12742 * Math.asin(Math.sqrt(h));
    if (km < far) { far = km; best = name; }
  }
  return best;
}

/* ---------- the palette, read from the photo ---------- */
function hues(img) {
  const c = document.createElement('canvas'), n = 28; c.width = c.height = n;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, n, n);
  const d = g.getImageData(0, 0, n, n).data, bins = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
  const lin = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  for (let i = 0; i < d.length; i += 4) {
    const r = lin(d[i]), gg = lin(d[i + 1]), b = lin(d[i + 2]);
    const l = Math.cbrt(.4122214708 * r + .5363325363 * gg + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * gg + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * gg + .6299787005 * b);
    const L = .2104542553 * l + .793617785 * m - .0040720468 * s, A = 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, B = .0259040371 * l + .7827717662 * m - .808675766 * s, C = Math.hypot(A, B);
    if (L < .2 || L > .97 || C < .01) continue;
    const bin = bins[Math.floor((Math.atan2(B, A) / Math.PI + 1) * 11.999)];
    bin[0] += C; bin[1] += A * C; bin[2] += B * C; bin[3] += C * C;
  }
  const hue = b => (Math.atan2(b[2], b[1]) * 180 / Math.PI + 360) % 360, apart = (a, b) => Math.abs((a - b + 540) % 360 - 180);
  bins.sort((a, b) => b[0] - a[0]);
  if (!bins[0][0]) return [242, .02, 58];
  const h = hue(bins[0]), other = bins.find(b => b[0] > bins[0][0] * .12 && apart(hue(b), h) > 70);
  return [h, Math.max(.04, Math.min(.095, bins[0][3] / bins[0][0] * 1.2)), other ? hue(other) : h];
}
function tint() {
  const lead = items.find(i => !i.dead), s = document.documentElement.style;
  if (lead) lead.hue ??= hues(lead.photo);
  ['--h', '--c', '--w'].forEach((k, n) => lead ? s.setProperty(k, lead.hue[n].toFixed(4)) : s.removeProperty(k));
}

/* ---------- drawing ---------- */
const said = (item, key) => [...new Set(item.info.facts.filter(f => f[0] === key).map(f => f[1]))];
// What the photo gives away, in one line
function telling(item) {
  const at = item.info.at, day = said(item, 'time')[0], who = said(item, 'device')[0];
  item.city ??= at && near(at);
  const parts = [at && (item.city ? item.city + '附近' : '拍摄位置'), day && day.split(' ')[0], who && who.replace(/^Apple /, '')].filter(Boolean);
  if (parts.length < 2) for (const k of ['made', 'author', 'serial', 'note', 'lens', 'shot', 'software', 'rights', 'other']) if (parts.length < 3 && said(item, k).length) parts.push(LABEL[k]);
  return parts.join(' · ') || '其他数据';
}
function facts(item) {
  const dl = el('dl');
  for (const key in LABEL) {
    const all = said(item, key);
    if (!all.length) continue;
    const text = (key === 'place' && item.city ? item.city + '附近\n' : '') + all.join(key === 'other' ? '，' : '\n');
    dl.append(el('div', '', el('dt', '', LABEL[key]), el('dd', '', text.length > 600 ? text.slice(0, 600) + '…' : text)));
  }
  return dl;
}
function build(item) {
  const say = el('span', 'say'), more = el('div', 'more', facts(item));
  const open = el('button', 'open', item.dead ? el('i') : item.thumb, el('span', '', el('b', '', item.file.name), say));
  const off = el('button', 'off');
  open.type = off.type = 'button';
  off.innerHTML = CROSS; off.setAttribute('aria-label', `移除 ${item.file.name}`);
  off.onclick = () => { if (!busy) { URL.revokeObjectURL(item.url); items = items.filter(i => i !== item); draw(); } };
  open.onclick = () => { const on = more.classList.toggle('on'); open.setAttribute('aria-expanded', on); };
  item.li = el('li', '', el('div', 'row', open, off), more);
  item.show = () => {
    const s = item.state;
    item.li.className = s === 'clean' ? 'done' : s === 'error' ? 'bad' : '';
    item.li.querySelector('b').textContent = (item.out || item.file).name;
    say.innerHTML = s === 'clean' ? CHECK : '';
    say.append(s === 'clean' ? '已清除' : s === 'none' ? '没有元数据' : s === 'error' ? item.why : telling(item));
    if (s === 'clean') say.append(el('em', '', item.out.kept ? '画质不变' : '已重新压缩'));
    open.querySelector('.chev')?.remove(); more.classList.remove('on');
    open.disabled = s !== 'ready';
    if (s === 'ready') { open.insertAdjacentHTML('beforeend', CHEV); open.setAttribute('aria-expanded', false); } else open.removeAttribute('aria-expanded');
  };
  item.show();
}
const SPREAD = [['0', '0deg', 1], ['-46%', '-7deg', .86], ['46%', '7deg', .86]];
function prints() {
  const box = $('prints'), top = items.filter(i => !i.dead).slice(0, 3);
  [...box.children].forEach(p => { if (!top.some(i => i.print === p)) p.remove(); });
  top.forEach((item, n) => {
    if (!item.print) { item.print = el('span', 'print', item.photo); item.print.style.setProperty('--r', Math.max(.62, Math.min(1.7, item.photo.naturalWidth / item.photo.naturalHeight))); item.print.style.animationDelay = n * 70 + 'ms'; }
    const s = item.print.style, [x, a, k] = top.length === 1 ? ['0', '0deg', 1] : SPREAD[n];
    s.setProperty('--x', x); s.setProperty('--a', a); s.setProperty('--s', k); s.zIndex = 3 - n;
    if (item.print.parentNode !== box) box.append(item.print);
  });
  document.body.classList.toggle('has', !!top.length);
}
function draw() {
  const list = $('file-list');
  [...list.children].forEach(li => { if (!items.some(i => i.li === li)) li.remove(); });
  items.forEach(i => { if (i.li.parentNode !== list) list.append(i.li); });
  $('files').hidden = !items.length;
  $('count').hidden = items.length < 2;
  $('count').firstChild.textContent = `${items.length} 张图片`;
  if (!items.length) $('prints').parentNode.classList.remove('sweep');
  prints(); tint(); buttons();
}
function buttons() {
  const ready = inState('ready').length, clean = inState('clean').length, saving = !ready && clean;
  go.innerHTML = saving && !busy ? SAVE : ERASE;
  go.append(busy ? (busy + ready - 1 > 1 ? `正在清除 ${busy} / ${busy + ready - 1}` : '正在清除') : saving ? (clean > 1 ? `保存 ${clean} 张图片` : '保存图片') : '清除元数据');
  go.disabled = !!busy || !(ready || clean);
  go.className = busy || ready || clean ? 'main' : '';
  pick.className = busy || ready || clean ? '' : 'main';
  pick.disabled = !!busy;
}

/* ---------- pictures in ---------- */
const picture = url => { const img = new Image(); img.src = url; img.alt = ''; return img; };
async function take(files) {
  if (busy || !files.length) return;
  // A finished batch makes room for the next one
  if (saved && !inState('ready').length) { items.forEach(i => URL.revokeObjectURL(i.url)); items = []; }
  $('art').classList.remove('sweep');
  const fresh = [];
  for (const file of files) {
    if (items.concat(fresh).some(i => i.file.name === file.name && i.file.size === file.size && i.file.lastModified === file.lastModified)) continue;
    const type = TYPE[file.name.split('.').pop().toLowerCase()] || (EXT[file.type] && file.type), url = URL.createObjectURL(file);
    fresh.push({ file, type, url, photo: picture(url), thumb: picture(url), info: { facts: [], found: new Set(), orientation: 1 }, state: 'none' });
  }
  await Promise.all(fresh.map(async item => {
    const fail = why => { item.state = 'error'; item.why = why; item.dead = true; };
    if (!item.type) return fail('不支持这种格式');
    try { await item.photo.decode(); } catch { return fail('打不开这张图片'); }
    item.info = await Metadata.read(item.file);
    if (item.info.found.size || item.info.broken) item.state = 'ready';
  }));
  if (fresh.length) saved = false;
  fresh.forEach(build);
  items.push(...fresh);
  draw();
}

/* ---------- cleaning ---------- */
async function redraw(item) {
  const c = document.createElement('canvas');
  c.width = item.photo.naturalWidth; c.height = item.photo.naturalHeight;
  c.getContext('2d').drawImage(item.photo, 0, 0);
  const blob = await new Promise(r => c.toBlob(r, item.type, .92));
  if (!blob) throw new Error();
  return { blob, kept: blob.type === 'image/png' };
}
async function wash(item) {
  try {
    let made;
    if (!item.info.broken) try { made = { blob: await Metadata.strip[item.type](item.file, item.info.orientation), kept: true }; } catch { /* redraw it instead */ }
    made ??= await redraw(item);
    // Read the result again before calling it clean
    if ((await Metadata.read(made.blob)).found.size) throw new Error('left');
    const dot = item.file.name.lastIndexOf('.'), stem = dot > 0 ? item.file.name.slice(0, dot) : item.file.name;
    const ext = made.blob.type === item.type && dot > 0 ? item.file.name.slice(dot + 1) : EXT[made.blob.type] || 'png';
    item.out = { ...made, name: `${stem}_cleaned.${ext}` };
    return 'clean';
  } catch { item.why = '没能清除，原图没有改动'; return 'error'; }
}
async function clean() {
  const todo = inState('ready');
  busy = 1; buttons();
  $('art').classList.add('sweep');
  for (const item of todo) {
    item.li.classList.add('going');
    const [next] = await Promise.all([wash(item), wait(todo.length > 6 ? 90 : 320)]);
    item.state = next; item.show();
    busy++; if (item !== todo.at(-1)) buttons();
  }
  await wait(250);
  busy = 0; buttons();
  $('status').textContent = `已清除 ${inState('clean').length} 张`;
  // On a computer the files download at once; a phone needs a tap to open its share sheet
  if (!touch && inState('clean').length) save();
}

/* ---------- pictures out ---------- */
function download(blob, name) {
  const a = el('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function save() {
  let out = inState('clean').map(i => i.out);
  if ($('zip-download-toggle').checked && window.JSZip) {
    const zip = new JSZip();
    out.forEach((o, n) => zip.file(out.findIndex(x => x.name === o.name) === n ? o.name : `${n + 1}_${o.name}`, o.blob.arrayBuffer()));
    out = [{ name: 'cleaned_images.zip', blob: await zip.generateAsync({ type: 'blob' }) }];
  } else if (touch && navigator.canShare) {
    // The share sheet is the way into the photo library
    const files = out.map(o => new File([o.blob], o.name, { type: o.blob.type }));
    if (navigator.canShare({ files })) try { await navigator.share({ files }); saved = true; return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  saved = true;
  out.forEach((o, n) => setTimeout(() => download(o.blob, o.name), n * 300));
}
go.onclick = () => inState('ready').length ? clean() : save();

/* ---------- button, drop anywhere, paste ---------- */
const choose = () => { if (!busy) $('file-input').click(); };
pick.onclick = area.onclick = choose;
$('remove-all').onclick = () => { if (busy) return; items.forEach(i => URL.revokeObjectURL(i.url)); items = []; draw(); };
$('file-input').onchange = e => { take([...e.target.files]); e.target.value = ''; };
let depth = 0;
const drag = on => document.body.classList.toggle('drag', on);
addEventListener('dragenter', e => { e.preventDefault(); depth++; drag(true); });
addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; drag(false); } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); depth = 0; drag(false); take([...e.dataTransfer.files]); });
addEventListener('paste', e => { if (e.clipboardData.files.length) take([...e.clipboardData.files]); });

/* ---------- light and dark ---------- */
const root = document.documentElement;
const theme = t => { root.dataset.theme = t; document.querySelector('meta[name=theme-color]').content = t === 'dark' ? '#10161b' : '#d3e3ea'; };
let kept; try { kept = localStorage.getItem('theme'); } catch {}
theme(kept || (matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light'));
$('theme-toggle').onclick = () => { const t = root.dataset.theme === 'dark' ? 'light' : 'dark'; theme(t); try { localStorage.setItem('theme', t); } catch {} };
draw();
})();
