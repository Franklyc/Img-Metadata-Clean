/* Preview only: the switch, and photos to try it with. */
{
  const root = document.documentElement, tabs = document.querySelectorAll('#looks button');
  const show = () => tabs.forEach(b => b.setAttribute('aria-pressed', b.dataset.name === root.dataset.look));
  tabs.forEach(b => b.onclick = () => { wear(b.dataset.name); setLook(b.dataset.name); show(); scrollTo(0, 0); try { localStorage.setItem('look', b.dataset.name); } catch {} });
  show();
  // Photos: danielbuechele and vultilion on Flickr, CC BY 2.0. The information in them is made up.
  window.samples = async names => {
    const d = new DataTransfer(), i = document.getElementById('file-input');
    for (const n of names) { const b = await (await fetch('check/' + n)).blob(); d.items.add(new File([b], n, { type: /heic/i.test(n) ? '' : b.type, lastModified: 1 })); }
    i.files = d.files; i.dispatchEvent(new Event('change'));
  };
  document.getElementById('sample').onclick = () => {
    const d = new DataTransfer(), i = document.getElementById('file-input');
    d.items.add(new File([Uint8Array.from(atob(SAMPLE), c => c.charCodeAt(0))], 'IMG_4127.JPG', { type: 'image/jpeg', lastModified: 1 }));
    i.files = d.files; i.dispatchEvent(new Event('change'));
  };
  const q = new URLSearchParams(location.search).get('files');
  if (q) samples(q.split(','));
  if (q && /clear/.test(location.search)) setTimeout(() => document.getElementById('go').click(), 1800);
}
