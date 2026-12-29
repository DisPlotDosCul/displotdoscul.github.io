'use strict';
/* ── ce que l'appli installe, et les réglages ───────────────
   L'essentiel d'abord : écrire, et reconnaître qui parle. C'est tout ce qu'il faut. Le reste s'ajoute si on en a envie, et s'enlève. */
const enPoids = o => o >= 1e9 ? (o / 1e9).toFixed(1).replace('.', ',') + ' Go' : Math.max(1, Math.round(o / 1e6)) + ' Mo';
const Morceaux = {
  en: null,
  liste: () => [
    { g: 'oreille', t: 'Écrire', s: 'Les mots, et qui les dit' },
    { g: 'troupe', t: 'Voix de comédiens', s: 'Sans elles, la voix du téléphone lit' },
    { g: 'visages', t: 'Portraits', s: 'Une photo devient un dessin' },
    { g: 'dico', t: 'Espagnol', s: 'Pour le traduire en français', si: !('Translator' in self) },
    { g: 'grande', t: 'Écoute approfondie', s: 'Moins d’erreurs, mais plus lente', si: grandOrdi() },
  ],
  async installer(g) {
    if (this.en) return mot('Une installation à la fois.'); if (Plumes.f && Oreille.inst) return mot('Attends la fin de l’installation en cours.'); this.en = { g, p: 0 }; this.revoir();
    try { await Oreille.installer([g], p => { this.en.p = p; const b = $('#volet i.pose'); if (b) { b.style.width = p * 100 + '%'; b.parentNode.nextSibling.textContent = Math.floor(p * 100) + ' %'; } }); this.en = null; if (g === 'troupe') { await NAT.presente(); echauffer(); } mot('C’est installé.'); }
    catch (x) { this.en = null; if (x.message !== 'arrêt') mot(ERREURS[x.message] || 'L’installation s’est arrêtée. Réessaie.', 8000); } this.revoir();
  },
  async retirer(g) { await Oreille.demander('oublier', { groupe: g }); if (g === 'troupe') { NAT.la = NAT.ok = false; NAT.pret = null; NAT.w?.terminate(); } this.revoir(); },
  revoir() { if ($('#volet').getAttribute('aria-label') === 'Place et options' && !$('#volet').hidden) this.ouvrir(); },
  async ouvrir() {
    const R3 = await import('../ateliers/reserve.js'), la = await R3.presents().catch(() => ({})), O = await R3.occupe().catch(() => ({})), place = await navigator.storage?.estimate?.().catch(() => null), L = this.liste().filter(m => la[m.g] || m.si !== false), rang = m => {
      const pose = this.en?.g === m.g, b = pose ? el('div', { class: 'pose' }, el('div', { class: 'avance' }, el('i', { class: 'pose', style: `width:${this.en.p * 100}%` })), el('small', {}, Math.floor(this.en.p * 100) + ' %')) : la[m.g] ? el('button', { class: 'puce petite', disabled: m.g === 'oreille' && !!Plumes.f, onclick: () => m.g === 'oreille' ? demander('Retirer l’essentiel ?', 'Tes pièces restent. Pour en écrire d’autres, il faudra le réinstaller.', 'Retirer', () => this.retirer(m.g).then(() => this.ouvrir())) : this.retirer(m.g) }, 'Retirer') : el('button', { class: 'puce petite', onclick: () => this.installer(m.g) }, 'Installer');
      return el('div', { class: 'rang morceau' }, el('span', {}, m.t, el('small', { class: 'gris' }, m.s), el('small', { class: 'poids' }, la[m.g] ? enPoids(O[m.g]) + ' ici' : enPoids(R3.poids(m.g)) + ' à télécharger')), b);
    };
    volet('Place et options', [el('p', { class: 'etq' }, 'L’essentiel'), ...L.slice(0, 1).map(rang), el('p', { class: 'etq' }, 'En plus, si tu veux'), ...L.slice(1).map(rang),
      place ? el('p', { class: 'dit' }, `En tout, avec tes pièces : ${enPoids(place.usage)}${place.usage < 1e9 && place.usage > 1e8 ? `, soit ${(place.usage / 1e9).toFixed(1).replace('.', ',')} Go` : ''}.`) : null,
      el('div', { class: 'pied' }, this.en ? el('button', { class: 'puce', onclick: () => Oreille.arretInst?.() }, 'Arrêter') : null, el('button', { class: 'principal', onclick: ouvrirReglages }, 'C’est bon'))], { retour: ouvrirReglages });
  },
};

/* ── réglages ───────────────────────────────────────────── */
async function ouvrirReglages() {
  const place = await navigator.storage?.estimate?.().catch(() => null), accord = await import('../ateliers/reserve.js').then(m => m.json('accord.json')).catch(() => null);
  volet('Réglages', [
    Maison.installee || Maison.sue && !invite ? null : lien('installer', 'Installer l’appli', 'Son icône parmi tes autres applis', installer), Maison.android && Maison.nom !== 'Chrome' ? lien('ouvrir', 'Ouvrir dans Chrome', 'Ici, c’est ' + Maison.nom, () => Maison.chrome()) : null,
    lien('reglages', 'Place et options', place ? enPoids(place.usage) + ' ici' : 'Ajouter, retirer', () => Morceaux.ouvrir()),
    coffre.ouvert ? lien('voix', 'Les cartes de voix', 'La tienne, celles de tes proches', () => Carnet.cartes()) : null, coffre.ouvert ? lien('livre', 'Ce que j’ai appris', 'Les mots et tes corrections', () => Carnet.montrer()) : null,
    lien('cadenas', 'Rien ne sort d’ici', 'Fais l’essai toi-même', () => etancheite()), lien('table', 'Toutes les applis', null, () => { location.href = '../'; }), Bibli.L.length ? lien('gomme', 'Tout effacer', 'Les pièces, les sons, les portraits', () => demander('Tout effacer ?', 'Tes pièces disparaissent de cet appareil, pour toujours. Les copies rangées ailleurs restent.', 'Tout effacer', toutEffacer, { grave: true })) : null,
    accord || place ? el('p', { class: 'dit' }, accord?.gpu ? 'Calcul : carte graphique.' : crossOriginIsolated ? `Calcul : ${navigator.hardwareConcurrency || 2} cœurs${accord?.vite ? ', moteur rapide' : ''}.` : 'Calcul : un seul cœur.') : null,
  ]);
}
