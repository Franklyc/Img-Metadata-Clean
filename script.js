(() => {
const $ = id => document.getElementById(id);
const root = document.documentElement, prints = $('prints'), go = $('process-files');
const CROSS = '<svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg>';
let items = [], phase = 'sample', results = [], alertTimer;

const size = n => n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(0) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
function say(text) {
  $('alerts').textContent = text;
  $('alerts').classList.add('on');
  clearTimeout(alertTimer);
  alertTimer = setTimeout(() => $('alerts').classList.remove('on'), 3200);
}
function light(on, flash) {
  if (flash && on && !root.classList.contains('lit')) {
    const f = $('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
  }
  root.classList.toggle('lit', on);
  $('theme-toggle').setAttribute('aria-pressed', on);
  document.querySelector('meta[name=theme-color]').content = on ? '#ffffff' : '#b9150c';
}
$('theme-toggle').onclick = () => light(!root.classList.contains('lit'), true);

/* ---------- prints ---------- */
function print(shot, lines) {
  const fig = document.createElement('figure');
  fig.className = 'print' + (lines.length ? lines[0].length > 34 ? ' long' : '' : ' none');
  const box = document.createElement('div');
  box.className = 'shot'; box.append(shot);
  const wash = document.createElement('div'); wash.className = 'wash';
  const list = document.createElement('ul');
  list.className = 'tells';
  lines.slice(0, 9).forEach((line, i) => {
    const li = document.createElement('li');
    li.style.setProperty('--i', i);
    li.textContent = line.length > 180 ? line.slice(0, 180) + '…' : line;
    list.append(li);
  });
  fig.append(box, wash, list, document.createElement('figcaption'));
  return fig;
}
function layout() {
  prints.classList.toggle('one', prints.children.length === 1);
  go.disabled = phase === 'files' && !items.length;
}
function sample() {
  phase = 'sample';
  const fig = print($('sample').content.firstElementChild.cloneNode(true), [
    '36.09540°N 75.70170°W', '2025:04:12 17:48:03', 'Apple iPhone 15 Pro', 'iPhone 15 Pro back camera 6.86mm f/1.78', '6.9mm f/1.8 1/1250s ISO 64', 'S/N F2LXK0Q1PN', 'IPTC 412 B'
  ]);
  prints.replaceChildren(fig);
  layout();
}

async function handleFiles(list) {
  const ok = /\.(png|jpe?g|bmp|webp)$/i;
  if (phase !== 'files') { items.forEach(i => URL.revokeObjectURL(i.url)); items = []; results = []; }
  let skipped = 0;
  const fresh = [];
  for (const file of list) {
    if (!ok.test(file.name) || items.concat(fresh).some(i => i.file.name === file.name && i.file.size === file.size)) { skipped++; continue; }
    fresh.push({ file, url: URL.createObjectURL(file) });
  }
  if (skipped) say(`${skipped} 个文件格式不支持或重复，已跳过`);
  if (!fresh.length) return;
  if (phase !== 'files') { prints.replaceChildren(); phase = 'files'; go.textContent = '清除'; light(false); }
  for (const item of fresh) {
    item.info = await Metadata.read(item.file);
    const img = new Image();
    img.src = item.url; img.alt = item.file.name;
    item.fig = print(img, item.info.lines);
    const x = document.createElement('button');
    x.type = 'button'; x.className = 'remove'; x.innerHTML = CROSS; x.setAttribute('aria-label', `移除 ${item.file.name}`);
    x.onclick = () => {
      URL.revokeObjectURL(item.url);
      items = items.filter(i => i !== item); item.fig.remove();
      items.length ? layout() : sample();
    };
    item.fig.append(x);
    items.push(item);
    prints.append(item.fig);
    layout();
  }
}

/* ---------- cleaning ---------- */
const typeOf = file => file.type || { png: 'image/png', bmp: 'image/bmp', webp: 'image/webp' }[file.name.split('.').pop().toLowerCase()] || 'image/jpeg';
async function viaCanvas(item, type) {
  const img = new Image();
  img.src = item.url;
  await img.decode();
  const c = document.createElement('canvas');
  c.width = img.naturalWidth; c.height = img.naturalHeight;
  c.getContext('2d').drawImage(img, 0, 0);
  const lossless = type === 'image/png' || type === 'image/bmp';
  const blob = await new Promise(r => c.toBlob(r, type, lossless ? 1 : .92));
  if (!blob) throw new Error('无法导出');
  return { blob, method: lossless ? '无损' : '重编码' };
}
async function processImage(item) {
  const type = typeOf(item.file);
  let made;
  // A turned JPEG relies on its EXIF to stand upright, so it is redrawn instead of cut.
  if (type === 'image/jpeg' && item.info.orientation === 1) {
    try { made = { blob: await Metadata.stripJpeg(item.file), method: '无损' }; } catch { /* fall through */ }
  }
  if (type === 'image/png') {
    try { made = { blob: await Metadata.stripPng(item.file), method: '无损' }; } catch { /* fall through */ }
  }
  made ??= await viaCanvas(item, type);
  const left = await Metadata.read(made.blob);
  return { ...made, left: [...left.found] };
}
function save() {
  if (!results.length) return;
  if ($('zip-download-toggle').checked && typeof JSZip !== 'undefined') {
    const zip = new JSZip();
    results.forEach(r => zip.file(r.name, r.blob));
    zip.generateAsync({ type: 'blob' }).then(z => saveAs(z, 'cleaned_images.zip'));
  } else results.forEach((r, i) => setTimeout(() => saveAs(r.blob, r.name), i * 300));
}
const wait = ms => new Promise(r => setTimeout(r, ms));
const extOf = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/bmp': 'bmp' };

async function clean() {
  if (phase === 'done') return save();
  if (phase === 'washed') { light(false); sample(); go.textContent = '清除'; return; }
  if (phase === 'sample') {
    prints.firstChild.classList.add('gone');
    await wait(620);
    light(true, true);
    phase = 'washed'; go.textContent = '↺';
    return;
  }
  phase = 'busy';
  prints.classList.add('busy');
  go.disabled = $('select-files').disabled = true;
  results = [];
  let failed = 0;
  for (const [n, item] of items.entries()) {
    go.textContent = `${n + 1} / ${items.length}`;
    item.fig.classList.add('working');
    const cap = item.fig.querySelector('figcaption');
    try {
      const r = await processImage(item);
      const dot = item.file.name.lastIndexOf('.');
      // The browser may hand back another format than the one asked for (BMP comes back as PNG)
      const same = r.blob.type === typeOf(item.file);
      const name = `${item.file.name.slice(0, dot)}_cleaned.${same ? item.file.name.slice(dot + 1) : extOf[r.blob.type] || 'png'}`;
      results.push({ blob: r.blob, name });
      cap.textContent = `${name}  ${r.method}  ${size(item.file.size)} → ${size(r.blob.size)}` + (r.left.length ? `  残留 ${r.left.join(' ')}` : '');
      item.fig.classList.add('gone');
      if (r.left.length) item.fig.classList.add('error');
    } catch (e) {
      failed++;
      item.fig.classList.add('error');
      cap.textContent = `${item.file.name}  失败  ${e.message || ''}`;
    }
    await wait(180);
  }
  await wait(500);
  light(true, true);
  items.forEach(i => { i.fig.classList.remove('working'); i.fig.classList.add('done'); });
  prints.classList.remove('busy');
  $('select-files').disabled = false;
  phase = 'done';
  go.textContent = '下载';
  go.disabled = !results.length;
  if (failed) say(`${failed} 个文件处理失败`);
  prints.querySelectorAll('.remove').forEach(x => x.remove());
  save();
}
go.onclick = clean;

/* ---------- getting files in: button, drop anywhere, paste ---------- */
$('select-files').onclick = () => $('file-input').click();
$('file-input').onchange = e => { handleFiles([...e.target.files]); e.target.value = ''; };
let depth = 0;
addEventListener('dragenter', e => { e.preventDefault(); depth++; document.body.classList.add('drag'); });
addEventListener('dragleave', () => { if (--depth <= 0) document.body.classList.remove('drag'); });
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); depth = 0; document.body.classList.remove('drag'); if (phase !== 'busy') handleFiles([...e.dataTransfer.files]); });
addEventListener('paste', e => { if (e.clipboardData.files.length && phase !== 'busy') handleFiles([...e.clipboardData.files]); });

sample();
})();
