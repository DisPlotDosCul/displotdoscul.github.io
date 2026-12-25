// Le Souffleur, appli installable : la page reste disponible sans réseau.
// Toujours la version en ligne d'abord ; la copie gardée sert seulement hors connexion.
// Rien de ce qui est enregistré par les gens ne passe ici : ce fichier ne garde que le code de l'appli.
const CACHE = 'souffleur-v4', APPLI = ['./', 'style.css', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png',
  ...['mots', 'outils', 'coffre', 'piece', 'son', 'decoupe', 'oreille', 'visages', 'livre', 'voix', 'textes', 'volets', 'partage', 'accueil', 'ecrire', 'micro', 'soiree', 'depart'].map(f => `app/${f}.js`),
  ...['attribution', 'bruits', 'catalogue', 'ecoute-atelier', 'ecoute', 'ecriture', 'entiers', 'micro-worklet', 'moteur', 'ouie', 'ouie-atelier', 'reserve', 'signal', 'traduction', 'visage-atelier', 'visage', 'voix-atelier'].map(f => `ateliers/${f}.js`),
  'moteur/ort.wasm.min.mjs', 'moteur/ort-wasm-simd-threaded.mjs', 'moteur/ort-wasm-simd-threaded.wasm', 'moteur/ort-wasm-relaxedsimd-threaded.mjs', 'moteur/ort-wasm-relaxedsimd-threaded.wasm', 'moteur/ort.jspi.min.mjs', 'moteur/ort-wasm-simd-threaded.jspi.mjs', 'moteur/ort-wasm-simd-threaded.jspi.wasm', ...['plume-d8', 'plume-e8', 'voix8'].flatMap(m => [`oreille/${m}.json`, `oreille/${m}.onnx`]),
  'polices/spectral-500.woff2', 'polices/spectral-500i.woff2', 'polices/spectral-700.woff2', 'polices/stardos.woff2', 'demo/piece.json', 'demo/voix.mp3', 'demo/enregistrement.mp3'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(APPLI.map(u => c.add(u).catch(() => 0)))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(k => k.startsWith('souffleur-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Ces deux en-têtes isolent l'appli des autres pages du navigateur, et lui donnent accès à tous les cœurs du processeur.
const isoler = r => { if (!r || r.status === 0) return r; const h = new Headers(r.headers); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); return new Response(r.status === 204 || r.status === 304 ? null : r.body, { status: r.status, statusText: r.statusText, headers: h }); };
// « Partager » depuis le dictaphone : le son attend ici le temps d'ouvrir l'appli, qui le range dans le coffre et efface cette copie.
const recevoir = async r => { const F = (await r.formData()).getAll('son').filter(f => f instanceof File), c = await caches.open('partage-souffleur'); for (const [i, f] of F.entries()) await c.put('./partage/' + i, new Response(f, { headers: { 'X-Nom': encodeURIComponent(f.name), 'Content-Type': f.type || 'application/octet-stream' } })); return Response.redirect('./?partage', 303); };
self.addEventListener('fetch', e => {
  if (e.request.method === 'POST' && new URL(e.request.url).pathname === new URL('./partage', self.registration.scope).pathname) return e.respondWith(recevoir(e.request).catch(() => Response.redirect('./?partage', 303)));
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin || !u.href.startsWith(self.registration.scope)) return; const cle = r.mode === 'navigate' ? new Request('./') : r;
  // les gros moteurs ne changent que quand on change leur nom : la copie gardée suffit
  if (/\/moteur\/.*\.wasm$/.test(u.pathname)) return e.respondWith(caches.match(cle).then(m => m || fetch(r).then(x => { if (x.ok) { const y = x.clone(); caches.open(CACHE).then(c => c.put(cle, y)); } return x; })).then(isoler));
  e.respondWith(fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(x => { if (x.ok) { const y = x.clone(); caches.open(CACHE).then(c => c.put(cle, y)); } return x; }).catch(() => caches.match(cle, { ignoreSearch: true }).then(m => m || Response.error())).then(isoler));
});
