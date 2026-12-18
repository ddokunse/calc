let file, job = 0; const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto';
const wait = (ok, ms) => new Promise((y, n) => { const t = setTimeout(() => end(n, new Error('slow')), ms), g = () => end(y), b = () => end(n, new Error('video'));
  function end(f, x) { clearTimeout(t); v.removeEventListener(ok, g); v.removeEventListener('error', b); f(x); } v.addEventListener(ok, g); v.addEventListener('error', b); });
const clock = s => [s / 3600, s / 60 % 60, s % 60].map(x => String(Math.floor(x)).padStart(2, '0')).join('-') + '-' + String(Math.round(s % 1 * 1000)).padStart(3, '0').slice(0, 3);
function times(len) {
  if ($('#mode').value === 'list') return [...new Set($('#at').value.split(/[,\n]+/).map(x => x.trim()).filter(Boolean).map(x => x.split(':').reduce((a, b) => a * 60 + +b, 0)))].filter(t => t >= 0 && t <= len).sort((a, b) => a - b);
  const step = Math.max(.1, +$('#step').value || 5), o = []; for (let i = 0; i * step < len && o.length <= 500; i++) o.push(i * step); return o;
}
async function go() {
  if (!file) return; const me = ++job; reset(); say(T.load);
  const url = URL.createObjectURL(file), old = v.src; if (old) URL.revokeObjectURL(old);
  try {
    const ready = wait('loadeddata', 30000); v.src = url; await ready; if (me !== job) return;
    if (!v.videoWidth) throw new Error('video');
    if (!isFinite(v.duration)) { const k = wait('durationchange', 10000); v.currentTime = 1e7; await k; }
    let list = times(v.duration); if (!list.length) return say(T.notime, 1);
    const cut = list.length > 500; list = list.slice(0, 500);
    const type = $('#fmt').value, c = canvas(v.videoWidth, v.videoHeight), g = c.getContext('2d');
    for (const [i, t] of list.entries()) {
      say(`${T.work} ${i + 1}/${list.length}`); const at = Math.min(t, Math.max(0, v.duration - .05));
      if (Math.abs(v.currentTime - at) > .001) { const k = wait('seeked', 20000); v.currentTime = at; await k; }
      if (me !== job) return; g.drawImage(v, 0, 0);
      const b = await toBlob(c, type, .92); if (me !== job) return;
      card(`${stem(file.name)}-${clock(t)}.${type === 'image/png' ? 'png' : 'jpg'}`, b, `${t.toFixed(2)}s · ${c.width}×${c.height} · ${size(b.size)}`);
    }
    say(T.end(done.length) + (cut ? ' ' + T.cut : ''));
  } catch (e) { if (me === job) say(T.bad, 1); }
}
pick(f => { file = f[0]; go(); }); $('#run').onclick = go;
$('#mode').onchange = () => { const l = $('#mode').value === 'list'; $('#atbox').hidden = !l; $('#stepbox').hidden = l; };
