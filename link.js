// Packt Text, Aussehen und eigene Buchstaben in einen Link zur Webseite.
// Alles steht hinter dem #, dieser Teil wird vom Browser nie an einen Server geschickt.
{
const durch = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
// Buchstaben kurz schreiben: ganze Zehntel, jeder Punkt nur als Abstand zum vorigen
const kurz = e => Object.fromEntries(Object.entries(e).map(([c, v]) => [c, v.map(x => [x.id, ...x.s.map(s => { let a = 0, b = 0; return s.flatMap(p => { const X = Math.round(p[0] * 10), Y = Math.round(p[1] * 10), r = [X - a, Y - b]; a = X; b = Y; return r; }); })])]));
const lang = e => Object.fromEntries(Object.entries(e).map(([c, v]) => [c, v.map(([id, ...s]) => ({ id: String(id), s: s.map(q => { const o = []; let a = 0, b = 0; for (let i = 0; i + 1 < q.length; i += 2) o.push([(a += q[i]) / 10, (b += q[i + 1]) / 10]); return o; }) }))]));
window.Link = { kurz, lang,
  SEITE: 'https://lukasbsp10-droid.github.io/handschrift/',
  async packen(o) {
    const b = await durch(new TextEncoder().encode(JSON.stringify(o)), new CompressionStream('deflate-raw'));
    let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  async lesen(t) {
    const b = Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(await durch(b, new DecompressionStream('deflate-raw'))));
  }
};
}
