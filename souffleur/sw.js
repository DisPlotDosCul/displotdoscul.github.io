// Le Souffleur, appli installable : la page reste disponible sans réseau.
// Toujours la version en ligne d'abord ; la copie gardée sert seulement hors connexion.
// Rien de ce qui est enregistré par les gens ne passe ici : ce fichier ne garde que le code de l'appli.
const CACHE = 'souffleur-v17', APPLI = ['./', 'recevoir.html', 'app/recevoir.js', 'demenager.html', 'app/demenager.js', 'style.css', 'manifest.webmanifest', 'icone-192.png', 'icone-512.png',
  ...['mots', 'outils', 'coffre', 'piece', 'son', 'voute', 'decoupe', 'oreille', 'visages', 'livre', 'voix', 'timbres', 'textes', 'carnet', 'partout', 'volets', 'tri', 'utiles', 'partage', 'formats', 'etanche', 'maison', 'accueil', 'troupe', 'morceaux', 'arrivages', 'reecrire', 'devance', 'fenetre', 'ecrire', 'veilleur', 'micro', 'facons', 'soiree', 'jeux', 'depart'].map(f => `app/${f}.js`),
  ...['allure', 'attribution', 'bruits', 'catalogue', 'diction', 'ecoute-atelier', 'ecoute', 'ecriture', 'entiers', 'fine', 'poids', 'installateur', 'isoler', 'micro-worklet', 'moteur', 'ouie', 'ouie-atelier', 'relecture', 'conversations', 'reserve', 'signal', 'timbre', 'ton', 'ton-atelier', 'traduction', 'verrou', 'versions', 'visage-atelier', 'visage', 'voix-atelier'].map(f => `ateliers/${f}.js`),
  'moteur/ort.wasm.min.mjs', 'moteur/ort-wasm-simd-threaded.mjs', 'moteur/ort-wasm-simd-threaded.wasm', 'moteur/ort-wasm-relaxedsimd-threaded.mjs', 'moteur/ort-wasm-relaxedsimd-threaded.wasm', 'moteur/ort.jspi.min.mjs', 'moteur/ort-wasm-simd-threaded.jspi.mjs', 'moteur/ort-wasm-simd-threaded.jspi.wasm', ...['plume-d8', 'plume-e8', 'voix8', 'tts-son8', 'tts-voix8'].flatMap(m => [`oreille/${m}.json`, `oreille/${m}.onnx`]),
  'polices/spectral-500.woff2', 'polices/spectral-500i.woff2', 'polices/spectral-700.woff2', 'polices/stardos.woff2', 'oreille/troupe.json', 'oreille/temoins.bin', 'oreille/lieux.txt', 'oreille/mots-fr.txt', 'oreille/mots-es.txt', 'oreille/mots-en.txt', 'demo/piece.json', 'demo/voix.mp3', 'demo/enregistrement.mp3'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => Promise.all(APPLI.map(u => c.add(u).catch(() => 0)))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(L => Promise.all(L.filter(k => k.startsWith('souffleur-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// Les en-têtes que l'hébergeur ne sait pas poser. Chaque atelier reçoit sa règle : il ne peut parler qu'au site lui-même. Seul l'installateur, qui ne reçoit jamais rien
// des gens, a le droit d'aller chercher les modèles. Et la page est isolée des autres, ce qui lui donne aussi tous les cœurs du processeur.
const MODELES = ' https://huggingface.co https://*.hf.co', isoler = (r, chemin = '') => {
  if (!r || r.status === 0) return r; const h = new Headers(r.headers), page = /\/(index\.html)?$/.test(chemin); h.set('Cross-Origin-Opener-Policy', 'same-origin'); h.set('Cross-Origin-Embedder-Policy', 'require-corp'); h.set('Referrer-Policy', 'no-referrer');
  if (/\.m?js$/.test(chemin)) h.set('Content-Security-Policy', `default-src 'none'; script-src 'self' blob: 'wasm-unsafe-eval'; worker-src 'self' blob:; connect-src 'self'${/\/installateur\.js$/.test(chemin) ? MODELES : ''}`);
  if (page) { h.set('Content-Security-Policy', "frame-ancestors 'none'; connect-src 'self'"); h.set('Permissions-Policy', 'geolocation=(), payment=(), usb=(), serial=(), hid=(), midi=(), display-capture=()'); }
  return new Response(r.status === 204 || r.status === 304 ? null : r.body, { status: r.status, statusText: r.statusText, headers: h });
};
/** une demande vers l'extérieur : refusée, sauf un modèle demandé par l'installateur (la page, elle, n'en a pas le droit : sa propre règle l'arrête avant) */
const dehors = async e => { const u = new URL(e.request.url), c = e.clientId && await self.clients.get(e.clientId); return e.request.method === 'GET' && /(^|\.)(huggingface\.co|hf\.co)$/.test(u.hostname) && (c?.type !== 'worker' || new URL(c.url).pathname.endsWith('/ateliers/installateur.js')) ? fetch(e.request) : Response.error(); };
// « Partager » depuis le dictaphone : le son attend ici le temps d'ouvrir l'appli, qui le range dans le coffre et efface cette copie.
const recevoir = async r => { const F = (await r.formData()).getAll('son').filter(f => f instanceof File), c = await caches.open('partage-souffleur'); for (const [i, f] of F.entries()) await c.put('./partage/' + i, new Response(f, { headers: { 'X-Nom': encodeURIComponent(f.name), 'Content-Type': f.type || 'application/octet-stream' } })); return Response.redirect('./?partage', 303); };
self.addEventListener('fetch', e => {
  if (e.request.method === 'POST' && new URL(e.request.url).pathname === new URL('./partage', self.registration.scope).pathname) return e.respondWith(recevoir(e.request).catch(() => Response.redirect('./?partage', 303)));
  const r = e.request, u = new URL(r.url); if (u.origin !== location.origin) { if (/^https?:$/.test(u.protocol)) e.respondWith(dehors(e)); return; } if (r.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  // la page qui reçoit une pièce, et celle du déménagement, doivent pouvoir parler à une autre fenêtre : elles ne sont pas isolées
  const seule = u.pathname.match(/\/((?:recevoir|demenager)\.html)$/)?.[1]; if (seule) return e.respondWith(fetch(r).then(x => { if (x.ok) { const y = x.clone(); caches.open(CACHE).then(c => c.put(seule, y)); } return x; }).catch(() => caches.match(seule)));
  const cle = r.mode === 'navigate' ? new Request('./') : r, chemin = u.pathname;
  // les gros moteurs ne changent que quand on change leur nom : la copie gardée suffit
  if (/\/moteur\/.*\.wasm$/.test(u.pathname)) return e.respondWith(caches.match(cle).then(m => m || fetch(r).then(x => { if (x.ok) { const y = x.clone(); caches.open(CACHE).then(c => c.put(cle, y)); } return x; })).then(x => isoler(x, chemin)));
  e.respondWith(fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(x => { if (x.ok) { const y = x.clone(); caches.open(CACHE).then(c => c.put(cle, y)); } return x; }).catch(() => caches.match(cle, { ignoreSearch: true }).then(m => m || Response.error())).then(x => isoler(x, chemin)));
});
