/* The tool itself. */
(() => {
const $ = id => document.getElementById(id);
const main = $('main'), go = $('go'), bar = $('bar'), wide = matchMedia('(min-width:900px)'), touch = matchMedia('(pointer:coarse)').matches;
let look = LOOKS[document.documentElement.dataset.look];

// Full label, and the short word for the list of what is gone
const LABEL = {
  place: ['拍摄地点', '位置'], time: ['拍摄时间', '时间'], device: ['拍摄设备', '设备'], serial: ['机身序列号', '序列号'], author: ['作者', '作者'],
  made: ['生成参数', '生成参数'], note: ['描述', '描述'], lens: ['镜头', '镜头'], shot: ['拍摄参数', '拍摄参数'], software: ['软件', '软件'], rights: ['版权', '版权'], other: ['其他数据', '其他数据']
};
const TYPE = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', bmp: 'image/bmp', webp: 'image/webp' };
const EXT = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/bmp': 'bmp' };
const size = n => n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';

/* An item is `ready` (carries something), `none` (carries nothing), `clean` or `error`. */
let items = [], picked = null, busy = false, view = null;
const inState = s => items.filter(i => i.state === s);

/* ---------- what a look can ask about an item ---------- */
const ask = item => {
  const all = {};
  for (const key in LABEL) {
    const said = [...new Set(item.info.facts.filter(f => f[0] === key).map(f => f[1]))].join(key === 'other' ? '，' : '\n');
    if (said) all[key] = said.length > 600 ? said.slice(0, 600) + '…' : said;
  }
  const w = item.photo.naturalWidth, h = item.photo.naturalHeight;
  return {
    item, all, state: item.state, why: item.why, at: item.info.at, shot: item.info.shot, city: item.info.at && Globe.near(item.info.at),
    label: k => LABEL[k][0], rest: (...used) => Object.keys(all).filter(k => !used.includes(k)),
    gone: () => Object.keys(all).map((k, i, a) => el('span', '', LABEL[k][1] + (i < a.length - 1 ? '、' : ''))),
    name: (item.out || item).name || item.file.name,
    line: item.state === 'error' ? size(item.file.size) : [item.out ? size(item.out.blob.size) : size(item.file.size), item.out ? (item.out.kept ? '画质不变' : '重新压缩') : `${w} × ${h}`].join('  ·  '),
    frame: extra => {
      if (item.dead) return null;
      const f = el('div', 'frame', item.photo, extra);
      f.style.setProperty('--r', w / h); f.style.setProperty('--w', Math.max(w, 280) + 'px');
      return f;
    },
    remove: () => button('icon remove', `移除 ${item.file.name}`, () => !busy && remove(item), svg(ICON.cross))
  };
};

/* ---------- drawing ---------- */
const MARK = { ready: '有隐藏信息', none: '没有隐藏信息', clean: '已清除', error: '处理不了' };
function strip() {
  const list = el('div', 'thumbs', items.map((item, n) => {
    const b = button(`thumb ${item.state}`, `${item.file.name}，${MARK[item.state]}`, () => { if (busy || picked === item) return; picked = item; draw(); }, item.dead ? el('i') : item.thumb, el('span', 'mark', item.state === 'clean' ? svg(ICON.check) : item.state === 'error' ? '!' : ''), el('em', '', String(n + 1)));
    b.setAttribute('aria-pressed', picked === item);
    return b;
  }));
  return el('div', 'strip', list, button('all', '', () => { if (busy) return; items.forEach(drop); items = []; picked = null; draw(); }, '全部移除'));
}
function draw() {
  const ready = inState('ready'), clean = inState('clean'), at = main.querySelector('.thumbs')?.scrollLeft || 0;
  document.body.classList.toggle('empty', !items.length);
  document.body.append(bar);
  if (!items.length) {
    view = null;
    main.replaceChildren(look.empty(choose, touch ? '选择图片' : '选择或拖入图片'));
    look.tint?.(null);
  } else {
    if (!items.includes(picked)) picked = items[0];
    const q = ask(picked);
    view = look.view(q);
    main.replaceChildren(...(items.length > 1 ? [strip(), view] : [view]));
    const t = main.querySelector('.thumbs');
    if (t) { t.scrollLeft = at; const on = t.querySelector('[aria-pressed=true]'); if (on.offsetLeft < t.scrollLeft || on.offsetLeft + on.offsetWidth > t.scrollLeft + t.clientWidth) t.scrollLeft = on.offsetLeft - 24; }
    look.tint?.(picked);
    if (wide.matches) (view.querySelector('.side') || view).append(bar);
    look.arrive?.(view, q, !picked.seen, picked.fresh);
    picked.seen = true;
  }
  items.forEach(i => i.fresh = false);
  bar.hidden = !items.length;
  const saving = !ready.length && clean.length;
  $('zip').hidden = !(saving && clean.length > 1);
  bar.className = $('zip').hidden ? '' : 'withzip';
  label(ready, clean);
}
function label(ready = inState('ready'), clean = inState('clean')) {
  const n = ready.length || clean.length, act = ready.length ? 'clear' : clean.length ? 'save' : 'none';
  $('add').disabled = busy;
  go.disabled = busy || act === 'none';
  go.dataset.act = act;
  go.replaceChildren(...(look.label ? look.label(act, n, busy, items.length) : [busy ? '正在清除' : act === 'clear' ? (items.length === 1 ? '清除信息' : `清除 ${n} 张的信息`) : act === 'save' ? (n === 1 ? '保存图片' : `保存 ${n} 张`) : '没有可清除的信息']).filter(Boolean));
}

/* ---------- pictures in ---------- */
const choose = () => $('file-input').click();
const drop = item => URL.revokeObjectURL(item.url);
function remove(item) {
  drop(item);
  const at = items.indexOf(item);
  items.splice(at, 1);
  if (picked === item) picked = items[Math.min(at, items.length - 1)] || null;
  draw();
}
const picture = url => { const img = new Image(); img.src = url; img.alt = ''; return img; };
async function take(files) {
  if (busy) return;
  const fresh = [];
  for (const file of files) {
    if (items.concat(fresh).some(i => i.file.name === file.name && i.file.size === file.size && i.file.lastModified === file.lastModified)) continue;
    const type = TYPE[file.name.split('.').pop().toLowerCase()] || (EXT[file.type] && file.type);
    const url = URL.createObjectURL(file);
    fresh.push({ file, type, url, photo: picture(url), thumb: picture(url), info: { facts: [], found: new Set(), orientation: 1 }, state: 'none' });
  }
  if (!fresh.length) return;
  await Promise.all(fresh.map(async item => {
    const fail = why => { item.state = 'error'; item.why = why; item.dead = true; };
    if (!item.type) return fail('不支持这种格式');
    try { await item.photo.decode(); } catch { return fail('打不开这张图片'); }
    item.info = await Metadata.read(item.file);
    if (item.info.found.size || item.info.broken) item.state = 'ready';
  }));
  items.push(...fresh);
  picked = fresh.find(i => i.state === 'ready') || fresh[0];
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
    const left = await Metadata.read(made.blob);
    if (left.found.size) throw new Error('left');
    const dot = item.file.name.lastIndexOf('.'), stem = dot > 0 ? item.file.name.slice(0, dot) : item.file.name;
    const ext = made.blob.type === item.type && dot > 0 ? item.file.name.slice(dot + 1) : EXT[made.blob.type] || 'png';
    item.out = { ...made, name: `${stem}_cleaned.${ext}` };
    item.next = 'clean';
  } catch { item.next = 'error'; item.why = '没能清除，原图没有改动'; }
}
async function clean() {
  const todo = inState('ready');
  busy = true; label();
  if (picked.state !== 'ready') { picked = todo[0]; draw(); }
  const leaving = look.leave?.(view, picked);
  for (const item of todo) await wash(item);
  await leaving;
  for (const item of todo) { item.state = item.next; item.fresh = true; }
  busy = false;
  draw();
  $('status').textContent = `已清除 ${inState('clean').length} 张`;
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
  if (out.length > 1 && $('zip-download-toggle').checked && window.JSZip) {
    const zip = new JSZip();
    out.forEach((o, n) => zip.file(out.findIndex(x => x.name === o.name) === n ? o.name : `${n + 1}_${o.name}`, o.blob.arrayBuffer()));
    out = [{ name: 'cleaned_images.zip', blob: await zip.generateAsync({ type: 'blob' }) }];
  } else if (touch && navigator.canShare) {
    // On a phone the share sheet is the way into the photo library
    const files = out.map(o => new File([o.blob], o.name, { type: o.blob.type }));
    if (navigator.canShare({ files })) try { return await navigator.share({ files }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  out.forEach((o, n) => setTimeout(() => download(o.blob, o.name), n * 300));
}
go.onclick = () => inState('ready').length ? clean() : save();

/* ---------- button, drop anywhere, paste ---------- */
$('add').onclick = choose;
$('file-input').onchange = e => { take([...e.target.files]); e.target.value = ''; };
let depth = 0;
const drag = on => document.body.classList.toggle('drag', on);
addEventListener('dragenter', e => { e.preventDefault(); depth++; drag(true); });
addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; drag(false); } });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); depth = 0; drag(false); take([...e.dataTransfer.files]); });
addEventListener('paste', e => { if (e.clipboardData.files.length) take([...e.clipboardData.files]); });

/* ---------- light and dark ---------- */
const root = document.documentElement, dark = matchMedia('(prefers-color-scheme:dark)');
const theme = t => { root.dataset.theme = t; };
const settle = () => { let t; try { t = localStorage.getItem('theme'); } catch {} theme(t || look.theme || (dark.matches ? 'dark' : 'light')); };
settle();
$('theme-toggle').onclick = () => {
  const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
  theme(next);
  try { localStorage.setItem('theme', next); } catch {}
};
wide.addEventListener('change', draw);
// Only while choosing between the three
window.setLook = name => { if (busy) return; look.quit?.(); root.dataset.look = name; look = LOOKS[name]; items.forEach(i => i.seen = false); settle(); draw(); };
draw();
})();
