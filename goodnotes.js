// Schreibt .goodnotes-Dateien mit echten Kugelschreiber-Strichen, dazu PDF und ZIP. Läuft komplett im Browser.
// Dokumentaufbau nach goodnotes-codec (https://github.com/Taylor-Nilsen/goodnotes-codec), MIT License:
//   Copyright (c) 2026 Taylor Nilsen. Permission is hereby granted, free of charge, to any person obtaining a copy
//   of this software and associated documentation files (the "Software"), to deal in the Software without restriction,
//   including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
//   copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following
//   conditions: The above copyright notice and this permission notice shall be included in all copies or substantial
//   portions of the Software. THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,
//   INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
//   NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
//   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE
//   SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
(function (root) {
'use strict';
const W = 834.24, H = 1078.825, PT = 11 / 6, VER = 24;
const te = new TextEncoder();
const join = a => { const o = new Uint8Array(a.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
const vi = n => { const o = []; let v = BigInt(n); while (v >= 128n) { o.push(Number(v & 127n) | 128); v >>= 7n; } o.push(Number(v)); return o; };
const num = (size, set, v) => { const b = new Uint8Array(size); new DataView(b.buffer)[set](0, v, true); return b; };
// Nachricht = Liste von [Feld, Typ, Wert]; Typ v=varint, b=Bytes/Text/Nachricht, f=float32, d=float64
function enc(m) {
  const p = [];
  for (const [n, t, v] of m) {
    if (t === 'v') p.push(Uint8Array.from([...vi(n * 8), ...vi(v)]));
    else if (t === 'f') p.push(Uint8Array.from(vi(n * 8 + 5)), num(4, 'setFloat32', v));
    else if (t === 'd') p.push(Uint8Array.from(vi(n * 8 + 1)), num(8, 'setFloat64', v));
    else { const b = typeof v === 'string' ? te.encode(v) : Array.isArray(v) ? enc(v) : v; p.push(Uint8Array.from([...vi(n * 8 + 2), ...vi(b.length)]), b); }
  }
  return join(p);
}
const list = ms => join(ms.flatMap(m => { const b = enc(m); return [Uint8Array.from(vi(b.length)), b]; }));
const r32 = () => crypto.getRandomValues(new Uint32Array(1))[0], r63 = () => (BigInt(r32() >>> 1) << 32n) | BigInt(r32()) || 1n;
const uuid = () => crypto.randomUUID().toUpperCase();
const plus1 = u => { const h = ((BigInt('0x' + u.replace(/-/g, '')) + 1n) & ((1n << 128n) - 1n)).toString(16).toUpperCase().padStart(32, '0'); return [h.slice(0, 8), h.slice(8, 12), h.slice(12, 16), h.slice(16, 20), h.slice(20)].join('-'); };
const stamp = (c = 1) => c ? [[1, 'v', c], [2, 'v', r32()]] : [[2, 'v', r32()]];
const lww = (t, v, c = 1) => [[1, t, v], [2, 'b', stamp(c)]];
const point = (x, y) => [[1, 'f', x], [2, 'f', y]];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);
const color = c => c.map((v, i) => [i + 1, 'f', v]).filter(f => f[2]);

function blob(body) { // bv41-Rahmen, LZ4-Blöcke nur mit Literalen
  const p = [];
  for (let i = 0; i < body.length; i += 32768) {
    const c = body.subarray(i, i + 32768), n = c.length, h = [];
    if (n < 15) h.push(n << 4); else { h.push(240); let r = n - 15; while (r >= 255) { h.push(255); r -= 255; } h.push(r); }
    p.push(te.encode('bv41'), num(4, 'setUint32', n), num(4, 'setUint32', n + h.length), Uint8Array.from(h), c);
  }
  p.push(te.encode('bv4$')); return join(p);
}
function geometry(p, width) { // Kugelschreiber: Version, Breite, Befehle, Startpunkt, Kurven
  const { a, q } = root.Schrift.kurve(p), sig = te.encode('vuA(v)A(S(uu))A(S(uuuu))vA(f)\0');
  const b = new Uint8Array(8 + sig.length + 6 + 4 + 2 * (q.length + 1) + 12 + 4 + 16 * q.length + 6), d = new DataView(b.buffer);
  b.set(te.encode('tpl\0')); d.setUint32(4, b.length, true); b.set(sig, 8); let o = 8 + sig.length;
  const v = x => { d.setUint16(o, x, true); o += 2; }, u = x => { d.setUint32(o, x, true); o += 4; }, f = x => { d.setFloat32(o, x, true); o += 4; };
  v(2); f(width); u(q.length + 1); v(0); q.forEach(() => v(1)); u(1); f(a[0]); f(a[1]); u(q.length); q.forEach(k => k.forEach(f)); v(1); u(0);
  return blob(b);
}

const PAPIER = {
  liniert: { name: 'Mein Blatt', bg: [.9725, .9686, .9137], line: [.8157, .8235, .8275], ruled: 1 },
  weiss: { name: 'Weiß liniert', bg: [1, 1, 1], line: [.8157, .8235, .8275], ruled: 1 },
  kariert: { name: 'Kariert', bg: [1, 1, 1], line: [.8157, .8235, .8275], grid: 1 },
  leer: { name: 'Blanko', bg: [1, 1, 1] },
};
// Rechtecke des Papiers in PDF-Punkten von oben links: [x, y, w, h]
function lines(id) {
  const P = PAPIER[id], w = W / PT, h = H / PT, o = [];
  if (P.ruled) for (let y = 50; y + .5 <= h - 13.2; y += 17.5) o.push([0, y, w, .5]);
  if (P.grid) { for (let y = 6.25; y < h; y += 8.75) o.push([0, y, w, .4]); for (let x = 8.75; x < w; x += 8.75) o.push([x, 0, .4, h]); }
  return o;
}
const n = x => String(+x.toFixed(3));
function pdf(streams) {
  const w = W / PT, h = H / PT, N = streams.length, obj = ['<< /Type /Catalog /Pages 2 0 R >>', `<< /Type /Pages /Count ${N} /Kids [${streams.map((_, i) => `${3 + 2 * i} 0 R`).join(' ')}] >>`];
  streams.forEach((s, i) => { obj.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(w)} ${n(h)}] /Contents ${4 + 2 * i} 0 R /Resources << >> >>`, `<< /Length ${s.length} >>\nstream\n${s}\nendstream`); });
  let t = '%PDF-1.7\n'; const off = [];
  obj.forEach((o, i) => { off.push(t.length); t += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const x = t.length; t += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${off.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R >>\nstartxref\n${x}\n%%EOF\n`;
  return te.encode(t);
}
const paperOps = id => { const P = PAPIER[id], w = W / PT, h = H / PT; return `${P.bg.map(n).join(' ')} rg 0 0 ${n(w)} ${n(h)} re f\n` + (P.line ? `${P.line.map(n).join(' ')} rg\n` + lines(id).map(r => `${n(r[0])} ${n(h - r[1] - r[3])} ${n(r[2])} ${n(r[3])} re f`).join('\n') : ''); };
function toPdf(pages, { papier, farbe, breite }) {
  const h = H / PT, X = x => String(+(x / PT).toFixed(2)), Y = y => String(+(h - y / PT).toFixed(2));
  return pdf(pages.map(p => `${paperOps(papier)}\n1 J 1 j ${rgb(farbe).map(n).join(' ')} RG ${n(breite / PT)} w\n` + p.map(s => {
    const { a, q } = root.Schrift.kurve(s); let c = a, t = `${X(a[0])} ${Y(a[1])} m`;
    for (const k of q) { t += ` ${X(c[0] + 2 / 3 * (k[0] - c[0]))} ${Y(c[1] + 2 / 3 * (k[1] - c[1]))} ${X(k[2] + 2 / 3 * (k[0] - k[2]))} ${Y(k[3] + 2 / 3 * (k[1] - k[3]))} ${X(k[2])} ${Y(k[3])} c`; c = [k[2], k[3]]; }
    return t + ' S';
  }).join('\n')));
}

const crcT = Array.from({ length: 256 }, (_, i) => { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xEDB88320 : c >>> 1; return c >>> 0; });
const crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = (c >>> 8) ^ crcT[(c ^ b[i]) & 255]; return ~c >>> 0; };
async function zip(files) {
  const parts = [], dir = []; let pos = 0; const D = new Date(), dt = ((D.getFullYear() - 1980) << 25 | (D.getMonth() + 1) << 21 | D.getDate() << 16 | D.getHours() << 11 | D.getMinutes() << 5 | D.getSeconds() >> 1) >>> 0;
  for (const [name, data] of files) {
    const nm = te.encode(name); let z = data, m = 0;
    if (data.length > 200 && typeof CompressionStream !== 'undefined') try { const c = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer()); if (c.length < data.length) { z = c; m = 8; } } catch { /* unkomprimiert reicht */ }
    const h = new Uint8Array(26), d = new DataView(h.buffer); d.setUint16(0, 20, true); d.setUint16(2, 0x800, true); d.setUint16(4, m, true); d.setUint32(6, dt, true); d.setUint32(10, crc(data), true); d.setUint32(14, z.length, true); d.setUint32(18, data.length, true); d.setUint16(22, nm.length, true);
    parts.push(Uint8Array.from([80, 75, 3, 4]), h, nm, z);
    dir.push(Uint8Array.from([80, 75, 1, 2, 20, 0]), h, new Uint8Array(10), num(4, 'setUint32', pos), nm); pos += 30 + nm.length + z.length;
  }
  const cd = join(dir), e = new Uint8Array(22), d = new DataView(e.buffer); d.setUint32(0, 0x06054b50, true); d.setUint16(8, files.length, true); d.setUint16(10, files.length, true); d.setUint32(12, cd.length, true); d.setUint32(16, pos, true);
  return join([...parts, cd, e]);
}

async function build(pages, { titel, papier, farbe, breite }) {
  const did = uuid(), tid = uuid(), aid = uuid(), folder = uuid(), dev = r63(), now = Date.now(), ink = color([...rgb(farbe), 1]);
  const ev = [], files = [], idx = []; let seq = 0;
  const tail = (v = 15) => [[10, 'd', now], [11, 'b', uuid()], [13, 'v', dev], [14, 'v', now + (r32() & 255)], [v, 'v', VER]];
  const event = (k, id, body) => ev.push([[1, 'b', id], [k, 'b', body]]);
  event(30, did, [[1, 'b', did], [2, 'b', lww('b', titel)], [3, 'b', lww('b', folder)], [6, 'b', lww('b', 'P')], [7, 'b', lww('b', folder)], [9, 'b', 'auto'], [10, 'd', now], [11, 'b', uuid()], [13, 'v', dev], [14, 'v', now], [17, 'b', ''], [18, 'b', ''], [19, 'b', [[2, 'b', stamp()]]], [20, 'v', VER]]);
  const bg = pdf([paperOps(papier)]);
  event(6, aid, [[1, 'b', aid], [2, 'b', aid], [5, 'v', bg.length], [6, 'b', did], [10, 'd', now], [11, 'b', uuid()], [12, 'b', [[1, 'v', 1], [2, 'v', 1]]], [14, 'v', dev], [15, 'v', now], [16, 'v', VER]]);
  event(105, aid, [[2, 'b', did], [3, 'b', aid], ...tail()]);
  const sp = 17.5 * PT;
  event(2, tid, [[1, 'b', did], [2, 'b', tid], [4, 'b', aid], [5, 'v', 1], [6, 'v', 1], [7, 'd', sp], [8, 'b', point(W, H)], [10, 'd', now], [11, 'b', uuid()], [12, 'b', lww('d', sp)], [13, 'b', lww('v', 1)], [15, 'v', dev], [16, 'v', now], [17, 'b', lww('v', 1)],
    [18, 'b', [[1, 'b', [[1, 'b', point(44, 58.6667)], [2, 'b', point(W - 88, H - 117.3333)]]], [2, 'f', sp - .9166667], [3, 'f', .9166667], [5, 'v', 1]]], [19, 'b', [[2, 'b', stamp()]]], [21, 'v', VER]]);
  const notes = (nid, ver) => {
    event(105, nid, [[1, 'v', 1], [2, 'b', did], [4, 'b', nid], ...(ver ? [[5, 'v', ver]] : []), [6, 'b', 'auto'], ...tail()]);
    event(104, nid, [[1, 'b', did], [2, 'b', nid], [10, 'd', now], [11, 'b', uuid()], ...(ver ? [[12, 'v', ver]] : []), [13, 'b', 'auto'], [14, 'v', 1], [15, 'b', uuid()], [17, 'v', dev], [18, 'v', now], [19, 'v', VER]]);
    event(102, nid, [[1, 'b', nid], ...tail(), [16, 'b', did]]);
  };
  const KEY = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', ids = [];
  pages.forEach((_, i) => {
    const pid = uuid(), nid = plus1(pid); ids.push([pid, nid]); idx.push([[1, 'b', nid], [2, 'b', 'notes/' + nid]]);
    event(54, pid, [[1, 'b', did], [2, 'b', pid], [3, 'b', lww('b', tid)], [4, 'b', lww('b', '4' + KEY[Math.floor(i / 60)] + KEY[1 + i % 60])], ...tail(),
      [17, 'b', [[1, 'b', [[2, 'b', [[1, 'b', color([.8667, .8667, .8667, 1])], [2, 'b', color([1, 1, 1, 1])]]]]], [2, 'b', stamp()]]]]);
    notes(nid);
  });
  event(10, did, [[1, 'b', did], [2, 'b', ids[0][0]], [3, 'b', 'PagingViewServiceUpdater:' + uuid()], ...tail()]);
  ids.forEach(([, nid]) => notes(nid, r63()));
  files.push(['schema.pb', Uint8Array.from([8, VER])], ['document.info.pb', new Uint8Array()], ['index.notes.pb', list(idx)], ['index.attachments.pb', list([[[1, 'b', aid], [2, 'b', 'attachments/' + aid]]])], ['index.events.pb', list(ev)], ['attachments/' + aid, bg]);
  pages.forEach((p, i) => files.push(['notes/' + ids[i][1], list(p.flatMap(s => {
    const id = uuid(), st = stamp();
    return [[[1, 'b', id], [2, 'b', st], [8, 'v', dev], [9, 'v', ++seq], [14, 'v', 5381], [16, 'v', VER]],
      [[7, 'b', [[1, 'b', id], [2, 'b', geometry(s, breite)], [4, 'b', ink], [6, 'b', ''], [7, 'b', [[1, 'b', stamp()]]], [9, 'b', ''], [15, 'b', st], [20, 'b', ''], [21, 'v', VER]]]]];
  }))]));
  return zip(files);
}
root.Goodnotes = { build, toPdf, zip, lines, PAPIER, PT };
})(typeof window === 'undefined' ? Object.assign(module.exports, { Schrift: require('./schrift.js').Schrift }) : window);
