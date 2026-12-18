let files = [], job = 0;
async function shrink(src, w, h, type, q, limit) {
  let c, b;
  const draw = () => { c = canvas(w, h); const g = c.getContext('2d'); if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); } g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h); };
  draw(); b = await toBlob(c, type, q);
  if (b.type !== type) throw new Error('format');
  while (limit && b.size > limit) {
    if (type !== 'image/png') {
      let lo = .3, hi = q, best = null;
      for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2, t = await toBlob(c, type, m); if (t.size <= limit) { best = t; lo = m; } else { hi = m; b = t; } }
      if (best) return [best, w, h];
    }
    if (Math.min(w, h) < 32) throw new Error('small');
    const k = Math.max(.5, Math.min(.9, Math.sqrt(limit / b.size))); w = Math.max(1, Math.round(w * k)); h = Math.max(1, Math.round(h * k));
    draw(); b = await toBlob(c, type, Math.min(q, .75));
  }
  return [b, w, h];
}
/* Reads an image. iPhone HEIC photos need an extra reader in most browsers (heic-to / libheif, LGPL-3.0). */
let heic;
async function open(f) {
  try { return await createImageBitmap(f); } catch (e) {
    const h = new TextDecoder('latin1').decode(await f.slice(4, 12).arrayBuffer());
    if (!/^ftyp(hei|hev|mif1|msf1)/.test(h)) throw e;
    say(T.heic); heic ||= import('https://cdn.jsdelivr.net/npm/heic-to@1.6.7/dist/csp/heic-to.js').catch(x => { heic = null; throw x; });
    return createImageBitmap(await (await heic).heicTo({ blob: f, type: 'image/jpeg', quality: .97 }));
  }
}
async function go() {
  if (!files.length) return; const me = ++job; reset();
  const type = $('#fmt').value, q = $('#q').value / 100, max = +$('#mw').value || 0, kb = +$('#kb').value || 0; let bad = 0, a = 0, z = 0;
  for (const [i, f] of files.entries()) {
    say(T.work + ` ${i + 1}/${files.length}`);
    try {
      const im = await open(f);
      if (im.width * im.height > 8e7) throw new Error('big');
      const k = max ? Math.min(1, max / Math.max(im.width, im.height)) : 1;
      const [b, w, h] = await shrink(im, Math.max(1, Math.round(im.width * k)), Math.max(1, Math.round(im.height * k)), type, q, kb * 1000); im.close();
      if (me !== job) return;
      a += f.size; z += b.size; const pct = Math.round(100 * (1 - b.size / f.size));
      card(stem(f.name) + '.' + { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' }[type], b, `${size(f.size)} → ${size(b.size)} (${pct >= 0 ? '-' : '+'}${Math.abs(pct)}%) · ${w}×${h}`);
    } catch (e) { if (me !== job) return; if (e.message === 'format') return say(T.nofmt, 1); bad++; }
  }
  say(T.end(done.length, size(a), size(z)) + (bad ? ' ' + T.bad(bad) : ''), !done.length);
}
pick(f => { files = f; go(); }); $('#run').onclick = go;
$('#q').oninput = () => $('#qv').textContent = $('#q').value;
