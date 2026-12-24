/* The tool itself. How it looks lives in LOOKS (one entry per style). */
const LOOKS = {};
const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat().filter(k => k != null && k !== false)); return e; };
const svg = (html, cls = '', box = '0 0 24 24') => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${box}" class="${cls}" aria-hidden="true">${html}</svg>`; return t.content.firstChild; };
const button = (cls, label, act, ...kids) => { const b = el('button', cls, ...kids); b.type = 'button'; if (label) b.setAttribute('aria-label', label); b.onclick = act; return b; };
const ICON = { cross: '<path d="M7 7l10 10M17 7L7 17"/>', check: '<path pathLength="1" d="M5 12.8l4.6 4.4L19 7.2"/>', plus: '<path d="M12 5v14M5 12h14"/>', half: '<circle cx="12" cy="12" r="8"/><path class="fill" d="M12 4a8 8 0 0 1 0 16z"/>' };
const still = matchMedia('(prefers-reduced-motion:reduce)');
const wait = ms => new Promise(r => setTimeout(r, still.matches ? 0 : ms));
const ease = t => 1 - (1 - t) ** 3;
// Calls step(0..1) on every frame
const run = (ms, step, curve = ease) => still.matches ? (step(1), Promise.resolve()) : new Promise(done => {
  const t0 = performance.now(), f = now => { const t = Math.min(1, Math.max(0, (now - t0) / ms)); step(curve(t)); t < 1 ? requestAnimationFrame(f) : done(); };
  requestAnimationFrame(f);
});

/* ---------- where on earth, worked out in the page ---------- */
const Globe = (() => {
  const rad = Math.PI / 180, TAU = Math.PI * 2, dec = v => { let x = 0, y = 0, o = []; for (let i = 0; i < v.length; i += 2) o.push([(x += v[i]) / 10, (y += v[i + 1]) / 10]); return o; };
  const land = WORLD.land.split(';').map(r => dec(r.split(',').map(Number)));
  const net = [];
  for (let a = -180; a < 180; a += 15) { const l = []; for (let b = -75; b <= 75; b += 5) l.push([a, b]); net.push(l); }
  for (let b = -75; b <= 75; b += 15) { const l = []; for (let a = -180; a <= 180; a += 5) l.push([a, b]); net.push(l); }
  function paths(lat0, lon0, R) {
    const s0 = Math.sin(lat0 * rad), c0 = Math.cos(lat0 * rad);
    const at = ([lon, lat]) => {
      const l = (lon - lon0) * rad, s = Math.sin(lat * rad), c = Math.cos(lat * rad), k = Math.cos(l);
      return [c * Math.sin(l), -(c0 * s - s0 * c * k), s0 * s + c0 * c * k];
    };
    let ground = '', lines = '';
    const inside = ring => { const x = lon0 > 0 ? lon0 - 180 : lon0 + 180, y = -lat0; let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if (b > y !== d > y && x < (c - a) * (y - b) / (d - b) + a) odd = !odd; } return odd; };
    for (const ring of land) {
      const p = ring.map(at);
      if (p.every(q => q[2] < 0) && !inside(ring)) continue;
      // What lies behind the horizon is laid out around the disc, so every outline stays closed; the disc then clips it
      let d = '', was = null;
      const put = (r, w) => { d += (d ? 'L' : 'M') + (r * Math.cos(w) * R).toFixed(1) + ' ' + (r * Math.sin(w) * R).toFixed(1); };
      for (const [x, y, z] of p) {
        const n = Math.hypot(x, y), r = z < 0 ? 3 - 2 * n : n, w = Math.atan2(y, x);
        if (was && z < 0 && was[2]) { let t = w - was[1]; t -= Math.round(t / TAU) * TAU; for (let k = Math.ceil(Math.abs(t) / .5), i = 1; i < k; i++) put(was[0] + (r - was[0]) * i / k, was[1] + t * i / k); }
        put(r, w); was = [r, w, z < 0];
      }
      ground += (inside(ring) ? `M${-9 * R} ${-9 * R}H${9 * R}V${9 * R}H${-9 * R}Z` : '') + d + 'Z';
    }
    for (const line of net) {
      let pen = 'M';
      for (const q of line) { const [x, y, z] = at(q); if (z < 0) { pen = 'M'; continue; } lines += pen + (x * R).toFixed(1) + ' ' + (y * R).toFixed(1); pen = 'L'; }
    }
    return { ground, lines };
  }
  const cities = WORLD.cities.split(';').map(c => { const [name, lat, lon] = c.split(','); return { name, lat: +lat, lon: +lon }; });
  function near([lat, lon]) {
    let best = null, far = 50;
    for (const c of cities) {
      const h = Math.sin((c.lat - lat) * rad / 2) ** 2 + Math.cos(lat * rad) * Math.cos(c.lat * rad) * Math.sin((c.lon - lon) * rad / 2) ** 2, km = 12742 * Math.asin(Math.sqrt(h));
      if (km < far) { far = km; best = c.name; }
    }
    return best;
  }
  const dms = (v, pos, neg) => { const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60), s = Math.round(((a - d) * 60 - m) * 600) / 10; return [v < 0 ? neg : pos, `${d}°${String(m).padStart(2, 0)}′${s.toFixed(1).padStart(4, 0)}″`]; };
  return { paths, near, dms };
})();
