/* ── les têtes ──────────────────────────────────────────────
   Un portrait est une liste d'aplats : [couleur, tracé, { s: épaisseur }]. « @ » prend la couleur du personnage.
   Il vient d'une photo (dessinée sur l'appareil puis oubliée) ou d'un tirage au hasard. */
const PEAUX = ['#f3d3bd', '#eabf9f', '#d9a27c', '#c68a5e', '#a86f45', '#87532f', '#643b22', '#47291a'];
const CHEVEUX = ['#1d1512', '#3a251a', '#5e3b22', '#8a5a2e', '#b98a45', '#d9b56a', '#8c3b1c', '#8f8f8d', '#d8d5cf', '#2b2b38'];
function tirage(g) { let s = g >>> 0 || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const assombrir = (c, k) => '#' + [1, 3, 5].map(i => Math.round(Math.min(255, parseInt(c.slice(i, i + 2), 16) * k)).toString(16).padStart(2, '0')).join('');
/** une tête inventée, toujours la même pour un même numéro ; o force certains traits */
function teteAuHasard(g, o = {}) {
  const r = tirage(g), ch = L => L[Math.floor(r() * L.length)], p = o.peau ?? ch(PEAUX), c = o.cheveux ?? ch(PEAUX.indexOf(p) > 3 && r() < .9 ? ['#1d1512', '#2b2b38', '#3a251a', '#1d1512', '#8f8f8d', '#d8d5cf'] : CHEVEUX), coupe = o.coupe ?? ch(['court', 'brosse', 'carre', 'long', 'chignon', 'boucles', 'frange', 'chauve', 'raie', 'bonnet']), barbe = o.barbe ?? (/carre|long|chignon|frange/.test(coupe) ? 0 : ch([0, 0, 0, 1, 2, 3])), lun = o.lunettes ?? r() < .25;
  const a = 19.5 + r() * 3, y = 49, t = y - 25 - r() * 2, b = y + 23.5 + r() * 2.5, m = .5 + r() * .3, L = 50 - a, D = 50 + a, T = [], met = (c, d, o) => T.push(o ? [c, d, o] : [c, d]), S = (...v) => v.map(x => typeof x === 'number' ? Math.round(x * 10) / 10 : x).join(' '), ombre = assombrir(p, .82), noir = assombrir(c, .74), clair = assombrir(c, 1.28);
  // derrière la tête
  if (coupe === 'long') met(c, S('M', L - 5, y - 6, 'C', L - 8, t - 12, D + 8, t - 12, D + 5, y - 6, 'C', D + 8, y + 14, D + 9, 82, D + 3, 96, 'L', L - 3, 96, 'C', L - 9, 82, L - 8, y + 14, L - 5, y - 6, 'Z'));
  if (coupe === 'carre' || coupe === 'frange') met(c, S('M', L - 5, y - 6, 'C', L - 8, t - 12, D + 8, t - 12, D + 5, y - 6, 'C', D + 7, y + 8, D + 7, y + 18, D + 4, y + 25, 'C', 60, y + 30, 40, y + 30, L - 4, y + 25, 'C', L - 7, y + 18, L - 7, y + 8, L - 5, y - 6, 'Z'));
  if (coupe === 'chignon') met(c, S('M', 50, t - 17, 'C', 62, t - 17, 63, t - 1, 50, t - 1, 'C', 37, t - 1, 38, t - 17, 50, t - 17, 'Z'));
  if (coupe === 'boucles') { let d = ''; for (let i = 0; i < 13; i++) { const q = Math.PI * (1.12 + i / 12 * -1.24) , x = 50 + Math.cos(q) * (a + 3.5), z = y - 7 - Math.sin(q) * 23, R = 7.2; d += S('M', x - R, z, 'a', R, R, 0, 1, 0, 2 * R, 0, 'a', R, R, 0, 1, 0, -2 * R, 0, 'Z'); } met(c, d); }
  // épaules, cou, oreilles, visage
  met('@', S('M', 12, 101, 'C', 15, 86, 32, 84, 41, 79.5, 'L', 59, 79.5, 'C', 68, 84, 85, 86, 88, 101, 'Z')); met(ombre, S('M', 41, y + 16, 'L', 59, y + 16, 'L', 60, 81, 'C', 56, 87, 44, 87, 40, 81, 'Z'));
  if (coupe !== 'boucles') for (const [x, s] of [[L, -1], [D, 1]]) met(p, S('M', x - s, y - 4, 'C', x + s * 5, y - 7, x + s * 5.5, y + 5, x + s * .5, y + 7, 'Z'));
  const v = (u = 0) => S('M', 50, t, 'C', 50 + a * .8, t, D + .5, y - 14, D, y + 2, 'C', D - .6, y + 13, 50 + a * m, b, 50, b); met(p, v() + S('C', 50 - a * m, b, L + .6, y + 13, L, y + 2, 'C', L - .5, y - 14, 50 - a * .8, t, 50, t, 'Z'));
  // barbe : 1 pleine, 2 moustache, 3 bouc
  if (barbe === 1) met(c, S('M', L + .2, y + 3, 'C', L + 3, y + 10, 39, y + 12.4, 43, y + 12, 'C', 46, y + 10.4, 54, y + 10.4, 57, y + 12, 'C', 61, y + 12.4, D - 3, y + 10, D - .2, y + 3, 'C', D + .4, y + 16, 50 + a * m + 2, b + 2.4, 50, b + 2.4, 'C', 50 - a * m - 2, b + 2.4, L - .4, y + 16, L + .2, y + 3, 'Z'));
  if (barbe === 2) met(c, S('M', 50, y + 11.6, 'C', 52, y + 9.6, 56, y + 10.4, 57.5, y + 12.6, 'C', 58.400, y + 13.6, 59.6, y + 13, 60.4, y + 12, 'C', 60.6, y + 15.6, 54.5, y + 16.6, 50, y + 13.8, 'C', 45.5, y + 16.6, 39.4, y + 15.6, 39.6, y + 12, 'C', 40.4, y + 13, 41.6, y + 13.6, 42.5, y + 12.6, 'C', 44, y + 10.4, 48, y + 9.6, 50, y + 11.6, 'Z'));
  if (barbe === 3) met(c, S('M', 43.5, y + 20, 'C', 47, y + 21.6, 53, y + 21.6, 56.5, y + 20, 'C', 57, b, 53, b + 3.4, 50, b + 3.4, 'C', 47, b + 3.4, 43, b, 43.500, y + 20, 'Z'));
  // un nez discret, des joues roses, des yeux ronds et un sourire
  const e = 8.2 + r() * 1.4, sombre = parseInt(p.slice(1, 3), 16) < 130, sour = .9 + r() * .5, h = r() * 1.2, rx = 2.35, ry = 3 + r() * .4, O = (x, z, u, v) => S('M', x - u, z, 'a', u, v, 0, 1, 0, 2 * u, 0, 'a', u, v, 0, 1, 0, -2 * u, 0, 'Z'), lev = assombrir(p, .55).replace(/^#(..)/, (_, q) => '#' + Math.min(255, parseInt(q, 16) + 44).toString(16).padStart(2, '0'));
  for (const s of [-1, 1]) met(sombre ? '#b8452f' : '#ee6f62', O(50 + s * (e + 4), y + 10, 4, 3.1), { o: sombre ? .3 : .26 }); met(assombrir(p, .66), S('M', 48, y + 7.4, 'Q', 50, y + 9.8, 52, y + 7.4), { s: 1.5 });
  const sy = y + (barbe === 2 ? 16.6 : 14.6); met(barbe === 1 ? '#f0b3a4' : lev, S('M', 44, sy, 'C', 46.500, sy + 4.4 * sour, 53.500, sy + 4.4 * sour, 56, sy), { s: 1.9 });
  if (lun) for (const s of [-1, 1]) met('#ffffff', O(50 + s * e, y + 1, 6.9, 6.3), { o: .28 });
  for (const s of [-1, 1]) { const x = 50 + s * e; met('#2a1712', O(x, y + .6, rx, ry)); met('#ffffff', O(x - .8, y - .6, .8, .8)); met(coupe === 'chauve' || c === '#d8d5cf' ? assombrir(p, .55) : noir, S('M', x - s * 4.4, y - 5.6 - h, 'Q', x + s * .3, y - 8.8 - h, x + s * 4.6, y - 5.2 - h), { s: 2 }); }
  // cheveux devant
  const X = L - 2, Z = D + 2, dome = S('M', X, y - 1, 'C', X - 3, t - 1, 50 - a * .75, t - 9, 50, t - 9, 'C', 50 + a * .75, t - 9, Z + 3, t - 1, Z, y - 1);
  if (coupe === 'court') met(c, dome + S('C', Z - 1, y - 8, Z - 4, y - 14, Z - 8, y - 15.5, 'C', 58, y - 13, 44, y - 14, L + 8, y - 18.5, 'C', L + 3, y - 14, L, y - 8, X, y - 1, 'Z'));
  if (coupe === 'raie') { met(c, dome + S('C', Z - 1, y - 8, Z - 3, y - 13, Z - 5, y - 15, 'C', 60, y - 15.5, 48, y - 17, 42, y - 24, 'C', 40, y - 18, L + 5, y - 15, X, y - 1, 'Z')); met(clair, S('M', 44, t - 4, 'C', 54, t - 8, 64, t - 2, Z - 2, y - 13, 'C', 62, t + 3, 54, t - 1, 44, t - 4, 'Z')); }
  if (coupe === 'brosse') met(c, S('M', X, y - 3, 'C', X - 1, y - 14, L + 2, t - 6, L + 5, t - 8, 'L', L + 9, t - 5, 'L', 42, t - 11, 'L', 47, t - 6, 'L', 52, t - 12, 'L', 57, t - 6, 'L', 62, t - 10, 'L', D - 4, t - 5, 'L', D - 1, t - 7, 'C', D + 1, t, Z + 1, y - 14, Z, y - 3, 'C', Z - 2, y - 10, Z - 4, y - 14, Z - 7, y - 16, 'C', 58, y - 18, 42, y - 18, L + 5, y - 16, 'C', L + 2, y - 14, L, y - 10, X, y - 3, 'Z'));
  if (coupe === 'long' || coupe === 'carre') { met(c, dome + S('C', Z - 2, y - 10, 62, y - 13, 52, t - 1, 'C', 42, y - 12, L + 3, y - 10, X, y + 6, 'Z')); met(clair, S('M', 53, t - 6, 'C', 63, t - 4, D - 1, y - 14, D + 1, y + 4, 'C', D + 3.500, y - 12, 66, t - 8, 53, t - 6, 'Z')); }
  if (coupe === 'frange') { met(c, dome + S('L', Z - 2.500, y - 8, 'C', 60, y - 10.5, 40, y - 10.5, L + .5, y - 8, 'Z')); met(noir, S('M', 41, t - 5, 'L', 40, y - 10, 'M', 50, t - 6, 'L', 50, y - 10.3, 'M', 59, t - 5, 'L', 60, y - 10), { s: .8 }); }
  if (coupe === 'chignon') met(c, dome + S('C', Z - 1, y - 10, Z - 6, y - 17, 50, y - 19, 'C', L + 6, y - 17, L + 1, y - 10, X, y - 1, 'Z'));
  if (coupe === 'boucles') { let d = ''; for (let i = 0; i < 7; i++) { const x = L + 1 + i * (2 * a - 2) / 6, z = t + 2 + Math.abs(i - 3) * 1.8, R = 5.4; d += S('M', x - R, z, 'a', R, R, 0, 1, 0, 2 * R, 0, 'a', R, R, 0, 1, 0, -2 * R, 0, 'Z'); } met(c, d); }
  if (coupe === 'bonnet') { const q = ch(['#2f5706', '#a34700', '#0a3bb5', '#4d5a75', '#93172a']); met(q, S('M', X - 1, y - 11, 'C', X - 3, t - 9, 40, t - 15, 50, t - 15, 'C', 60, t - 15, Z + 3, t - 9, Z + 1, y - 11, 'Z')); met(assombrir(q, .75), S('M', X - 2, y - 10, 'C', 40, y - 15.5, 60, y - 15.5, Z + 2, y - 10, 'L', Z + 2, y - 16, 'C', 60, y - 21, 40, y - 21, X - 2, y - 16, 'Z')); }
  if (lun) { for (const s of [-1, 1]) met('#241a17', O(50 + s * e, y + 1, 6.9, 6.3), { s: 1.5 }); met('#241a17', S('M', 50 - e + 6.9, y, 'Q', 50, y - 1.6, 50 + e - 6.9, y), { s: 1.5 }); }
  return { v: 1, t: T };
}
const COULEUR = /^(@|#[0-9a-f]{6})$/i, TRACE = /^[MLHVCSQTAZmlhvcsqtaz0-9 .,-]{1,20000}$/;
/** un portrait venu d'un fichier est vérifié avant d'être dessiné */
const teteSure = t => t && Array.isArray(t.t) && t.t.length < 90 && t.t.every(l => Array.isArray(l) && COULEUR.test(l[0]) && TRACE.test(l[1])) ? { v: 1, t: t.t.map(l => l[2] ? [l[0], l[1], { ...(l[2].s ? { s: Math.min(4, +l[2].s || 1) } : {}), ...(l[2].o ? { o: Math.min(1, +l[2].o || 1) } : {}) }] : [l[0], l[1]]) } : null;
const COULEURS = ['#b0122e', '#0a3bb5', '#8a6014', '#890ad1', '#176c7c', '#d0098f', '#2f5706', '#2a231d', '#a34700', '#4d5a75'];
let nRond = 0;
/** le portrait dans son médaillon, ou la lettre du personnage tant qu'il n'en a pas */
function medaillon(q, taille = 44) {
  const c = COULEURS[q.c % 10], n = 'rond' + ++nRond, s = svg('svg', { viewBox: '0 0 100 100', width: taille, height: taille, class: 'tete', 'aria-hidden': 'true' });
  if (!q.tete) { s.append(svg('circle', { cx: 50, cy: 50, r: 49, fill: c }), Object.assign(svg('text', { x: 50, y: 69, 'text-anchor': 'middle', fill: '#fff', class: 'initiale', 'font-size': 56, 'font-weight': 700, 'font-family': 'Georgia, serif' }), { textContent: [...(q.n || '?')][0].toUpperCase() })); return s; }
  s.append(svg('clipPath', { id: n }, svg('circle', { cx: 50, cy: 50, r: 49 })), svg('g', { 'clip-path': `url(#${n})` }, svg('rect', { width: 100, height: 100, fill: '#fdfcfa' }), svg('rect', { width: 100, height: 100, fill: c, opacity: .24 }), q.tete.t.map(([k, d, o]) => o?.s ? svg('path', { d, fill: 'none', stroke: k === '@' ? c : k, 'stroke-width': o.s, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: o.o }) : svg('path', { d, fill: k === '@' ? c : k, opacity: o?.o })))); return s;
}
/* dans le livre, la même tête revient des centaines de fois : on la dessine une fois, puis on la réemploie */
const TETES = new Map();
function teteDe(k, taille = 40) {
  const q = P.qui[k], cle = JSON.stringify([q.c, q.tete ? q.tete.t.length + q.tete.t.map(l => l[1].length).join() + q.tete.t[0]?.[1] : q.n?.[0]]); let t = TETES.get(cle);
  if (!t) { const s = medaillon(q, 132); s.setAttribute('xmlns', 'http://www.w3.org/2000/svg');  t = { url: URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)], { type: 'image/svg+xml' })) }; TETES.set(cle, t); }
  return el('img', { class: 'tete', src: t.url, width: taille, height: taille, alt: '', draggable: 'false' });
}
coffre.ferme.add(() => { for (const t of TETES.values()) URL.revokeObjectURL(t.url); TETES.clear(); });

/* ── faire le portrait de quelqu'un ─────────────────────────
   L'image vient de la caméra ouverte dans l'appli : elle ne passe pas par la galerie du téléphone, n'est jamais enregistrée,
   et disparaît dès que le dessin est fait. */
const Portraitiste = {
  w: null, n: 0, att: new Map(),
  async pret(sur) { if (!(await Oreille.presents()).visages) await Oreille.installer(['visages'], sur); },
  dessiner(img) { // ImageData → tête, ou null si aucun visage
    this.w ||= Object.assign(new Worker('ateliers/visage-atelier.js', { type: 'module' }), { onmessage: e => { const a = this.att.get(e.data.n); this.att.delete(e.data.n); e.data.err ? a?.[1](Error(e.data.err)) : a?.[0](e.data.r); } });
    return new Promise((r, j) => { this.att.set(++this.n, [r, j]); this.w.postMessage({ n: this.n, d: img.data, w: img.width, h: img.height }, [img.data.buffer]); });
  },
};
/** choisit une tête : caméra, image ou hasard. Appelle sur(tete) quand elle est choisie. */
function choisirTete(q, sur, { titre = 'Sa tête', retour, sans } = {}) {
  let flux = null, vid, tour = Math.floor(Math.random() * 1e6), trouvee = null; const rond = el('div', { class: 'viseur', style: `--c:${COULEURS[q.c % 10]}` }), dit = el('p', { class: 'dit', role: 'status' }), bas = el('div', { class: 'pied' });
  const couper = () => { flux?.getTracks().forEach(t => t.stop()); flux = null; }, quitter = f => { couper(); f?.(); };
  const montrer = t => { trouvee = t; rond.replaceChildren(medaillon({ ...q, tete: t }, 220)); bas.replaceChildren(el('button', { class: 'puce', onclick: camera }, ic('photo', 22), 'Refaire'), el('button', { class: 'principal', onclick: () => quitter(() => sur(t)) }, 'Garder cette tête')); };
  const lire = async source => { // vidéo ou image → 640 pixels de côté au plus
    const L = source.videoWidth || source.width, H2 = source.videoHeight || source.height, k = Math.min(1, 640 / Math.max(L, H2)), c = el('canvas'); c.width = Math.round(L * k); c.height = Math.round(H2 * k); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(source, 0, 0, c.width, c.height); const img = g.getImageData(0, 0, c.width, c.height); c.width = c.height = 0; couper();
    rond.replaceChildren(el('span', { class: 'attente' })); dit.textContent = 'Je dessine…'; bas.replaceChildren();
    try { await Portraitiste.pret(p => dit.textContent = `J’installe mes crayons, une seule fois : ${Math.round(p * 100)} %`); dit.textContent = 'Je dessine…'; const t = await Portraitiste.dessiner(img); if (!t) { dit.textContent = 'Je ne vois pas de visage. Un peu plus de lumière, de face ?'; return camera(true); } dit.textContent = ''; montrer({ v: 1, t: t.t }); } catch (x) { console.error(x); dit.textContent = ERREURS[x.message] || 'Le dessin n’a pas marché. Essaie « Au hasard ».'; boutons(); }
  };
  const fichier = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => { const f = e.target.files[0]; if (!f) return; try { const b = await createImageBitmap(f, { imageOrientation: 'from-image' }); await lire(b); b.close(); } catch { dit.textContent = 'Cette image ne s’ouvre pas.'; } } });
  const boutons = () => bas.replaceChildren(el('button', { class: 'puce', onclick: () => { couper(); dit.textContent = ''; montrerHasard(); } }, ic('de', 22), 'Au hasard'), el('button', { class: 'puce', 'aria-label': 'Choisir une image', onclick: () => fichier.click() }, ic('ouvrir', 22)), flux ? el('button', { class: 'principal', onclick: () => lire(vid) }, ic('photo', 22), 'Dessine-moi') : el('button', { class: 'principal', onclick: () => camera() }, ic('photo', 22), 'Ouvrir la caméra'));
  const montrerHasard = () => { montrer(teteAuHasard(++tour)); bas.firstChild.replaceWith(el('button', { class: 'puce', onclick: montrerHasard }, ic('de', 22), 'Une autre')); };
  async function camera(garderMot) {
    couper(); if (garderMot !== true) dit.textContent = ''; try { flux = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 960 } } }); if (!rond.isConnected) return couper(); vid = el('video', { autoplay: true, muted: true, playsinline: true }); vid.muted = true; vid.srcObject = flux; rond.replaceChildren(vid); await vid.play().catch(() => 0); } catch { rond.replaceChildren(medaillon(q, 220)); if (garderMot !== true) dit.textContent = 'La caméra est fermée. Tu peux choisir une image, ou un visage au hasard.'; } boutons();
  }
  volet(titre, [el('div', { class: 'portrait' }, rond, dit), fichier, bas, sans ? el('button', { class: 'discret', onclick: () => quitter(sans) }, 'Sans portrait') : null], { sur: couper, retour: retour && (() => quitter(retour)) }); rond.append(medaillon(q, 220)); if (trouvee) montrer(trouvee); else camera();
}
