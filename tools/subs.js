let files = [], job = 0;
/* Bytes -> text. UTF-8 and UTF-16 are detected; anything else uses the chosen old encoding. */
function decode(buf, enc) {
  const b = new Uint8Array(buf);
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder('utf-16le').decode(b);
  if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder('utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder(enc).decode(b); }
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', lrm: '', rlm: '' };
const entities = s => s.replace(/&(?:#(\d+)|#x([\da-f]+)|([a-z]+));/gi, (m, d, x, n) => d || x ? (c => c > 0 && c < 0x110000 ? String.fromCodePoint(c) : m)(d ? +d : parseInt(x, 16)) : ENT[n.toLowerCase()] ?? m);
/* Italic, bold and underline are kept as \uE000i\uE001 and so on. Other known tags go, and a plain "<3" stays. */
const tags = s => s.replace(/<(\/?)([ibu])(?:[.\s][^>]*)?>/gi, (m, a, t) => `\uE000${a}${t.toLowerCase()}\uE001`)
  .replace(/<\/?(?:font|c|v|lang|ruby|rt|span|p|div|center|strong|em)(?:[.\s][^>]*)?>/gi, '').replace(/<(?:\d+:)?\d+:\d+\.\d+>/g, '').replace(/\{\\[^}]*\}/g, '');
const tidy = s => s.split('\n').map(x => x.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
const empty = s => !s.replace(/\uE000[^\uE001]*\uE001/g, '').trim();
const STAMP = '(?:(\\d+):)?(\\d{1,2}):(\\d{1,2})(?:[.,](\\d{1,3}))?', LINE = new RegExp(`^\\s*${STAMP}\\s*-->\\s*${STAMP}`);
const ms = (h, m, s, f) => ((+h || 0) * 3600 + +m * 60 + +s) * 1000 + +(f || '0').padEnd(3, '0');
function parseCues(text) {
  const vtt = /^\s*WEBVTT/.test(text), L = text.split('\n'), at = [];
  L.forEach((x, i) => { const m = x.match(LINE); if (m) at.push([i, ms(...m.slice(1, 5)), ms(...m.slice(5, 9))]); });
  return at.map(([i, a, b], k) => {
    let body = L.slice(i + 1, k + 1 < at.length ? at[k + 1][0] : L.length);
    if (vtt) { const e = body.findIndex(x => !x.trim()); if (e >= 0) body = body.slice(0, e); }
    else if (k + 1 < at.length && /^\s*\d+\s*$/.test(body.at(-1) ?? '')) body.pop();
    const s = tags(body.join('\n')); return { a, b, s: tidy(vtt ? entities(s) : s) };
  }).filter(c => !empty(c.s));
}
/* SAMI: every <SYNC> starts a line that lasts until the next one in the same language. */
function parseSmi(text) {
  const by = new Map(), seen = [...text.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<sync\b[^>]*?start\s*=\s*["']?(-?\d+)[^>]*>([\s\S]*?)(?=<sync\b|<\/body|<\/sami|$)/gi)];
  for (const [, t, inner] of seen) {
    const p = inner.split(/(?=<p\b)/i).filter((x, i, a) => a.length === 1 || /^<p\b/i.test(x));
    for (const x of p) {
      const cls = (x.match(/^\s*<p\b[^>]*?class\s*=\s*["']?([\w-]+)/i) || [])[1]?.toUpperCase() || '';
      const s = tidy(entities(tags(x.replace(/[\r\n]+/g, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/?(?:sync|p)\b[^>]*>/gi, ''))));
      if (!by.has(cls)) by.set(cls, []); by.get(cls).push({ a: +t, s });
    }
  }
  return [...by].map(([cls, c]) => {
    c.sort((x, y) => x.a - y.a);
    return [cls, c.map((x, i) => ({ ...x, b: c[i + 1]?.a ?? x.a + 3000 })).filter(x => !empty(x.s) && x.b > x.a)];
  }).filter(([, c]) => c.length);
}
const pad = (n, k = 2) => String(n).padStart(k, '0');
const stamp = (t, dot) => `${pad(Math.floor(t / 36e5))}:${pad(Math.floor(t / 6e4) % 60)}:${pad(Math.floor(t / 1e3) % 60)}${dot}${pad(t % 1e3, 3)}`;
const back = s => s.replace(/\uE000/g, '<').replace(/\uE001/g, '>');
const WRITE = {
  srt: c => c.map((x, i) => `${i + 1}\n${stamp(x.a, ',')} --> ${stamp(x.b, ',')}\n${back(x.s)}\n`).join('\n'),
  vtt: c => 'WEBVTT\n\n' + c.map(x => `${stamp(x.a, '.')} --> ${stamp(x.b, '.')}\n${back(x.s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))}\n`).join('\n'),
  txt: c => c.map(x => x.s.replace(/\uE000[^\uE001]*\uE001/g, '')).join('\n') + '\n'
};
/* Stretch first, then move. Lines that end before the video starts are left out. */
const retime = (c, rate, move) => c.map(x => ({ ...x, a: Math.max(0, Math.round(x.a * rate + move)), b: Math.round(x.b * rate + move) })).filter(x => x.b > 0);
async function go() {
  if (!files.length) return say(T.none, 1);
  const me = ++job, fmt = $('#fmt').value, sec = Math.abs(+$('#move').value || 0), move = sec * 1000 * +$('#dir').value, rate = +$('#rate').value; reset(); say(T.work);
  let n = 0, cut = 0, bad = 0;
  for (const f of files) {
    const text = decode(await f.arrayBuffer(), $('#enc').value).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n'); if (me !== job) return;
    const sets = /<sync\b/i.test(text) ? parseSmi(text) : [['', parseCues(text)]].filter(x => x[1].length);
    if (!sets.length) { bad++; continue; }
    for (const [cls, c] of sets) {
      const r = retime(c, rate, move); cut += c.length - r.length; n += r.length; if (!r.length) continue;
      const name = stem(f.name) + (sets.length > 1 && cls ? '.' + cls : '') + (f.name.toLowerCase().endsWith('.' + fmt) ? '-new' : '') + '.' + fmt, b = new Blob([WRITE[fmt](r)], { type: fmt === 'vtt' ? 'text/vtt' : 'text/plain' });
      card(name, b, `${T.lines(r.length)} · ${r[0].s.replace(/\uE000[^\uE001]*\uE001/g, '').replace(/\n/g, ' ').slice(0, 60)}`);
    }
  }
  say([n || !bad ? T.end(n) : '', cut ? T.cut(cut) : '', bad ? T.bad(bad) : ''].filter(Boolean).join(' '), bad);
}
pick(f => { files = f; go(); }); $('#run').onclick = go;
