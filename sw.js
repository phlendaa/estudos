// Abre pela cópia guardada no aparelho, sem internet. A cada publicação, mude o número do CACHE:
// a versão nova baixa inteira, sem misturar arquivos, e vale na abertura seguinte.
const CACHE = 'estudos-1.5';
const FONTS = 'https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;700;800&family=Young+Serif&display=swap';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(['./', 'index.html', 'logic.js', 'manifest.webmanifest', 'icones/sol-180.png', 'icones/sol-192.png', 'icones/sol-512.png', 'icones/sol-maskable.png'].map(u => new Request(u, { cache: 'reload' })));
    // Sem as fontes o app ainda funciona, com a letra do sistema.
    try {
      await c.add(FONTS);
      const css = await (await c.match(FONTS)).text();
      // Um arquivo serve a vários pesos, e addAll recusa endereços repetidos.
      await c.addAll(new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1])));
    } catch {}
  }));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  // O endereço é dividido com outros apps (como o de inglês): só apaga caches deste.
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('estudos-') && k !== CACHE).map(k => caches.delete(k)))));
});

self.addEventListener('fetch', e => {
  const url = e.request.url, own = url.startsWith(self.registration.scope);
  if (e.request.method !== 'GET' || !(own || /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(url))) return;
  e.respondWith(caches.open(CACHE).then(async c => {
    const kept = await c.match(e.request, { ignoreSearch: own, ignoreVary: true });
    if (kept) return kept;
    // Outro app do mesmo endereço pode ter limpado o cache: guarda de novo o que passar por aqui.
    const r = await fetch(e.request);
    if (r.ok) c.put(e.request, r.clone());
    return r;
  }));
});
