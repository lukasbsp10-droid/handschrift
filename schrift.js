// Setzt Text in der Handschrift aus dem Kit. Ergebnis: Seiten mit Strichen in Goodnotes-Einheiten.
// Portiert aus hand.py / make_app.py, aber mit Stiftbahnen statt Bildern.
(function (root) {
'use strict';
const W = 1668, H = 2157, S = 834.24 / 1668; // Kit-Pixel -> Goodnotes-Einheiten
const LH = 64.15, FIRST = 247.7;
const SYN = {
  '(': [['C', [[9, -50], [2, -20], [9, 12]]]], ')': [['C', [[1, -50], [8, -20], [1, 12]]]],
  '-': [['L', [[0, -14], [13, -14]]]], '−': [['L', [[0, -15], [20, -15]]]],
  '.': [['D', [3, -2]]], ',': [['L', [[5, -4], [1, 9]]]], ':': [['D', [3, -22]], ['D', [3, -2]]],
  ';': [['D', [4, -22]], ['L', [[5, -4], [1, 9]]]], '!': [['L', [[4, -48], [3, -14]]], ['D', [3, -2]]],
  '≈': [['C', [[0, -18], [6, -23], [14, -17], [22, -22]]], ['C', [[0, -8], [6, -13], [14, -7], [22, -12]]]],
  '∞': [['C', [[16, -15], [8, -24], [1, -15], [8, -6], [16, -15], [24, -24], [31, -15], [24, -6], [16, -15]]]],
  '∫': [['C', [[22, -62], [16, -66], [11, -55], [9, -20], [7, 12], [2, 16], [-3, 10]]]],
  'Σ': [['L', [[22, -46], [1, -46], [13, -23], [0, 0], [23, 0]]]], 'Δ': [['L', [[0, 0], [12, -46], [25, 0], [0, 0]]]],
  '✓': [['L', [[0, -18], [8, -5], [26, -40]]]],
  '„': [['L', [[4, -4], [1, 6]]], ['L', [[11, -4], [8, 6]]]], '“': [['L', [[4, -48], [1, -38]]], ['L', [[11, -48], [8, -38]]]],
  '‚': [['L', [[4, -4], [1, 6]]]], '‘': [['L', [[4, -48], [1, -38]]]],
  '"': [['L', [[4, -48], [2, -38]]], ['L', [[10, -48], [8, -38]]]], "'": [['L', [[5, -46], [2, -34]]]],
  '±': [['L', [[0, -22], [20, -22]]], ['L', [[10, -32], [10, -12]]], ['L', [[0, -3], [20, -3]]]],
  '≥': [['L', [[0, -30], [20, -20], [0, -10]]], ['L', [[0, -2], [20, -6]]]], '≤': [['L', [[20, -30], [0, -20], [20, -10]]], ['L', [[0, -6], [20, -2]]]],
  '>': [['L', [[0, -28], [20, -16], [0, -4]]]], '<': [['L', [[20, -28], [0, -16], [20, -4]]]], '|': [['L', [[3, -48], [2, 10]]]],
  '%': [['C', [[7, -42], [1, -36], [6, -29], [12, -35], [7, -42]]], ['L', [[26, -44], [4, 0]]], ['C', [[24, -14], [18, -8], [23, -1], [29, -7], [24, -14]]]],
  '€': [['C', [[27, -40], [16, -45], [7, -34], [6, -14], [14, -1], [26, -5]]], ['L', [[0, -27], [20, -28]]], ['L', [[0, -18], [18, -19]]]],
  '&': [['C', [[28, -2], [12, -24], [8, -38], [15, -45], [20, -37], [8, -21], [3, -9], [10, 0], [21, -5], [28, -18]]]],
  '*': [['L', [[8, -46], [8, -30]]], ['L', [[1, -42], [15, -34]]], ['L', [[15, -42], [1, -34]]]],
  '°': [['C', [[6, -47], [1, -42], [6, -36], [11, -41], [6, -47]]]], '_': [['L', [[0, 2], [22, 2]]]],
  '×': [['L', [[1, -24], [15, -8]]], ['L', [[15, -24], [1, -8]]]], '•': [['D', [3, -15]]],
  '#': [['L', [[9, -40], [5, -2]]], ['L', [[19, -40], [15, -2]]], ['L', [[1, -27], [24, -28]]], ['L', [[0, -14], [23, -15]]]],
};
const UML = { 'ä': 'a', 'ö': 'o', 'ü': 'u', 'Ä': 'A', 'Ö': 'O', 'Ü': 'U' };
const SCALE = { 'π': .62, '√': .9, 'x': 1.15, '∫': 1.25, '=': 1.35 };
const PUNCT = new Set('()[],;:\'"„“‚‘');
const SUP = { '²': '2', '³': '3', '⁴': '4', '⁵': '5', '¹': '1', 'ⁿ': 'n' }, SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3' };

function rng(seed) { let a = (seed * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function catmull(p, n = 6) {
  if (p.length < 3) return p; const P = [p[0], ...p, p[p.length - 1]], o = [];
  for (let i = 1; i < P.length - 2; i++) for (let k = 0; k < n; k++) { const t = k / n, [a, b, c, d] = [P[i - 1], P[i], P[i + 1], P[i + 2]]; o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); }
  o.push(p[p.length - 1]); return o;
}
// Gerade Stücke mit Zwischenpunkten, damit Ecken beim Glätten scharf bleiben
const dense = p => { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const a = p[i - 1], b = p[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 5)); for (let k = 1; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; };

// Sonderzeichen in die Schreibweise bringen, die man von Hand benutzt
function vorbereiten(t) {
  t = t.replace(/\r/g, '').replace(/[⇒⟶➜➔]/g, '→').replace(/[–—‐‑]/g, '-').replace(/…/g, '...').replace(/[’´`]/g, "'")
    .replace(/[”»]/g, '“').replace(/«/g, '„').replace(/½/g, '1/2').replace(/¼/g, '1/4').replace(/¾/g, '3/4').replace(/⅓/g, '1/3').replace(/⅔/g, '2/3')
    .replace(/(\S)\^\(1\/2\)/g, '√$1').replace(/\*\*/g, '').replace(/ẞ/g, 'ß');
  // gerade Anführungszeichen paarweise: unten auf, oben zu
  return t.split('\n').map(z => z.replace(/"([^"]*)"/g, '„$1“')).join('\n');
}
function expand(w) {
  const o = [], c = [...w];
  for (let i = 0; i < c.length; i++) {
    if ((c[i] === '^' || c[i] === '_') && c[i + 1] === '{') { const j = c.indexOf('}', i); if (j > 0) { c.slice(i + 2, j).forEach(x => o.push([x, c[i] === '^' ? 'sup' : 'sub'])); i = j; continue; } }
    if (c[i] === '^' && c[i + 1]) { o.push([c[++i], 'sup']); continue; }
    if (SUP[c[i]]) o.push([SUP[c[i]], 'sup']); else if (SUB[c[i]]) o.push([SUB[c[i]], 'sub']); else o.push([c[i], 'n']);
  }
  return o;
}

// bank: {Zeichen: [Variante]}, Variante = [Strich], Strich = [[x,y],...] · eigene: gleiche Form (Pencil)
function setzen(text, bank, o = {}) {
  const opt = Object.assign({ size: .78, mess: .45, seed: 4, eigene: {}, mix: .5, wort: 1, links: 75, rechts: 75, first: FIRST, lh: LH }, o);
  const R = rng(opt.seed), U = (a, b) => a + (b - a) * R(), M = opt.mess, SL = .07;
  const last = {}, fehlt = new Set(), stat = { kit: 0, eigen: 0 };
  let size = opt.size, line = 0, pages = [[]];
  const left = opt.links, right = W - opt.rechts, top = opt.first - .72 * opt.lh + 4;
  const baseline = () => top + line * opt.lh + .72 * opt.lh;
  const newline = (n = 1) => { line += n; if (top + (line + 1) * opt.lh > H - 60) { pages.push([]); line = 0; } };

  function pick(ch) {
    const own = opt.eigene[ch] || [], kit = bank[ch] || [];
    if (!own.length && !kit.length) return null;
    const useOwn = own.length && (!kit.length || R() < opt.mix), list = useOwn ? own : kit, k = ch + (useOwn ? 1 : 0);
    let i = Math.floor(R() * list.length); if (list.length > 1 && i === last[k]) i = (i + 1 + Math.floor(R() * (list.length - 1))) % list.length;
    last[k] = i; stat[useOwn ? 'eigen' : 'kit']++;
    return list[i];
  }
  function glyph(ch) {
    let g = UML[ch] && !(opt.eigene[ch] || []).length ? null : pick(ch);
    if (g) return g;
    if (UML[ch]) {
      const b = pick(UML[ch]); if (!b) return null;
      const xs = b.flat().map(p => p[0]), ys = b.flat().map(p => p[1]), c = (Math.min(...xs) + Math.max(...xs)) / 2, t = Math.min(...ys) - 10;
      return [...b, ...[-6, 6].map(d => { const x = c + d + U(-1, 1), y = t + U(-1.5, 1.5); return [[x, y], [x + .7, y + 1.4]]; })];
    }
    if (SYN[ch]) return SYN[ch].map(([k, p]) => { const j = q => [q[0] + U(-.8, .8), q[1] + U(-.8, .8)]; if (k === 'D') { const q = j(p); return [q, [q[0] + 1, q[1] + .6], [q[0] + .4, q[1] + 1.2]]; } const q = p.map(j); return k === 'C' ? catmull(q) : dense(q); });
    const base = ch.normalize('NFD')[0]; if (base !== ch && (bank[base] || opt.eigene[base])) return pick(base);
    return null;
  }
  function word(chars, ws, tight) {
    const items = []; let x = 0, prev = '', mode0 = 'n', subX = null, end0 = 0;
    chars.forEach(([ch, mode], idx) => {
      if (ch === '\u00a0') { x += 17 * size; return; }
      const g = glyph(ch); if (!g) { fehlt.add(ch); return; }
      let s = size * ws * (SCALE[ch] || 1) * U(.95, 1.05), dy = 0;
      if (mode !== 'n') { s *= .62; dy = mode === 'sup' ? -30 * size : 9 * size; }
      const sx = s * (1 + U(-.14, .12) * M), sy = s * (1 + U(-.08, .08) * M), k = SL + U(-.1, .1) * M, rot = U(-5, 5) * M * Math.PI / 180;
      const all = g.flat(), cx = (Math.min(...all.map(p => p[0])) + Math.max(...all.map(p => p[0]))) / 2, cy = (Math.min(...all.map(p => p[1])) + Math.max(...all.map(p => p[1]))) / 2;
      const amp = U(1, 2.6) * M, ph = [U(0, 6.3), U(0, 6.3), U(0, 6.3), U(0, 6.3)], c = Math.cos(rot), sn = Math.sin(rot), jy = U(-3, 3) * M;
      const upright = q => { // Verziehen, Drehen, Neigen um die Grundlinie
        let X = (q[0] - cx) + amp * .6 * Math.sin(q[1] / 13 + ph[0]) + amp * .4 * Math.sin(q[0] / 17 + ph[1]), Y = (q[1] - cy) + amp * .6 * Math.sin(q[0] / 13 + ph[2]) + amp * .4 * Math.sin(q[1] / 17 + ph[3]);
        X *= sx; Y *= sy; const Y2 = X * sn + Y * c + cy * sy; return [X * c - Y * sn, Y2];
      };
      let st = g.map(p => p.map(upright)); const xs = st.flat().map(p => p[0]), x0 = Math.min(...xs) - 1.2, w0 = Math.max(...xs) + 1.2 - x0;
      if (mode === 'sup' && mode0 === 'sub' && subX !== null) x = subX; if (mode === 'sub') subX = x;
      if (PUNCT.has(prev) || PUNCT.has(ch)) x += 4; if ('.:!'.includes(ch) && prev) x += 5 * size;
      items.push(st.map(p => p.map(q => [x + q[0] - x0 - k * q[1] - .5 * Math.abs(k) * 20 * size, q[1] + dy + jy])));
      let gap = mode !== 'n' ? 3 : Math.floor(U(-3, 4)) - tight;
      if (/\p{L}/u.test(ch) && idx >= chars.length - 3) gap -= 1.5;
      if (ch === ',' || ch === ';') gap = 7; if (ch === '∫') gap = 2;
      let nx = x + w0 + gap * size; if (mode === 'sup' && mode0 === 'sub') nx = Math.max(nx, end0);
      end0 = x = nx; mode0 = mode; prev = ch;
    });
    return [items, x];
  }
  const add = (p, off) => pages[pages.length - 1].push(p.map(([x, y]) => [(x + off[0]) * S, (y + off[1]) * S]));
  function handLine(x0, y0, x1, y1) { const p = []; for (let i = 0; i <= 6; i++) p.push([x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * i / 6 + U(-1.5, 1.5)]); add(catmull(p, 4), [0, 0]); }
  function paragraph(t, { indent = 0, hanging = 0, underline = false, nl = true } = {}) {
    let x = left + indent, drift = U(-5, 3) * M, wander = 0, seg = [x, x];
    const under = () => { if (underline && seg[1] > seg[0]) handLine(seg[0] - 4, baseline() + 12, seg[1] + 6, baseline() + 10); };
    for (const w of t.split(' ').filter(Boolean)) {
      const ch = expand(w), ws = 1 + U(-.12, .12) * M; let [it, wd] = word(ch, ws, 0);
      const room = right - x, start = left + indent + hanging;
      if (wd > room && x > start) {
        if (wd * .82 <= room + 6 && R() < .7 * M + .1) [it, wd] = word(ch, ws * .84, 2); // am Zeilenende quetschen
        else { under(); newline(); x = start; seg = [x, x]; drift = U(-5, 3) * M; wander = 0; }
      }
      const b = baseline(), tilt = U(-.035, .035) * M; wander = Math.max(-7 * M, Math.min(7 * M, wander + U(-3, 3) * M));
      for (const g of it) for (const p of g) add(p.map(([a, c]) => [a, c + (x + a - left) * drift / 1200 + a * tilt]), [x, b + wander]);
      seg[1] = x + wd; x += wd + U(30, 50) * size * opt.wort;
    }
    under(); if (nl) newline();
  }
  for (const z of vorbereiten(text).split('\n')) {
    if (!z.trim()) { if (opt.leer !== false && pages[pages.length - 1].length) newline(); continue; }
    if (z.trim() === '~') { newline(); continue; }
    if (z.includes('\t')) { const c = z.split('\t'), xs = c[0].split(',').map(Number); c.slice(1).forEach((q, i) => q.trim() && paragraph(q.trim(), { indent: xs[i] || 0, nl: false })); newline(); continue; }
    if (z.startsWith('#')) { size *= 1.12; paragraph(z.replace(/^#+\s*/, ''), { underline: true }); size /= 1.12; newline(); }
    else if (/^[-•*] /.test(z)) paragraph('- ' + z.slice(2), { indent: 10, hanging: 32 });
    else if (/^%/.test(z)) { if (line) newline(); paragraph(z.slice(1).trim(), { underline: true }); }
    else if (/^[a-z]\) /.test(z)) paragraph(z.trim(), { underline: true });
    else paragraph(z.trim());
  }
  pages = pages.filter(p => p.length);
  return { pages, fehlt: [...fehlt], stat };
}
// Punkte -> weiche Kurve aus quadratischen Stücken [cx,cy,x,y]; Start separat
function kurve(p) {
  const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], q = [];
  if (p.length < 3) { const e = p[1] || [p[0][0] + .01, p[0][1]]; q.push([...m(p[0], e), ...e]); return { a: p[0], q }; }
  const f = m(p[0], p[1]); q.push([...m(p[0], f), ...f]);
  for (let i = 1; i < p.length - 1; i++) q.push([...p[i], ...(i === p.length - 2 ? p[i + 1] : m(p[i], p[i + 1]))]);
  return { a: p[0], q };
}
root.Schrift = { setzen, kurve, vorbereiten, W: 834.24, H: 1078.825, KIT: S };
})(typeof window === 'undefined' ? module.exports : window);
