{
'use strict';
const $ = i => document.getElementById(i), NS = 'http://www.w3.org/2000/svg';
const BEISPIEL = `#Wie funktioniert meine Handschrift?
%Was es macht
- Text eintippen → er erscheint in meiner Schrift
- Jeder Buchstabe besteht aus echten Strichen, die ich radieren und verschieben kann
- Kein Buchstabe sieht zweimal genau gleich aus
%So benutze ich es
Ich tippe meinen Text ein und kann daran erkennen, dass die Seite sofort mitläuft. Danach lade ich die Datei und öffne sie in Goodnotes, wo ich „jeden Strich“ (Z. 12) noch ändern kann.`;
const REGLER = ['size', 'mess', 'wort', 'mix', 'breite', 'papier', 'farbe'], STD = Object.fromEntries(REGLER.map(k => [k, $(k).value]));
const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ohne Speicher weiter */ } } };
let bank = null, seed = 4, blatt = { pages: [], fehlt: [] }, downloads = null, timer = 0;
let eigen = ls.get('hs-eigen') || {};            // {Zeichen: [{id, s:[Strich]}]}
const offen = new Set(ls.get('hs-offen') || []); // Zeichen, die noch nicht auf allen Geräten sind

// ---- Seite setzen ----
const optionen = () => ({ size: +$('size').value, mess: +$('mess').value, wort: +$('wort').value, mix: +$('mix').value, seed, eigene: Object.fromEntries(Object.entries(eigen).map(([c, v]) => [c, v.map(x => x.s)])) });
const stil = () => ({ titel: $('titel').value.trim() || 'Meine Notiz', papier: $('papier').value, farbe: $('farbe').value, breite: +$('breite').value });
const el = (t, a) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); return e; };
const f2 = x => x.toFixed(2);
const pfad = s => { const { a, q } = Schrift.kurve(s); return `M${f2(a[0])} ${f2(a[1])}` + q.map(k => 'Q' + k.map(f2).join(' ')).join(''); };
function zeichnen() {
  if (!bank) return;
  blatt = Schrift.setzen($('text').value, bank, optionen());
  const o = stil(), P = Goodnotes.PAPIER[o.papier], rgb = c => `rgb(${c.map(v => Math.round(v * 255))})`, k = Goodnotes.PT;
  $('seiten').replaceChildren(...(blatt.pages.length ? blatt.pages : [[]]).map((p, i) => {
    const s = el('svg', { viewBox: `0 0 ${Schrift.W} ${Schrift.H}`, role: 'img', 'aria-label': `Seite ${i + 1} in Handschrift` });
    s.append(el('rect', { width: Schrift.W, height: Schrift.H, fill: rgb(P.bg) }));
    if (P.line) s.append(el('path', { fill: rgb(P.line), d: Goodnotes.lines(o.papier).map(r => `M${r[0] * k} ${r[1] * k}h${r[2] * k}v${r[3] * k}h${-r[2] * k}z`).join('') }));
    s.append(el('path', { fill: 'none', stroke: o.farbe, 'stroke-width': o.breite, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', d: p.map(pfad).join('') }));
    return s;
  }));
  const n = blatt.pages.length, st = blatt.pages.reduce((a, p) => a + p.length, 0);
  $('info').textContent = n ? `${n} ${n === 1 ? 'Seite' : 'Seiten'}, ${st.toLocaleString('de-DE')} Striche` : 'Noch leer';
  $('fehlt').hidden = !blatt.fehlt.length; $('fehlt').textContent = 'Diese Zeichen gibt es noch nicht in deiner Schrift, sie fehlen auf der Seite: ' + blatt.fehlt.join(' ');
  const hat = Object.keys(eigen).length; $('mix').disabled = !hat; $('mixv').textContent = hat ? Math.round($('mix').value * 100) + ' %' : 'noch keine';
  document.querySelectorAll('.pen').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === $('farbe').value));
}
const stand = () => ({ text: $('text').value, titel: $('titel').value, thema: $('thema').value, seed, r: Object.fromEntries(REGLER.map(k => [k, $(k).value])) });
function neu() { clearTimeout(timer); timer = setTimeout(() => { zeichnen(); ls.set('hs-stand', stand()); }, 120); }
function laden(d) {
  if (!d) return;
  if (typeof d.text === 'string') $('text').value = d.text;
  if (d.titel) $('titel').value = d.titel;
  if (d.thema) $('thema').value = d.thema;
  if (d.seed) seed = d.seed;
  for (const k in d.r || {}) if (REGLER.includes(k)) $(k).value = d.r[k];
}
['text', 'titel', 'thema', ...REGLER].forEach(i => $(i).addEventListener('input', neu));
$('stifte').addEventListener('click', e => { const b = e.target.closest('.pen'); if (b) { $('farbe').value = b.dataset.c; neu(); } });
$('wuerfel').onclick = () => { seed = 1 + Math.floor(Math.random() * 1e6); neu(); };
$('reset').onclick = () => { for (const k in STD) $(k).value = STD[k]; seed = 4; neu(); };

// ---- Herunterladen ----
const sag = (t, bad) => { $('msg').textContent = t; $('msg').className = bad ? 'bad' : 'mut'; };
const name = () => stil().titel.replace(/[\\/:*?"<>|]/g, ' ').trim() || 'Meine Notiz';
async function speichern(knopf, datei, machen, ok) {
  zeichnen(); if (!blatt.pages.length) return sag('Schreib zuerst einen Text.', 1);
  knopf.disabled = true; sag('Datei wird gebaut …');
  try {
    downloads = downloads || await self.claude?.use('downloads'); if (!downloads) throw { code: 'unavailable' };
    await downloads.save({ filename: datei, data: new Blob([await machen()]) }); sag(ok);
  } catch (e) {
    const c = e?.code;
    sag(c === 'declined' ? 'Nicht gespeichert.' : c === 'rate_limited' ? 'Es ist noch eine Abfrage offen. Kurz warten und noch mal tippen.'
      : c === 'host_unavailable' || c === 'unavailable' ? 'Hier geht Speichern nicht. Öffne die Seite auf claude.ai im Browser.' : 'Das hat nicht geklappt: ' + (e?.message || c || e), 1);
  } finally { knopf.disabled = false; }
}
async function png(p, o) {
  const k = 2, c = document.createElement('canvas'); c.width = Math.round(Schrift.W * k); c.height = Math.round(Schrift.H * k);
  const x = c.getContext('2d'); x.scale(k, k); x.lineCap = x.lineJoin = 'round'; x.lineWidth = o.breite; x.strokeStyle = o.farbe; x.stroke(new Path2D(p.map(pfad).join('')));
  return new Uint8Array(await (await new Promise(r => c.toBlob(r, 'image/png'))).arrayBuffer());
}
const alsGoodnotes = () => Goodnotes.build(blatt.pages, stil());
$('dl-gn').onclick = e => speichern(e.currentTarget, name() + '.goodnotes', alsGoodnotes, 'Geladen. Datei in „Dateien“ unter „Downloads“ antippen und mit Goodnotes öffnen.');
const alsDatei = d => new File([d], name() + '.goodnotes', { type: 'application/octet-stream' });
try { $('teilen').hidden = !(navigator.maxTouchPoints && navigator.canShare?.({ files: [alsDatei(new Uint8Array(4))] })); } catch { /* Knopf bleibt weg */ }
$('teilen').onclick = async () => {
  zeichnen(); if (!blatt.pages.length) return sag('Schreib zuerst einen Text.', 1);
  try { await navigator.share({ files: [alsDatei(await alsGoodnotes())] }); sag('Fertig.'); }
  catch (e) { sag(e?.name === 'AbortError' ? 'Abgebrochen.' : 'Direkt öffnen geht hier nicht. Nimm „Goodnotes-Datei laden“.', e?.name !== 'AbortError'); }
};
$('dl-pdf').onclick = e => speichern(e.currentTarget, name() + '.pdf', () => Goodnotes.toPdf(blatt.pages, stil()), 'PDF geladen.');
$('dl-png').onclick = e => {
  const v = blatt.pages.length > 1;
  speichern(e.currentTarget, name() + (v ? ' PNG.zip' : '.png'), async () => {
    const o = stil(), b = []; for (const p of blatt.pages) b.push(await png(p, o));
    return v ? Goodnotes.zip(b.map((d, i) => [`${name()} ${i + 1}.png`, d])) : b[0];
  }, 'PNG geladen.');
};

// ---- Text in meinem Schreibstil ----
// Die Seite ruft selbst keine KI auf: Sie baut den Auftrag, Kopieren und Einfügen macht der Nutzer.
let vorher = null;
const kiSag = t => { $('ki-msg').textContent = t; };
$('probe').value = ls.get('hs-probe') || '';
$('probe').addEventListener('input', () => ls.set('hs-probe', $('probe').value));
function auftrag() {
  const art = $('form').value, probe = $('probe').value.trim();
  return `Schreib auf Deutsch einen Text in meinem persönlichen Schreibstil.

Mein Stil:
- einfache, direkte Schulsprache, keine Fachwörter ohne Grund
- eher lange Sätze, mit Kommas verbunden
- typische Wendungen, sparsam und nur wo sie passen: „In der Kurzgeschichte … geschrieben von … im Jahre … geht es darum, dass …“, „Man kann daran erkennen, dass …“, „Ich denke …“, „was zeigt, dass …“
- Zitate in „…“ mit Beleg wie (V. 3) oder (Z. 12)
${probe ? `
Eine Textprobe von mir. Übernimm Wortwahl, Satzbau und Ton, aber nicht den Inhalt:
"""
${probe}
"""
` : ''}
Zitiere nur wörtlich aus dem Material unten und nenne Zeilen nur, wenn sie dort erkennbar sind. Erfinde keine Zitate, Autoren, Jahreszahlen oder Zeilenangaben. Fehlt etwas, lass es weg.

Format: reiner Text ohne Markdown. Erste Zeile: #Überschrift. Abschnitte beginnen mit %Abschnittstitel. ${art === 'notizen' ? 'Darunter ein Punkt pro Zeile, beginnend mit "- ", nach dem Schema: Begriff + Zitat (Zeile) → Wirkung.' : 'Darunter zusammenhängende Absätze, jeder Absatz in einer Zeile.'} Brüche als 1/4, als Pfeil nur →, keine Emojis. Höchstens eine Seite. Gib nur den Text aus, in einem Codeblock, damit ich ihn leicht kopieren kann.

${art === 'um' ? 'Schreib diesen Text in meinen Stil um, der Inhalt bleibt gleich' : 'Material'}:
"""
${$('thema').value.trim()}
"""`;
}
$('ki-los').onclick = async () => {
  if (!$('thema').value.trim()) return kiSag('Gib zuerst ein Thema, Stichpunkte oder einen Text ein.');
  const t = auftrag();
  try { await navigator.clipboard.writeText(t); $('ki-hand').hidden = true; kiSag('Kopiert. Öffne jetzt Claude, füg den Auftrag ein und kopiere danach die Antwort.'); }
  catch { $('ki-hand').value = t; $('ki-hand').hidden = false; $('ki-hand').select(); kiSag('Automatisch kopieren geht hier nicht. Kopiere den Auftrag aus dem Feld.'); }
};
const saubern = t => t.replace(/\r/g, '').replace(/^\s*```.*$/gm, '').replace(/\*\*/g, '').trim();
$('ki-ein').onclick = async () => {
  let t; try { t = await navigator.clipboard.readText(); } catch { return kiSag('Automatisch einfügen geht hier nicht. Füg die Antwort oben ins Textfeld ein.'); }
  t = saubern(t); if (!t) return kiSag('Es ist noch nichts kopiert.');
  if (t.startsWith('Schreib auf Deutsch einen Text in meinem persönlichen Schreibstil.')) return kiSag('Das ist noch der Auftrag. Kopiere zuerst die Antwort von Claude.');
  if (vorher === null) vorher = $('text').value;
  $('text').value = t; $('ki-zur').hidden = false; neu(); kiSag('Eingefügt. Lies den Text noch mal durch und prüf Zitate und Fakten.');
};
$('ki-zur').onclick = () => { $('text').value = vorher; vorher = null; $('ki-zur').hidden = true; neu(); };

// ---- Eigene Buchstaben ----
const ZEICHEN = [...'abcdefghijklmnopqrstuvwxyzäöüßABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ0123456789.,:;!?()„“-→+=/%€&√π'];
let ch = 'j', st = [], akt = null, stiftDa = false, db = null, basis = '', kette = Promise.resolve();
const pad = $('pad'), cx = pad.getContext('2d'), K = 6, X0 = 40, Y0 = 500; // 6 Pixel je Kit-Einheit, Grundlinie bei y=500
const roh = s => { cx.beginPath(); s.forEach((p, i) => cx[i ? 'lineTo' : 'moveTo'](...p)); if (s.length === 1) cx.lineTo(s[0][0] + .1, s[0][1]); cx.stroke(); };
function malen() {
  cx.clearRect(0, 0, 1200, 720); cx.lineWidth = 3; cx.strokeStyle = '#8fa0f0'; roh([[0, Y0], [1200, Y0]]);
  cx.setLineDash([14, 14]); cx.strokeStyle = '#b9bccb'; cx.lineWidth = 2; roh([[0, Y0 - 28 * K], [1200, Y0 - 28 * K]]); roh([[0, Y0 - 55 * K], [1200, Y0 - 55 * K]]); cx.setLineDash([]);
  cx.strokeStyle = '#1e1e24'; cx.lineWidth = 15; cx.lineCap = cx.lineJoin = 'round'; st.forEach(roh);
  ['p-ok', 'p-noch', 'p-undo', 'p-leer'].forEach(i => { $(i).disabled = !st.length; });
}
const ort = e => { const r = pad.getBoundingClientRect(); return [(e.clientX - r.left) * 1200 / r.width, (e.clientY - r.top) * 720 / r.height]; };
pad.addEventListener('pointerdown', e => {
  if (e.pointerType === 'pen') stiftDa = true;
  if ((stiftDa && e.pointerType === 'touch') || akt || e.button) return; // Handballen ignorieren
  e.preventDefault(); try { pad.setPointerCapture(e.pointerId); } catch { /* egal */ }
  akt = { id: e.pointerId, p: [ort(e)] }; st.push(akt.p); malen();
});
pad.addEventListener('pointermove', e => {
  if (!akt || e.pointerId !== akt.id) return;
  const c = e.getCoalescedEvents?.() || [];
  for (const q of c.length ? c : [e]) { const o = ort(q), l = akt.p.at(-1); if (Math.hypot(o[0] - l[0], o[1] - l[1]) > 4) akt.p.push(o); }
  malen();
});
['pointerup', 'pointercancel'].forEach(t => pad.addEventListener(t, e => { if (akt && e.pointerId === akt.id) akt = null; }));
pad.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
function glatt(s) { // Pixel -> Kit-Einheiten, leicht geglättet, Punkte alle ~2 Einheiten
  let q = s; for (let r = 0; r < 2; r++) q = q.map((p, i) => i && i < q.length - 1 ? [0, 1].map(k => (q[i - 1][k] + 2 * p[k] + q[i + 1][k]) / 4) : p);
  const o = [q[0]]; q.forEach((p, i) => { const l = o.at(-1); if (i && (i === q.length - 1 || Math.hypot(p[0] - l[0], p[1] - l[1]) > 2 * K)) o.push(p); });
  const u = o.map(([x, y]) => [(x - X0) / K, (y - Y0) / K]); if (u.length === 1) u.push([u[0][0] + .8, u[0][1] + .8]); return u;
}
function sichern(weiter) {
  if (!st.length) return; let s = st.map(glatt); const x = Math.min(...s.flat().map(p => p[0])) - 1.2;
  s = s.map(p => p.map(([a, b]) => [+(a - x).toFixed(1), +b.toFixed(1)]));
  eigen[ch] = [...(eigen[ch] || []), { id: Date.now().toString(36), s }]; merken(ch); st = []; akt = null;
  if (weiter) ch = ZEICHEN[(ZEICHEN.indexOf(ch) + 1) % ZEICHEN.length];
  buchstaben();
}
$('p-ok').onclick = () => sichern(1); $('p-noch').onclick = () => sichern(0);
$('p-undo').onclick = () => { st.pop(); malen(); }; $('p-leer').onclick = () => { st = []; malen(); };
const mini = s => {
  const v = el('svg', { viewBox: '-6 -76 86 96', 'aria-hidden': 'true' });
  v.append(el('path', { d: 'M-6 0H80', stroke: '#8fa0f0', fill: 'none' }), el('path', { d: s.map(pfad).join(''), fill: 'none', stroke: '#1e1e24', 'stroke-width': 2.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })); return v;
};
const leer = t => { const p = document.createElement('p'); p.className = 'mut'; p.textContent = t; return p; };
function buchstaben() {
  $('ch').textContent = ch;
  $('wahl').replaceChildren(...ZEICHEN.map(c => {
    const b = document.createElement('button'), n = (eigen[c] || []).length; b.textContent = c; b.setAttribute('aria-pressed', c === ch); b.setAttribute('aria-label', `${c}, ${n} eigene`);
    if (n) { const z = document.createElement('b'); z.textContent = n; b.append(z); }
    b.onclick = () => { ch = c; st = []; buchstaben(); }; return b;
  }));
  const w = $('wahl'), an = w.querySelector('[aria-pressed=true]'); // gewählten Buchstaben in der Leiste zeigen
  if (an) w.scrollLeft = an.offsetLeft - w.offsetLeft - w.clientWidth / 2 + 23;
  const e = (eigen[ch] || []).map(v => {
    const f = document.createElement('figure'), b = document.createElement('button'); b.textContent = 'Löschen';
    b.onclick = () => { eigen[ch] = eigen[ch].filter(x => x !== v); if (!eigen[ch].length) delete eigen[ch]; merken(ch); buchstaben(); };
    f.append(mini(v.s), b); return f;
  });
  $('eigen').replaceChildren(...(e.length ? e : [leer('Noch keine. Bis dahin wird der Buchstabe aus dem Kit benutzt.')]));
  const k = (bank?.[ch] || []).map(v => { const f = document.createElement('figure'); f.append(mini(v)); return f; });
  $('kit').replaceChildren(...(k.length ? k : [leer('Nicht als eigenes Zeichen im Kit, es wird zusammengesetzt.')])); malen(); neu();
}
const lage = t => { $('speicher').textContent = t; };
const doc = c => db.doc(basis + '/c' + c.codePointAt(0));
function merken(c) { ls.set('hs-eigen', eigen); offen.add(c); ls.set('hs-offen', [...offen]); hoch(c); }
function hoch(c) {
  if (!db) return;
  kette = kette.then(async () => {
    const v = eigen[c]; if (v) await doc(c).set({ zeichen: c, varianten: JSON.stringify(v) }); else await doc(c).delete();
    if (eigen[c] === v) { offen.delete(c); ls.set('hs-offen', [...offen]); } lage('Gespeichert, auch für deine anderen Geräte.');
  }).catch(() => lage('Gerade nur in diesem Browser gespeichert. Sichere sie am besten als Datei.'));
}
const gueltig = v => Array.isArray(v) && v.length > 0 && v.every(x => Array.isArray(x?.s) && x.s.length && x.s.every(s => Array.isArray(s) && s.length > 1 && s.every(p => Array.isArray(p) && p.length === 2 && p.every(Number.isFinite))));
async function verbinden() {
  try {
    const [d, u] = await Promise.all([claude.use('db'), claude.use('user')]), id = d && u && await u.id(); if (!id) return;
    const b = 'data/users/' + id, snap = await d.collection(b).get(); if (snap.metadata?.fromCache) return;
    const fern = {}; snap.docs.forEach(x => { try { const q = x.data(), v = JSON.parse(q.varianten); if (gueltig(v)) fern[q.zeichen] = v; } catch { /* kaputten Eintrag überspringen */ } });
    for (const c of offen) { if (eigen[c]) fern[c] = eigen[c]; else delete fern[c]; }
    eigen = fern; ls.set('hs-eigen', eigen); db = d; basis = b; lage('Eigene Buchstaben werden für alle deine Geräte gespeichert.'); [...offen].forEach(hoch);
    if (location.hash === '#buchstaben') buchstaben(); else neu();
  } catch { /* bleibt lokal */ }
}
$('b-aus').onclick = async () => {
  try { const d = await claude.use('downloads'); await d.save({ filename: 'Meine Buchstaben.json', data: JSON.stringify(eigen) }); lage('Sicherung geladen.'); }
  catch (e) { lage(e?.code === 'declined' ? 'Nicht gespeichert.' : 'Sichern geht hier nicht.'); }
};
$('b-ein').onclick = () => $('b-datei').click();
$('b-datei').onchange = async e => {
  try {
    const d = JSON.parse(await e.target.files[0].text()); let n = 0;
    for (const c in d) if ([...c].length === 1 && gueltig(d[c])) { const da = new Set((eigen[c] || []).map(x => x.id)); eigen[c] = [...(eigen[c] || []), ...d[c].filter(x => !da.has(x.id))]; merken(c); n++; }
    buchstaben(); lage(n ? `${n} Zeichen geladen.` : 'In der Datei sind keine Buchstaben.');
  } catch { lage('Diese Datei kann ich nicht lesen.'); }
  e.target.value = '';
};

// ---- Ansicht und Start ----
function ansicht() {
  const b = location.hash === '#buchstaben';
  for (const p of ['v-', 'f-']) { $(p + 'schreiben').hidden = b; $(p + 'buchstaben').hidden = !b; }
  document.querySelectorAll('.tabs a').forEach(a => { if ((a.hash === '#buchstaben') === b) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  if (b) buchstaben(); else neu();
}
addEventListener('hashchange', ansicht);
$('text').value = BEISPIEL; laden(ls.get('hs-stand')); lage('Eigene Buchstaben bleiben in diesem Browser.');
const hot = self.claude?.hot; hot?.snapshot?.(stand);
if (hot?.ready) hot.ready(d => { laden(d); neu(); }); else laden(hot?.data);
fetch('buchstaben.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => { bank = d; ansicht(); zeichnen(); }).catch(() => { $('info').textContent = 'Deine Buchstaben konnten nicht geladen werden. Lade die Seite neu.'; });
if (self.claude?.use) {
  claude.use('downloads').then(d => { downloads = d; }).catch(() => {});
  verbinden();
}
}
