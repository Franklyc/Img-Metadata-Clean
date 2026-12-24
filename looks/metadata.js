/* Reads what an image file carries, and cuts it out of JPEG, PNG and WebP files without touching the picture. */
const Metadata = (() => {
  const latin = (b, a, z) => { let s = ''; for (let i = a; i < z && i < b.length; i++) s += String.fromCharCode(b[i]); return s; };
  const utf8 = (b, a, z) => new TextDecoder().decode(b.subarray(a, z));
  const clean = s => s.replace(/\0+$/g, '').trim();

  const day = s => { const m = /^(\d{4})\D(\d+)\D(\d+)\D+(\d+):(\d+)/.exec(s || ''); return m ? `${m[1]}年${+m[2]}月${+m[3]}日 ${m[4].padStart(2, 0)}:${m[5]}` : s; };
  const textKeys = { parameters: 'made', prompt: 'made', workflow: 'made', software: 'software', author: 'author', copyright: 'rights', comment: 'note', description: 'note', title: 'note', 'creation time': 'time' };

  function exif(b, at, end, out) {
    const v = new DataView(b.buffer, b.byteOffset + at, end - at);
    const le = v.getUint16(0) === 0x4949;
    const u16 = o => v.getUint16(o, le), u32 = o => v.getUint32(o, le);
    if (u16(2) !== 42) return;
    const size = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
    const ifd = o => {
      const tags = {};
      if (!o || o + 2 > v.byteLength) return tags;
      const n = u16(o);
      for (let i = 0; i < n; i++) {
        const e = o + 2 + i * 12;
        if (e + 12 > v.byteLength) break;
        const type = u16(e + 2), count = u32(e + 4), bytes = (size[type] || 1) * count;
        const p = bytes > 4 ? u32(e + 8) : e + 8;
        if (p + bytes > v.byteLength) continue;
        const one = k => type === 3 ? u16(p + k * 2) : type === 4 ? u32(p + k * 4) : type === 9 ? v.getInt32(p + k * 4, le)
          : type === 5 ? u32(p + k * 8) / u32(p + k * 8 + 4) : type === 10 ? v.getInt32(p + k * 8, le) / v.getInt32(p + k * 8 + 4, le) : v.getUint8(p + k);
        tags[u16(e)] = type === 2 ? clean(utf8(b, at + p, at + p + count)) : count === 1 ? one(0) : Array.from({ length: Math.min(count, 64) }, (_, k) => one(k));
      }
      return tags;
    };
    const main = ifd(u32(4)), sub = ifd(main[0x8769]), gps = ifd(main[0x8825]);
    out.orientation = main[0x112] || 1;
    // Which way up is not private, and the picture needs it
    if (Object.keys(main).some(k => k !== '274')) out.found.add('EXIF');
    const deg = a => Array.isArray(a) ? a[0] + a[1] / 60 + a[2] / 3600 : NaN;
    const lat = deg(gps[2]), lon = deg(gps[4]);
    if (isFinite(lat) && isFinite(lon) && (lat || lon)) out.at = [gps[1] === 'S' ? -lat : lat, gps[3] === 'W' ? -lon : lon], out.facts.push(['place', `${gps[1] === 'S' ? '南纬' : '北纬'} ${lat.toFixed(5)}°，${gps[3] === 'W' ? '西经' : '东经'} ${lon.toFixed(5)}°`]);
    const add = (key, s) => { if (s && typeof s === 'string') out.facts.push([key, s]); };
    add('time', day(sub[0x9003] || main[0x132]));
    const make = main[0x10f] || '', model = main[0x110] || '';
    add('device', model.startsWith(make) ? model : `${make} ${model}`.trim());
    add('lens', sub[0xa434]);
    const num = tag => { const x = +[].concat(sub[tag])[0]; return isFinite(x) && x > 0 ? x : 0; };
    const t = num(0x829a), shot = [
      num(0x920a) && `${+num(0x920a).toFixed(1)}mm`, num(0x829d) && `f/${+num(0x829d).toFixed(1)}`,
      t && (t < 1 ? `1/${Math.round(1 / t)}s` : `${+t.toFixed(1)}s`), num(0x8827) && `ISO ${num(0x8827)}`
    ].filter(Boolean).join('  ');
    if (shot) out.shot = { f: +num(0x829d).toFixed(1), t: t && (t < 1 ? `1/${Math.round(1 / t)}` : `${+t.toFixed(1)}`), iso: num(0x8827), mm: +num(0x920a).toFixed(1) };
    add('shot', shot);
    add('serial', sub[0xa431]); add('software', make === 'Apple' && /^\d/.test(main[0x131]) ? 'iOS ' + main[0x131] : main[0x131]); add('author', main[0x13b]); add('rights', main[0x8298]); add('note', main[0x10e]);
  }
  const block = (out, name, bytes, text) => {
    out.found.add(name);
    out.facts.push(['other', `${name} ${bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB'}`]);
    const by = text && text.match(/<dc:creator>[\s\S]*?<rdf:li[^>]*>([^<]+)/);
    if (by) out.facts.push(['author', by[1]]);
  };

  // Walks JPEG segments up to the end of the picture. Calls visit(marker, start, end) and returns where it stops.
  function walk(b, visit) {
    let p = 2;
    while (p + 2 <= b.length) {
      if (b[p] !== 0xff) throw new Error('bad JPEG');
      const m = b[p + 1];
      if (m === 0xff) { p++; continue; }
      if (m === 0xd9) { visit(m, p, p + 2); return p + 2; }
      let end = p + 2 + (b[p + 2] << 8 | b[p + 3]);
      if (m === 0xda) while (end + 1 < b.length && !(b[end] === 0xff && b[end + 1] !== 0 && b[end + 1] !== 0xff && !(b[end + 1] >= 0xd0 && b[end + 1] <= 0xd7))) end++;
      if (end + 1 >= b.length) { visit(m, p, b.length); return b.length; }
      visit(m, p, end);
      p = end;
    }
    return p;
  }

  async function read(file) {
    const b = new Uint8Array(await file.arrayBuffer());
    const out = { facts: [], found: new Set(), orientation: 1 };
    const tryExif = (a, z) => { try { exif(b, a, z, out); } catch { out.found.add('EXIF'); } };
    try {
      if (b[0] === 0xff && b[1] === 0xd8) {
        const stop = walk(b, (m, a, z) => {
          const head = latin(b, a + 4, a + 40);
          if (m === 0xe1 && head.startsWith('Exif\0')) tryExif(a + 10, z);
          else if (m === 0xe1) block(out, 'XMP', z - a, utf8(b, a, z));
          else if (m === 0xed) block(out, 'IPTC', z - a);
          else if (m === 0xfe) { out.found.add('COM'); out.facts.push(['note', clean(utf8(b, a + 4, z))]); }
          else if (m === 0xe2 && !head.startsWith('ICC_PROFILE')) block(out, 'APP2', z - a);
          else if (m >= 0xe3 && m <= 0xef && m !== 0xee) block(out, 'APP' + (m - 0xe0), z - a);
        });
        if (b.length - stop > 64) block(out, '附加数据', b.length - stop);
      } else if (latin(b, 1, 4) === 'PNG') {
        const v = new DataView(b.buffer);
        for (let p = 8; p + 12 <= b.length;) {
          const n = v.getUint32(p), type = latin(b, p + 4, p + 8), a = p + 8, z = a + n;
          if (type === 'eXIf') tryExif(a, z);
          else if (type === 'tEXt' || type === 'iTXt' || type === 'zTXt') {
            const zero = b.indexOf(0, a), key = latin(b, a, zero);
            if (/xmp/i.test(key)) block(out, 'XMP', n, utf8(b, a, z));
            else {
              out.found.add(key);
              let text = type === 'tEXt' ? utf8(b, zero + 1, z) : '';
              if (type === 'iTXt' && !b[zero + 1]) { let q = zero + 3; q = b.indexOf(0, q) + 1; q = b.indexOf(0, q) + 1; text = utf8(b, q, z); }
              out.facts.push([textKeys[key.toLowerCase()] || 'other', textKeys[key.toLowerCase()] && text ? text : `${key} ${text}`.trim()]);
            }
          } else if (type === 'tIME') { out.found.add('tIME'); out.facts.push(['time', day(`${v.getUint16(a)}:${b[a + 2]}:${b[a + 3]} ${b[a + 4]}:${String(b[a + 5]).padStart(2, 0)}`)]); }
          p = z + 4;
        }
      } else if (latin(b, 0, 4) === 'RIFF' && latin(b, 8, 12) === 'WEBP') {
        const v = new DataView(b.buffer);
        for (let p = 12; p + 8 <= b.length;) {
          const type = latin(b, p, p + 4), n = v.getUint32(p + 4, true), a = p + 8;
          if (type === 'EXIF') tryExif(latin(b, a, a + 4) === 'Exif' ? a + 6 : a, a + n);
          if (type === 'XMP ') block(out, 'XMP', n, utf8(b, a, a + n));
          p = a + n + (n & 1);
        }
      }
    } catch (e) { out.broken = true; }
    return out;
  }

  // Lossless: keep only the segments that draw the picture (JFIF, colour profile, Adobe transform).
  // A turned photo gets a new EXIF block that says which way up it is, and nothing else.
  const upright = o => new Uint8Array([0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, o, 0, 0, 0, 0, 0, 0]);
  async function stripJpeg(file, orientation = 1) {
    const b = new Uint8Array(await file.arrayBuffer());
    if (b[0] !== 0xff || b[1] !== 0xd8) throw new Error('not a JPEG');
    const parts = [b.subarray(0, 2)];
    let turn = orientation > 1 && orientation < 9;
    walk(b, (m, a, z) => {
      if (turn && m !== 0xe0) { parts.push(upright(orientation)); turn = false; }
      const app = m >= 0xe1 && m <= 0xef;
      const icc = m === 0xe2 && latin(b, a + 4, a + 15) === 'ICC_PROFILE';
      if (m !== 0xfe && (!app || icc || m === 0xee)) parts.push(b.subarray(a, z));
    });
    return new Blob(parts, { type: 'image/jpeg' });
  }
  // Lossless as well: a PNG without its text, EXIF and time chunks.
  async function stripPng(file) {
    const b = new Uint8Array(await file.arrayBuffer());
    if (latin(b, 1, 4) !== 'PNG') throw new Error('not a PNG');
    const v = new DataView(b.buffer), parts = [b.subarray(0, 8)];
    for (let p = 8; p + 12 <= b.length;) {
      const type = latin(b, p + 4, p + 8), end = p + 12 + v.getUint32(p);
      if (end > b.length) throw new Error('bad PNG');
      if (!['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME'].includes(type)) parts.push(b.subarray(p, end));
      if (type === 'IEND') break;
      p = end;
    }
    return new Blob(parts, { type: 'image/png' });
  }
  // And a WebP without its EXIF and XMP chunks.
  async function stripWebp(file, orientation = 1) {
    if (orientation > 1) throw new Error('has to be redrawn');
    const b = new Uint8Array(await file.arrayBuffer()).slice();
    if (latin(b, 0, 4) !== 'RIFF' || latin(b, 8, 12) !== 'WEBP') throw new Error('not a WebP');
    const v = new DataView(b.buffer), head = b.subarray(0, 12), parts = [head];
    let length = 4;
    for (let p = 12; p + 8 <= b.length;) {
      const type = latin(b, p, p + 4), n = v.getUint32(p + 4, true), end = p + 8 + n + (n & 1);
      if (p + 8 + n > b.length) throw new Error('bad WebP');
      if (type === 'VP8X') b[p + 8] &= ~0x0c;
      if (type !== 'EXIF' && type !== 'XMP ') { const part = b.subarray(p, end); parts.push(part); length += part.length; }
      p = end;
    }
    v.setUint32(4, length, true);
    return new Blob(parts, { type: 'image/webp' });
  }
  const strip = { 'image/jpeg': stripJpeg, 'image/png': stripPng, 'image/webp': stripWebp };
  return { read, strip };
})();
if (typeof module !== 'undefined') module.exports = Metadata;
