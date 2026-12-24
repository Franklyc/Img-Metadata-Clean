/* Preview only: which of the three looks is on. */
window.wear = name => { for (const l of document.querySelectorAll('link[data-for]')) l.media = l.dataset.for === name ? 'all' : 'not all'; };
{
  const q = new URLSearchParams(location.search);
  let name = q.get('look');
  try { name ||= localStorage.getItem('look'); } catch {}
  if (!['photo', 'meter', 'page'].includes(name)) name = 'photo';
  document.documentElement.dataset.look = name;
  if (q.has('bare')) document.documentElement.classList.add('bare-page');
  if (q.has('theme')) try { q.get('theme') ? localStorage.setItem('theme', q.get('theme')) : localStorage.removeItem('theme'); } catch {}
  wear(name);
}
