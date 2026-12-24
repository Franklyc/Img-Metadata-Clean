/* Only in this preview: saving goes through the viewer, which blocks ordinary downloads. */
{
  const blobs = new Map(), make = URL.createObjectURL.bind(URL), click = HTMLAnchorElement.prototype.click;
  URL.createObjectURL = b => { const u = make(b); blobs.set(u, b); return u; };
  Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true });
  const ready = window.claude?.use ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
  HTMLAnchorElement.prototype.click = function () {
    if (!this.download || !blobs.has(this.href)) return click.call(this);
    const filename = this.download, data = blobs.get(this.href);
    ready.then(d => d ? d.save({ filename, data }) : Promise.reject()).catch(() => { document.getElementById('go').textContent = '预览里不能保存'; });
  };
}
