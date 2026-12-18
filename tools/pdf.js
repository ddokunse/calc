const CDN = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/';
let lib, files = [], job = 0;
const load = () => lib ||= import(CDN + 'build/pdf.min.mjs').then(m => (m.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([`import "${CDN}build/pdf.worker.min.mjs"`], { type: 'text/javascript' })), m)).catch(e => { lib = null; throw e; });
async function go() {
  if (!files.length) return; const me = ++job; reset(); $('#text').value = ''; $('#textbox').hidden = true;
  const asText = $('#mode').value === 'text'; let all = '', bad = 0, blank = 0, pages = 0;
  say(T.load); let P; try { P = await load(); } catch { return say(T.noload, 1); }
  for (const f of files) {
    let task;
    try {
      task = P.getDocument({ data: await f.arrayBuffer(), cMapUrl: CDN + 'cmaps/', cMapPacked: true, standardFontDataUrl: CDN + 'standard_fonts/', isEvalSupported: false });
      const d = await task.promise; let out = '';
      for (let n = 1; n <= d.numPages; n++) {
        if (me !== job) return; say(`${T.work} ${f.name} ${n}/${d.numPages}`); const p = await d.getPage(n); pages++;
        if (asText) {
          const t = (await p.getTextContent()).items.map(x => x.str + (x.hasEOL ? '\n' : '')).join('').trim(); if (!t) blank++;
          out += (n > 1 ? '\n\n' : '') + t;
        } else {
          const v = p.getViewport({ scale: 2 }), k = Math.min(1, 5000 / Math.max(v.width, v.height)), w = p.getViewport({ scale: 2 * k }), c = canvas(Math.ceil(w.width), Math.ceil(w.height));
          await p.render({ canvasContext: c.getContext('2d'), viewport: w, background: '#fff' }).promise;
          const b = await toBlob(c, 'image/jpeg', .9); card(`${stem(f.name)}-${String(n).padStart(3, '0')}.jpg`, b, `${c.width}×${c.height} · ${size(b.size)}`);
        }
        p.cleanup();
      }
      if (asText && out.trim()) { all += (all ? '\n\n' : '') + (files.length > 1 ? `== ${f.name} ==\n` : '') + out; card(stem(f.name) + '.txt', new Blob(['\ufeff' + out], { type: 'text/plain' }), T.chars(out.length)); }
    } catch (e) { if (me !== job) return; bad++; if (e.name === 'PasswordException') { say(T.pass, 1); if (files.length === 1) return; } }
    finally { task && task.destroy(); }
  }
  if (all) { $('#text').value = all; $('#textbox').hidden = false; }
  say([pages ? T.end(pages) : '', bad ? T.bad(bad) : '', blank ? T.blank(blank) : ''].filter(Boolean).join(' '), !done.length);
}
pick(f => { files = f; go(); }); $('#run').onclick = go;
$('#copy').onclick = async () => { try { await navigator.clipboard.writeText($('#text').value); } catch { $('#text').select(); document.execCommand('copy'); } say(T.copied); };
