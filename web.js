// Speichern im normalen Browser. app.js fragt über claude.use('downloads') danach.
{
const save = async ({ filename, data }) => {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' })), a = document.createElement('a');
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
};
self.WEBSEITE = true;
window.claude = { use: async name => name === 'downloads' ? { save } : null };
navigator.storage?.persist?.().catch(() => {});
}
