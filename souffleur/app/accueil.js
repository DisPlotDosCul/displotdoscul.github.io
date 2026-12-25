/* ── les écrans ─────────────────────────────────────────────
   accueil (la bibliothèque), livre, micro, ecriture, table (la soirée) */
function allerVue(v, { garder = false } = {}) {
  const avant = vueActuelle; vueActuelle = v; document.body.dataset.vue = v; fermer(); if (avant === 'livre' && v !== 'livre') { arreter(); ecrireMaintenant(); refermerLivrets(); } if (avant === 'micro' && v !== 'micro') { document.body.classList.remove('nuit'); Micro.quitter(); }
  if (!garder) { if (v === 'accueil') { if (history.state?.v) history.replaceState(null, ''); } else history[history.state?.v ? 'replaceState' : 'pushState']({ v }, ''); }
  if (v === 'accueil') Bibli.montrer(); if (v === 'livre') misenpage(); if (v === 'micro') Micro.reveiller(); Micro.temoin(); Plumes.montrer(true);
}
/* le bouton « retour » du téléphone ferme ce qui est ouvert, sans quitter l'appli ni couper un enregistrement */
addEventListener('popstate', () => {
  if (!$('#volet').hidden) { fermer(); if (vueActuelle !== 'accueil') history.pushState({ v: vueActuelle }, ''); return; }
  if (vueActuelle === 'livre' && R.edition) { history.pushState({ v: 'livre' }, ''); return editer(false); }
  if (vueActuelle !== 'accueil') allerVue('accueil', { garder: true });
});

/* ── ouvrir le coffre ───────────────────────────────────── */
let ouverture; const ouvrirCoffre = () => ouverture ||= coffre.preparer().then(async ok => { if (ok) { await Bibli.charger(); Bibli.montrer(); Plumes.tourner(); } return ok; }).catch(x => { console.error(x); ouverture = null; return false; });
/** rend vrai quand on peut ranger et lire. Seule exception : un coffre d'avant, fermé par un code, qu'il faut donner une dernière fois. */
async function coffreOuvert() {
  if (coffre.ouvert || await ouvrirCoffre()) return true; if (!await coffre.lire('serrure').catch(() => null)) { mot('Ce navigateur refuse de ranger quoi que ce soit. Sors de la navigation privée.', 9000); return false; }
  return new Promise(fini => {
    let ok = false; const dit = el('p', { class: 'dit', role: 'status' }, 'Ensuite, l’appli s’ouvrira toujours sans code.'), c = el('input', { class: 'champ code', type: 'password', autocomplete: 'off', 'aria-label': 'Ton ancien code', placeholder: 'Ton ancien code', enterkeyhint: 'done' }), b = el('button', { class: 'principal' }, 'Ouvrir pour de bon');
    b.onclick = async () => { if (!c.value || b.disabled) return; b.disabled = true; dit.textContent = 'J’ouvre…'; if (await coffre.liberer(c.value)) { ok = true; ouverture = null; await ouvrirCoffre(); fermer(); return mot('C’est ouvert. Tu n’auras plus jamais de code à donner.', 6000); } b.disabled = false; dit.textContent = 'Ce n’est pas ce code.'; c.value = ''; c.focus(); }; c.onkeydown = e => { if (e.key === 'Enter') b.click(); };
    volet('Ton code, une dernière fois', [c, dit, el('div', { class: 'pied' }, b), el('button', { class: 'discret', onclick: () => demander('Repartir de zéro ?', 'Sans ce code, les pièces rangées avant ne peuvent plus s’ouvrir. Elles seront effacées.', 'Tout effacer', toutEffacer, { grave: true }) }, 'Je ne l’ai plus')], { sur: () => fini(ok) }); c.focus();
  });
}
async function toutEffacer() { Oreille.tuer(); await coffre.detruire(); try { localStorage.removeItem('souffleur-reglages'); } catch { /* rien */ } location.reload(); }
document.addEventListener('visibilitychange', () => { if (document.hidden) ecrireMaintenant(); });

/* ── la bibliothèque ────────────────────────────────────── */
/* fiche : id, titre, date, duree, tetes, langues, mode 'impro' | 'soiree' (soiree : 1 dans les anciennes), part et rang pendant l'écriture,
   etat 'table' (on s'inscrit) | 'enCours' (on enregistre) | 'son' (à écrire) | 'attente' | 'ecriture' | 'question' | 'pret' */
const inscrits = f => f.mode || (f.soiree ? 'soiree' : null);
const Bibli = {
  L: [],
  async charger() { this.L = await coffre.sortir('catalogue') || []; for (const f of [...this.L]) { if (f.etat === 'enCours' && Micro.id !== f.id) await this.reparer(f).catch(console.error); else if (f.etat === 'ecriture') { const p = await coffre.sortir('p/' + f.id).catch(() => null); if (p && !await coffre.lire('e/' + f.id)) await this.noter(p); } } },
  /** met une fiche à jour, même si la bibliothèque a été refermée puis rouverte entre-temps */
  maj(f, o) { Object.assign(f, o); const g = this.fiche(f.id); if (g && g !== f) Object.assign(g, o); return g ? this.garder() : null; },
  garder() { return coffre.ouvert ? coffre.garder('catalogue', this.L) : null; },
  fiche(i) { return this.L.find(f => f.id === i); },
  async creer(o) { const f = { id: id(), date: Date.now(), duree: 0, etat: 'son', tetes: [], ...o }; this.L.unshift(f); await this.garder(); return f; },
  async noter(p) { const f = this.fiche(p.id); if (!f) return; f.titre = p.titre; f.etat = 'pret'; f.tetes = Object.values(p.qui).slice(0, 5).map(q => ({ n: q.n.slice(0, 1), c: q.c, tete: q.tete || null })); for (const k of ['part', 'rang', 'essais']) delete f[k]; await this.garder(); },
  /** l'appli s'est arrêtée en plein enregistrement : on récupère tout ce qui était déjà rangé */
  async reparer(f) { await signalPret; const K = (await coffre.cles(`s/${f.id}/`)).map(k => +k.split('/')[2]).sort((a, b) => a - b); if (!K.length) { this.L = this.L.filter(x => x !== f); return this.garder(); } const e = {}, N = []; let n = 0; for (const k of K) { const m = await coffre.sortir(`s/${f.id}/${k}`); const x = Signal.enReels(m); Signal.passeHaut(x, e); N.push(Signal.niveaux(x)); n = k * MORCEAU + m.length; } const niv = new Float32Array(N.reduce((s, m) => s + m.length, 0)); let o = 0; for (const m of N) { niv.set(m, o); o += m.length; } await coffre.garder('n/' + f.id, { n, niv }); f.etat = 'son'; f.duree = n / SR; await this.garder(); mot('Un enregistrement interrompu a été récupéré.'); },
  effacer(i) { const f = this.fiche(i); demander(`Effacer « ${f?.titre || 'cette pièce'} » ?`, 'Le texte, le son et les portraits disparaissent de cet appareil, pour toujours.', 'Effacer', async () => { this.L = this.L.filter(x => x.id !== i); if (Plumes.f?.id === i) Plumes.suspendre(); if (P.id === i) P = { v: 1, titre: '', note: '', qui: {}, l: [] }; aSauver = null; for (const k of ['p/', 'n/', 'e/', 'i/', 'v/']) await coffre.oter(k + i); await coffre.oterTout(`s/${i}/`); await coffre.oterTout(`l/${i}/`); await this.garder(); allerVue('accueil'); mot('Effacé.'); }, { grave: true }); },
  options(f) {
    const e = f.etat, titre = () => { const c = el('input', { class: 'champ', value: f.titre, maxlength: 80, 'aria-label': 'Titre' }); volet('Le titre', [c, el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: async () => { f.titre = c.value.trim() || f.titre; await this.garder(); const p = await coffre.sortir('p/' + f.id); if (p) { p.titre = f.titre; await coffre.garder('p/' + f.id, p); } fermer(); this.montrer(); } }, 'C’est bon'))]); c.focus(); c.select(); };
    volet(f.titre, [
      e === 'pret' ? lien('livre', 'Ouvrir la pièce', null, () => ouvrirPiece(f.id)) : null, e === 'pret' ? lien('partager', 'Partager', null, () => ouvrirPiece(f.id, partage)) : null,
      e === 'son' ? lien('livre', f.part ? 'Continuer l’écriture' : 'Écrire la pièce', null, () => preparer(f)) : null, e === 'question' ? lien('livre', 'Répondre à la question', null, () => Plumes.repondre(f)) : null,
      e === 'ecriture' ? lien('pause', 'Mettre l’écriture en pause', null, () => { fermer(); Plumes.suspendre(); }) : null, e === 'attente' ? lien('pause', 'Ne pas l’écrire maintenant', null, async () => { f.etat = 'son'; delete f.rang; await this.garder(); fermer(); this.montrer(); }) : null,
      lien('reglages', 'Changer le titre', null, titre), e === 'pret' && f.duree && !inscrits(f) ? lien('micro', 'Réécrire depuis l’enregistrement', 'Le texte actuel sera remplacé', () => preparer(f)) : null, e === 'son' && !inscrits(f) ? lien('partager', 'L’écrire sur un ordinateur', 'Plus rapide si ton téléphone peine', () => copieDuSon(f)) : null, e === 'enCours' ? null : lien('gomme', 'Effacer', null, () => this.effacer(f.id))]);
  },
  sous(f) { return f.etat === 'pret' ? `${dateCourte(f.date)}, ${mmss(f.duree)}` : f.etat === 'enCours' ? 'en cours d’enregistrement' : f.etat === 'table' ? (f.mode === 'impro' ? 'les comédiens arrivent' : 'la table est mise') : f.etat === 'attente' ? 'attend son tour' : f.etat === 'question' ? 'une question avant de la lire' : f.etat === 'ecriture' ? (Plumes.f?.id === f.id ? Plumes.sous() : 'reprend…') : f.part ? `en pause à ${pourcent(f.part)}` : `à écrire, ${mmss(f.duree)}`; },
  ouvrir(f) { return f.etat === 'pret' ? ouvrirPiece(f.id) : f.etat === 'enCours' ? allerVue('micro') : f.etat === 'table' ? Soiree.ouvrir(f) : f.etat === 'question' ? Plumes.repondre(f) : f.etat === 'ecriture' || f.etat === 'attente' ? (Plumes.f?.id === f.id ? allerVue('ecriture') : (Plumes.tourner(), this.options(f))) : preparer(f); },
  montrer() {
    if (vueActuelle !== 'accueil') return; const M = [];
    const livret = (f, sous, faire) => el('li', { 'data-id': f.id }, el('button', { class: 'couverture' + (f.etat === 'ecriture' ? ' vive' : ''), onclick: faire }, el('span', { class: 't' }, typo(f.titre || 'Sans titre')), f.etat === 'ecriture' || f.part && f.etat !== 'pret' ? el('span', { class: 'avance' }, el('i', { style: `width:${(f.part || 0) * 100}%` })) : null, el('span', { class: 'tetes' }, (f.tetes || []).map(t => medaillon(t, 32))), el('small', {}, sous)), f.id ? el('button', { class: 'options', 'aria-label': 'Options de ' + f.titre, onclick: () => this.options(f) }, ic('points')) : null);
    for (const f of this.L) M.push(livret(f, this.sous(f), () => this.ouvrir(f)));
    $('#etagere').replaceChildren(...M, livret({ titre: 'Sept dans l’ascenseur', tetes: DEMO ? Object.values(DEMO.qui).slice(0, 5) : [] }, 'un exemple', () => ouvrirDemo()));
    if (!coffre.ouvert) coffre.lire('serrure').then(o => { $('#sous-cle').hidden = !o || coffre.ouvert; }).catch(() => 0); else $('#sous-cle').hidden = true; Micro.temoin();
  },
};
async function chargerDemo() { if (DEMO) return DEMO; const d = await (await fetch('demo/piece.json')).json(); BANDE = d.bande; for (const q of Object.values(d.piece.qui)) q.tete = teteAuHasard(...q.hasard); DEMO = d.piece; if (vueActuelle === 'accueil') Bibli.montrer(); return DEMO; }
async function ouvrirDemo() { await chargerDemo(); if (!P.demo) { P = structuredClone(DEMO); passe.length = 0; } Object.assign(R, { edition: false, vue: 'piece', lu: null, ecoute: 'voix' }); cur = 0; allerVue('livre'); chargerSon(P); }
async function ouvrirPiece(i, puis) { if (!await coffreOuvert()) return; const p = await coffre.sortir('p/' + i).catch(() => null); if (!p) return mot('Cette pièce ne s’ouvre pas.'); P = p; P.id = i; passe.length = 0; Object.assign(R, { edition: false, vue: 'piece', lu: null, ecoute: 'voix' }); cur = 0; allerVue('livre'); await chargerSon(P); if (P.neuve) return premiereFois(); puis?.(); }
/** la pièce vient d'être écrite : on lui donne des voix, on montre qui est qui, on traduit */
async function premiereFois() { delete P.neuve; if (gens().length && !P.soiree) await distribuer(); misenpage(); sauver(); distribution(); if (P.l.some(l => l.k === 'r' && !fr(l) && l.o && !l.f)) traduireTout(); }

/* ── installer ──────────────────────────────────────────── */
let invite = null;
const installee = () => { try { if (/[?&]appli/.test(location.search)) sessionStorage.setItem('appli', '1'); return !!sessionStorage.getItem('appli') || navigator.standalone === true; } catch { return false; } };
const montrerInstaller = () => { $('#b-installer').hidden = installee(); };
async function installer() {
  if (invite) { const i = invite; invite = null; i.prompt(); if ((await i.userChoice).outcome === 'accepted') { fermer(); mot('J’arrive parmi tes applis…', 8000); } return; }
  const a = navigator.userAgent, D = /iPhone|iPad/.test(a) ? ['Touche le bouton Partager de Safari.', 'Choisis « Sur l’écran d’accueil ».'] : /Android/.test(a) ? ['Ouvre cette page dans Chrome.', 'Touche ⋮, en haut à droite.', 'Choisis « Ajouter à l’écran d’accueil », puis « Installer ».'] : ['Ouvre cette page dans Chrome ou Edge.', 'Clique sur l’icône d’installation, au bout de la barre d’adresse.'];
  volet('Installer Le Souffleur', [el('ol', { class: 'pas' }, D.map(t => el('li', {}, t))), el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: fermer }, 'D’accord'))]);
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; montrerInstaller(); });
addEventListener('appinstalled', () => { invite = null; $('#b-installer').hidden = true; mot('Installée. Cherche Le Souffleur parmi tes applis.', 8000); });
/** un enregistrement envoyé par le bouton « Partager » d'une autre appli */
async function recevoirPartage() { if (!('caches' in self) || !await caches.has('partage-souffleur')) return []; const c = await caches.open('partage-souffleur'), F = []; if (/[?&]partage/.test(location.search)) for (const k of await c.keys()) { const r = await c.match(k); F.push(new File([await r.arrayBuffer()], decodeURIComponent(r.headers.get('X-Nom') || 'enregistrement'), { type: r.headers.get('Content-Type') || '' })); } await caches.delete('partage-souffleur'); return F; }

/* ── ouvrir un enregistrement ───────────────────────────── */
/** un import raté ne se tait jamais : il dit pourquoi, et reste à l'écran */
function echecImport(texte, x, f) { $('#mot').hidden = true; if (x) console.warn('import :', x); volet('L’import n’a pas marché', [el('p', { class: 'dit' }, texte), x || f ? el('p', { class: 'dit' }, el('small', {}, [f && `${f.name}, ${f.type || 'type inconnu'}, ${(f.size / 1e6).toFixed(1)} Mo`, x && `${x.name} : ${x.message}`].filter(Boolean).join('. '))) : null, el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: () => { fermer(); choisirFichiers(); } }, 'Choisir un autre fichier'))]); }
const illisible = x => /NotReadable|NotFound|Security|NotAllowed/.test(x?.name) ? 'Le téléphone ne laisse pas l’appli lire ce fichier. Copie-le dans « Téléchargements » avec l’appli Fichiers, puis choisis-le là.' : null;
async function importer(liste) {
  const F2 = [...liste]; if (!F2.length) return; const proteges = F2.filter(f => /\.souffleur$/i.test(f.name)); if (proteges.length) return Paquet.ouvrir(proteges[0]);
  const textes = F2.filter(f => /\.(html?|vtt|srt|txt|json)$/i.test(f.name)), sons = F2.filter(f => !textes.includes(f)); if (!await coffreOuvert()) return; mot('J’ouvre le fichier…', 600000); await signalPret; const titre = (sons[0] || textes[0]).name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 80); let f = null;
  try {
    if (sons[0]) {
      mot('J’ouvre l’enregistrement…', 600000); let g = null; const eveil = garderEveille();
      try { for await (const { x, p } of Tranches.lire(sons[0])) { if (!g) { f = await Bibli.creer({ titre, etat: 'enCours', date: sons[0].lastModified || Date.now() }); g = new Rangeur(f.id); } for (let i = 0; i < x.length; i += 30 * SR) { g.ajouter(x.subarray(i, i + 30 * SR)); await g.file; } mot(`Je l’ouvre et je le range : ${Math.round(p * 100)} %`, 600000); } } catch (x) { if (x.name === 'QuotaExceededError') throw x; if (!g || g.n < 2 * SR) { if (f) { Bibli.L = Bibli.L.filter(y => y !== f); await Bibli.garder(); } return echecImport(illisible(x) || (!sons[0].size ? 'Ce fichier est vide. S’il est dans un nuage (Drive, OneDrive), télécharge-le d’abord.' : sons[0].size > 3e8 ? 'Ce fichier est trop long pour cet appareil. Coupe-le en deux, ou ouvre-le sur un ordinateur.' : 'Je ne sais pas lire ce format de son.'), x, sons[0]); } mot('La fin du fichier est abîmée. Le début est gardé.', 6000); } finally { eveil(); }
      const { duree } = await g.finir(); f.duree = duree; f.etat = 'son'; await Bibli.garder();
    }
    if (textes.length) {
      const T = []; let piece = null, voix = null; for (const t of textes) { const r = lireTexte(t.name, await t.text()); if (r.piece) { piece = r.piece; voix = r.son; } else if (r.seg.length) T.push(r); } if (!piece && !T.length) return mot('Je n’ai trouvé aucune réplique dans ce fichier.');
      const p = piece || fusionner(T), t2 = piece ? piece.titre : titre; f ||= await Bibli.creer({ titre: t2 }); if (voix && !sons[0]) { const g = new Rangeur(f.id), x = await decoder(voix.buffer); for (let i = 0; i < x.length; i += 30 * SR) { g.ajouter(x.subarray(i, i + 30 * SR)); await g.file; } f.duree = (await g.finir()).duree; } p.id = f.id; p.titre = t2; p.muet = !sons[0] && !voix; await coffre.garder('p/' + f.id, p); await Bibli.noter(p); $('#mot').hidden = true; return ouvrirPiece(f.id, async () => { if (!piece && REC.la) { await distribuer(); misenpage(); sauver(); } distribution(); });
    }
    $('#mot').hidden = true; Bibli.montrer(); preparer(f);
  } catch (x) { echecImport(x.name === 'QuotaExceededError' ? 'Il n’y a pas assez de place sur cet appareil.' : illisible(x) || 'Ce fichier n’a pas pu être lu.', x, F2[0]); }
}

/* ── réglages ───────────────────────────────────────────── */
async function ouvrirReglages() {
  const G = await Oreille.presents().catch(() => ({})), noms = { oreille: 'Oreilles, pour écrire', troupe: 'Voix de comédiens', dico: 'Dictionnaire espagnol', visages: 'Crayons, pour les portraits' }, place = await navigator.storage?.estimate?.().catch(() => null), accord = await import('../ateliers/reserve.js').then(m => m.json('accord.json')).catch(() => null);
  volet('Réglages', [
    installee() ? null : lien('installer', 'Installer l’appli', 'Son icône parmi tes autres applis', installer),
    Object.keys(noms).some(g => G[g]) ? el('p', { class: 'etq' }, 'Installé sur cet appareil') : null, ...Object.keys(noms).filter(g => G[g]).map(g => el('div', { class: 'rang' }, el('span', { style: 'flex:1' }, noms[g], el('small', { class: 'gris' }, ' ' + POIDS[g] + ' Mo')), el('button', { class: 'puce petite', disabled: g === 'oreille' && !!Plumes.f, onclick: async () => { await Oreille.demander('oublier', { groupe: g }); if (g === 'troupe') { NAT.la = NAT.ok = false; NAT.pret = null; NAT.w?.terminate(); } ouvrirReglages(); } }, 'Retirer'))),
    place ? el('p', { class: 'dit' }, `L’appli occupe ${Math.round(place.usage / 1e6)} Mo ici. ` + (accord?.gpu ? 'Elle calcule avec la carte graphique.' : crossOriginIsolated ? `Elle calcule avec le processeur, ${navigator.hardwareConcurrency || 2} cœurs${accord?.vite ? ', moteur rapide' : ''}.` : 'Elle calcule sur un seul cœur.')) : null,
    lien('cadenas', 'Ce qui est protégé, et comment', null, () => { location.href = '../a-propos/#souffleur'; }), lien('table', 'Toutes les applis', null, () => { location.href = '../'; }), Bibli.L.length ? lien('gomme', 'Tout effacer', 'Les pièces, les sons, les portraits', () => demander('Tout effacer ?', 'Toutes tes pièces disparaissent de cet appareil, pour toujours. Les copies rangées ailleurs ne bougent pas.', 'Tout effacer', toutEffacer, { grave: true })) : null,
  ]);
}
