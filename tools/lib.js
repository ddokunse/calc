/* Shared helpers. Files are handled in the browser and are never uploaded. */
const $ = s => document.querySelector(s), T = window.TXT;
const size = n => n < 1e6 ? (n / 1e3).toFixed(n < 1e4 ? 1 : 0) + ' KB' : (n / 1e6).toFixed(1) + ' MB';
const stem = n => n.replace(/\.[^.]*$/, '');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const say = (m, bad) => { const e = $('#msg'); e.textContent = m; e.className = bad ? 'bad' : ''; };
function save(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function pick(onFiles) {
  const d = $('#drop'), f = $('#file');
  f.onchange = () => { if (f.files.length) onFiles([...f.files]); f.value = ''; };
  ['dragover', 'dragleave', 'drop'].forEach(k => d.addEventListener(k, e => { e.preventDefault(); d.classList.toggle('over', k === 'dragover'); }));
  d.addEventListener('drop', e => e.dataTransfer.files.length && onFiles([...e.dataTransfer.files]));
}
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
/* Makes a plain (uncompressed) ZIP from [{name, blob}]. */
async function zip(files) {
  const parts = [], dir = [], used = {}; let at = 0;
  for (const { name, blob } of files) {
    const k = used[name] = (used[name] || 0) + 1;
    const nm = new TextEncoder().encode(k > 1 ? name.replace(/(\.[^.]*)?$/, `-${k}$1`) : name), b = new Uint8Array(await blob.arrayBuffer());
    let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); c = (c ^ -1) >>> 0;
    const head = central => { const v = new DataView(new ArrayBuffer(central ? 46 : 30)), o = central ? 2 : 0;
      v.setUint32(0, central ? 0x02014b50 : 0x04034b50, true); if (central) v.setUint16(4, 20, true);
      v.setUint16(4 + o, 20, true); v.setUint16(6 + o, 0x800, true); v.setUint16(12 + o, 33, true); v.setUint32(14 + o, c, true);
      v.setUint32(18 + o, b.length, true); v.setUint32(22 + o, b.length, true); v.setUint16(26 + o, nm.length, true);
      if (central) v.setUint32(42, at, true); return v.buffer; };
    dir.push(head(true), nm); parts.push(head(false), nm, b); at += 30 + nm.length + b.length;
  }
  const n = files.length, dl = dir.reduce((s, x) => s + x.byteLength, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, n, true); e.setUint16(10, n, true); e.setUint32(12, dl, true); e.setUint32(16, at, true);
  return new Blob([...parts, ...dir, e.buffer], { type: 'application/zip' });
}
const toBlob = (c, type, q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('encode')), type, q));
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
/* A list of results with previews and one button for everything. */
let done = [];
function reset() { done.forEach(x => x.url && URL.revokeObjectURL(x.url)); done = []; $('#out').innerHTML = ''; $('#all').hidden = true; }
function card(name, blob, info) {
  const x = { name, blob, url: URL.createObjectURL(blob) }; done.push(x);
  const e = document.createElement('div'); e.className = 'item';
  e.innerHTML = `${blob.type.startsWith('image/') ? `<img alt="" src="${x.url}">` : ''}<div><b>${esc(name)}</b><small>${esc(info)}</small></div><button type="button">${T.save}</button>`;
  e.querySelector('button').onclick = () => save(blob, name); $('#out').append(e);
  $('#all').hidden = done.length < 2;
}
window.addEventListener('DOMContentLoaded', () => { $('#all').onclick = async () => { $('#all').disabled = true; try { save(await zip(done), T.zip); } finally { $('#all').disabled = false; } }; });
