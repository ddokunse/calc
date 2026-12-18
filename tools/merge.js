let files = [], job = 0, lib;
const load = () => lib ||= import('https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.esm.min.js').catch(e => { lib = null; throw e; });
function list() {
  $('#list').innerHTML = files.map((f, i) => `<div class="item"><div><b>${i + 1}. ${esc(f.name)}</b><small>${size(f.size)}</small></div><button type="button" data-up="${i}" aria-label="${T.up}"${i ? '' : ' disabled'}>↑</button><button type="button" data-del="${i}" aria-label="${T.del}">×</button></div>`).join('');
}
$('#list').onclick = e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.up) { const i = +b.dataset.up;[files[i - 1], files[i]] = [files[i], files[i - 1]]; } else files.splice(+b.dataset.del, 1);
  job++; reset(); say(''); list();
};
/* "1-3, 5" -> [0,1,2,4]; null when a part is wrong. */
function parse(s, n) {
  const o = [];
  for (const p of s.split(',').map(x => x.trim()).filter(Boolean)) {
    const m = p.match(/^(\d+)(?:\s*-\s*(\d+))?$/); if (!m) return null;
    const a = +m[1], b = +(m[2] || a); if (a < 1 || b < a || b > n) return null;
    for (let i = a; i <= b; i++) o.push(i - 1);
  }
  return o.length ? o : null;
}
async function go() {
  if (!files.length) return say(T.none, 1);
  const me = ++job, join = $('#mode').value === 'merge'; reset();
  if (join && files.length < 2) return say(T.two, 1);
  say(T.load); let P; try { P = (await load()).PDFDocument; } catch { return say(T.noload, 1); }
  let at = '';
  const out = async (src, pages) => { const d = await P.create(); (await d.copyPages(src, pages)).forEach(p => d.addPage(p)); return d; };
  const blob = async d => new Blob([await d.save()], { type: 'application/pdf' });
  try {
    const all = join && await P.create(); let n = 0;
    for (const f of files) {
      at = f.name; say(`${T.work} ${f.name}`);
      const s = await P.load(await f.arrayBuffer()); if (me !== job) return;
      if (join) { (await all.copyPages(s, s.getPageIndices())).forEach(p => all.addPage(p)); n += s.getPageCount(); continue; }
      const want = $('#pages').value.trim(), count = s.getPageCount();
      if (want) {
        const p = parse(want, count); if (!p) return say(T.range(f.name, count), 1);
        const b = await blob(await out(s, p)); if (me !== job) return; card(`${stem(f.name)}-${want.replace(/\s+/g, '').replace(/,/g, '_')}.pdf`, b, `${T.pages(p.length)} · ${size(b.size)}`); n += p.length;
      } else for (let i = 0; i < count; i++) { const b = await blob(await out(s, [i])); if (me !== job) return; card(`${stem(f.name)}-${String(i + 1).padStart(3, '0')}.pdf`, b, size(b.size)); n++; }
    }
    if (join) { const b = await blob(all); if (me !== job) return; card(T.merged, b, `${T.pages(n)} · ${size(b.size)}`); }
    say(T.end(n));
  } catch (e) { if (me === job) { reset(); say(T.bad(at), 1); } }
}
pick(f => { files = files.concat(f); job++; reset(); say(''); list(); }); $('#run').onclick = go;
$('#mode').onchange = () => { $('#pagebox').hidden = $('#mode').value === 'merge'; $('#run').textContent = $('#mode').value === 'merge' ? T.join : T.split; };
