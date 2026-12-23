// Fino al 23 dicembre 2026 l'editor stava in questa pagina: qui si toglie la sua vecchia copia locale.
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil((async () => {
  for (const n of await caches.keys()) if (n.startsWith('modifica-pdf-') && !n.startsWith('modifica-pdf-editor-')) await caches.delete(n);
  await registration.unregister(); for (const c of await clients.matchAll({ type: 'window' })) c.navigate(c.url).catch(() => {});
})()));
