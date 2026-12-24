(() => {
const $ = id => document.getElementById(id);
const main = $('main'), go = $('go'), wide = matchMedia('(min-width:800px)'), touch = matchMedia('(pointer:coarse)').matches;
const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const CROSS = icon('M7 7l10 10M17 7L7 17'), CHECK = icon('M5 12.5l4.5 4.5L19 7.5');
const PICTURE = icon('M5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5v-13A1.5 1.5 0 0 1 5.5 4zM4.5 17l4.7-4.7a1.5 1.5 0 0 1 2.1 0l7.2 7.2M13.5 14.5l1.7-1.7a1.5 1.5 0 0 1 2.1 0l2.7 2.7M15.5 8.5h.01');

// Full label, and the short word for the list
const LABEL = {
  place: ['拍摄地点', '位置'], time: ['拍摄时间', '时间'], device: ['拍摄设备', '设备'], serial: ['机身序列号', '序列号'], author: ['作者', '作者'],
  made: ['生成参数', '生成参数'], note: ['描述', '描述'], lens: ['镜头', '镜头'], shot: ['拍摄参数', '拍摄参数'], software: ['软件', '软件'], rights: ['版权', '版权'], other: ['其他数据', '其他数据']
};
const TYPE = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', bmp: 'image/bmp', webp: 'image/webp' };
const EXT = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/bmp': 'bmp' };
const size = n => n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
const button = (cls, label, html, act) => { const b = el('button', cls); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.innerHTML = html; b.onclick = act; return b; };

/* An item is `ready` (carries something), `none` (carries nothing), `clean` or `error`. */
let items = [], picked = null, busy = 0;
const inState = s => items.filter(i => i.state === s);

/* ---------- drawing ---------- */
function facts(item) {
  const box = el('dl', 'tell' + (item.state === 'clean' ? ' clean' : '') + (item.fresh ? ' fresh' : ''));
  for (const key in LABEL) {
    const said = item.info.facts.filter(f => f[0] === key).map(f => f[1]);
    if (!said.length) continue;
    const text = [...new Set(said)].join(key === 'other' ? '，' : '\n');
    box.append(el('div', '', el('dt', '', LABEL[key][0]), el('dd', '', item.state === 'clean' ? '已清除' : text.length > 600 ? text.slice(0, 600) + '…' : text)));
  }
  return box;
}
function verdict(item) {
  const p = el('p');
  if (item.state === 'clean') { p.className = 'done'; p.innerHTML = CHECK; p.append('已清除'); }
  else if (item.state === 'none') p.textContent = '没有隐藏信息';
  else if (item.state === 'error') { p.className = 'bad'; p.textContent = item.why; }
  else {
    const has = Object.keys(LABEL).filter(k => item.info.facts.some(f => f[0] === k)).map(k => LABEL[k][1]);
    p.textContent = has.slice(0, 4).join('、') + (has.length > 4 ? ` 等 ${has.length} 项` : '');
  }
  return p;
}
const remover = item => button('icon', `移除 ${item.file.name}`, CROSS, () => remove(item));
function detail(item, alone) {
  const box = el('div', 'facts'), about = el('div', '', el('h2', '', item.out ? item.out.name : item.file.name));
  const line = el('p');
  line.textContent = [
    item.out ? `${size(item.file.size)} → ${size(item.out.blob.size)}` : size(item.file.size),
    item.out ? (item.out.kept ? '画质不变' : '重新压缩') : item.photo.naturalWidth && `${item.photo.naturalWidth} × ${item.photo.naturalHeight}`
  ].filter(Boolean).join('  ·  ');
  about.append(line);
  const name = el('div', 'name', about);
  if (alone) name.append(remover(item));
  box.append(name);
  if (item.state !== 'ready') { const v = verdict(item); v.classList.add('say'); box.append(v); if (item.fresh) box.classList.add('fresh'); }
  if (item.state === 'ready' || item.state === 'clean') box.append(facts(item));
  return el('article', 'detail', ...(item.dead ? [] : [el('div', 'photo', item.photo)]), box);
}
function row(item) {
  const open = button('open', '', '', () => { picked = !wide.matches && picked === item ? null : item; draw(); });
  open.setAttribute('aria-expanded', picked === item);
  open.append(item.dead ? el('i') : item.thumb, el('span', '', el('b', '', item.file.name), verdict(item)));
  const li = el('li', picked === item ? 'on' : '', el('div', 'row', open, remover(item)));
  if (!wide.matches && picked === item && (item.state === 'ready' || item.state === 'clean')) li.append(facts(item));
  return li;
}
function draw() {
  const ready = inState('ready'), clean = inState('clean');
  if (!items.length) {
    const tray = button('tray', '', PICTURE, choose);
    tray.append(el('span', 'button main', touch ? '选择图片' : '选择或拖入图片'));
    main.replaceChildren(tray);
  } else if (items.length === 1) main.replaceChildren(detail(items[0], true));
  else {
    const count = el('p', 'head', `${items.length} 张图片`, button('', '', '全部移除', () => { items.forEach(drop); items = []; picked = null; draw(); }));
    const list = el('div', '', count, el('ul', 'list', ...items.map(row)));
    if (wide.matches) {
      picked ??= items[0];
      main.replaceChildren(el('div', 'split', list, el('div', 'side', el('p', 'head'), detail(picked))));
    } else main.replaceChildren(list);
  }
  items.forEach(i => i.fresh = false);
  main.inert = !!busy;
  $('bar').hidden = !items.length;
  const saving = !ready.length && clean.length;
  $('bar').className = saving && clean.length > 1 ? 'save' : '';
  $('zip').hidden = !(saving && clean.length > 1);
  $('add').disabled = !!busy;
  go.disabled = !!busy || !(ready.length || clean.length);
  go.textContent = busy ? `正在清除 ${busy} / ${busy + ready.length - 1}`
    : ready.length ? (items.length === 1 ? '清除信息' : `清除 ${ready.length} 张`)
    : clean.length ? (clean.length === 1 ? '保存图片' : `保存 ${clean.length} 张`)
    : '没有可清除的信息';
}

/* ---------- pictures in ---------- */
const choose = () => $('file-input').click();
const drop = item => URL.revokeObjectURL(item.url);
function remove(item) {
  drop(item);
  const at = items.indexOf(item);
  items.splice(at, 1);
  if (picked === item) picked = wide.matches ? items[Math.min(at, items.length - 1)] || null : null;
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
  await Promise.all(fresh.map(async item => {
    const fail = why => { item.state = 'error'; item.why = why; item.dead = true; };
    if (!item.type) return fail('不支持这种格式');
    try { await item.photo.decode(); } catch { return fail('打不开这张图片'); }
    item.info = await Metadata.read(item.file);
    if (item.info.found.size || item.info.broken) item.state = 'ready';
  }));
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
    const left = await Metadata.read(made.blob);
    if (left.found.size) throw new Error('left');
    const dot = item.file.name.lastIndexOf('.'), stem = dot > 0 ? item.file.name.slice(0, dot) : item.file.name;
    const ext = made.blob.type === item.type && dot > 0 ? item.file.name.slice(dot + 1) : EXT[made.blob.type] || 'png';
    item.out = { ...made, name: `${stem}_cleaned.${ext}` };
    item.state = 'clean';
  } catch { item.state = 'error'; item.why = '没能清除，原图没有改动'; }
  item.fresh = true;
}
async function clean() {
  for (const item of inState('ready')) { busy++; draw(); await wash(item); }
  busy = 0;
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
    out.forEach((o, n) => zip.file(out.findIndex(x => x.name === o.name) === n ? o.name : `${n + 1}_${o.name}`, o.blob));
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
try { const t = localStorage.getItem('theme'); if (t) root.dataset.theme = t; } catch {}
$('theme-toggle').onclick = () => {
  const now = root.dataset.theme || (dark.matches ? 'dark' : 'light'), next = now === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  try { localStorage.setItem('theme', next); } catch {}
};
wide.addEventListener('change', draw);
draw();
})();
