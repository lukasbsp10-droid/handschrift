// Packt Text, Aussehen und eigene Buchstaben in einen Link zur Webseite.
// Alles steht hinter dem #, dieser Teil wird vom Browser nie an einen Server geschickt.
{
const durch = async (b, s) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(s)).arrayBuffer());
window.Link = {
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
