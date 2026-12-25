/* ── les écrans ─────────────────────────────────────────────
   accueil (la bibliothèque), livre, micro, ecriture, table (la soirée) */
function allerVue(v, { garder = false } = {}) {
  const avant = vueActuelle; vueActuelle = v; document.body.dataset.vue = v; fermer(); if (avant === 'livre' && v !== 'livre') { arreter(); ecrireMaintenant(); refermerLivrets(); }
  if (!garder) { if (v === 'accueil') { if (history.state?.v) history.replaceState(null, ''); } else history[history.state?.v ? 'replaceState' : 'pushState']({ v }, ''); }
  if (v === 'accueil') Bibli.montrer(); if (v === 'livre') { misenpage(); }
}
/* le bouton « retour » du téléphone ferme ce qui est ouvert, sans quitter l'appli ni couper un enregistrement */
addEventListener('popstate', () => {
  if (!$('#volet').hidden) { fermer(); if (vueActuelle !== 'accueil') history.pushState({ v: vueActuelle }, ''); return; }
  if (vueActuelle === 'micro' && Micro.actif) { history.pushState({ v: 'micro' }, ''); return Micro.reveiller(); }
  if (vueActuelle === 'livre' && R.edition) { history.pushState({ v: 'livre' }, ''); return editer(false); }
  if (vueActuelle === 'micro') Micro.quitter(); if (vueActuelle !== 'accueil') allerVue('accueil', { garder: true });
});

/* ── le code ────────────────────────────────────────────── */
let essaisCode = 0;
const champCode = (lib, o = {}) => { const c = el('input', { class: 'champ code', type: 'password', inputmode: 'numeric', autocomplete: 'off', 'aria-label': lib, placeholder: lib, enterkeyhint: 'done', ...o }), b = el('button', { type: 'button', class: 'lettres-code', 'aria-label': 'Passer du clavier de chiffres au clavier de lettres', onclick: () => { const n = c.inputMode === 'numeric'; c.inputMode = n ? 'text' : 'numeric'; b.textContent = n ? '123' : 'abc'; c.blur(); c.focus(); } }, 'abc'); return Object.assign(el('div', { class: 'ligne-code' }, c, b), { champ: c }); };
/** ouvre le coffre, ou le crée la première fois ; rend vrai quand il est ouvert */
function coffreOuvert() {
  if (coffre.ouvert) return Promise.resolve(true);
  return new Promise(async fini => {
    let ok = false; const sortie = () => fini(ok);
    if (await coffre.existe()) {
      const dit = el('p', { class: 'dit', role: 'status' }), z = champCode('Ton code'), b = el('button', { class: 'principal' }, 'Ouvrir');
      const essayer = async () => { const v = z.champ.value; if (!v || b.disabled) return; b.disabled = true; b.textContent = 'J’ouvre…'; if (essaisCode > 3) await dodo(Math.min(30, 2 ** (essaisCode - 3)) * 1000); if (await coffre.ouvrir(v)) { essaisCode = 0; ok = true; await Bibli.charger(); fermer(); Bibli.montrer(); return; } essaisCode++; b.disabled = false; b.textContent = 'Ouvrir'; dit.textContent = 'Ce n’est pas ce code.'; z.champ.value = ''; z.champ.focus(); };
      b.onclick = essayer; z.champ.onkeydown = e => { if (e.key === 'Enter') essayer(); };
      volet('Tes pièces sont fermées à clé', [z, dit, el('div', { class: 'pied' }, b), el('button', { class: 'discret', onclick: () => volet('Code oublié', [el('p', { class: 'dit' }, 'Personne ne peut le retrouver, pas même l’appli : c’est ce qui protège tes enregistrements. Tu peux seulement tout effacer et repartir de zéro. Les copies protégées rangées ailleurs restent ouvrables avec leur code.'), el('div', { class: 'pied' }, el('button', { class: 'principal grave', onclick: toutEffacer }, 'Tout effacer'))]) }, 'Code oublié')], { sur: sortie }); z.champ.focus();
    } else {
      const boite = el('div'), etape = premier => {
        const dit = el('p', { class: 'dit', role: 'status' }, premier ? 'Encore une fois, pour être sûr.' : 'Six chiffres au moins, ou une phrase : c’est encore mieux. Note-le quelque part. Sans lui, personne ne peut rouvrir tes pièces.'), z = champCode(premier ? 'Le même code' : 'Ton code'), b = el('button', { class: 'principal' }, premier ? 'Fermer à clé' : 'Continuer');
        const suite = async () => {
          const v = z.champ.value; if (premier == null) { if (v.length < 6) return dit.textContent = 'Trop court : six caractères au moins.'; if (/^(.)\1+$|^(0?123456789?|987654321?0?|azerty.?|abcdef.?|motdepasse)$/i.test(v)) return dit.textContent = 'Trop facile à deviner. Un autre ?'; return etape(v); }
          if (v !== premier) { dit.textContent = 'Les deux codes sont différents.'; z.champ.value = ''; return z.champ.focus(); } b.disabled = true; b.textContent = 'Je ferme à clé…'; await coffre.creer(v); ok = true; await Bibli.charger(); fermer(); Bibli.montrer();
        };
        b.onclick = suite; z.champ.onkeydown = e => { if (e.key === 'Enter') suite(); }; boite.replaceChildren(z, dit, el('div', { class: 'pied' }, b)); z.champ.focus();
      };
      volet('Choisis ton code', [boite], { sur: sortie }); etape();
    }
  });
}
async function toutEffacer() { Copiste.arreter(); Oreille.tuer(); await coffre.detruire(); passe.length = 0; for (const k in OUVERTS) delete OUVERTS[k]; Bibli.L = []; P = { v: 1, titre: '', note: '', qui: {}, l: [] }; allerVue('accueil'); mot('Tout est effacé.'); }
/* le coffre se referme seul : téléphone posé, appli quittée */
const Garde = {
  t: Date.now(), delai: () => (reglages.lire().delai ?? 5) * 60000,
  tient: 0, occupe() { return Micro.actif || lect.on || this.tient > 0; }, touche() { this.t = Date.now(); },
  /** une opération longue vient d'être demandée (ouvrir, installer, copier) : le coffre attend qu'elle soit finie */
  async tenir(faire) { this.tient++; try { return await faire(); } finally { this.tient--; this.touche(); } },
  fermer() { if (!coffre.ouvert) return; arreter(); refermerLivrets().then(ecrireMaintenant).finally(() => { for (const k in OUVERTS) delete OUVERTS[k]; passe.length = 0; coffre.fermer(); Bibli.L = []; if (!P.demo) P = { v: 1, titre: '', note: '', qui: {}, l: [] }; Soiree.oublier(); allerVue('accueil'); }); },
  voir() { if (coffre.ouvert && !this.occupe() && Date.now() - this.t > this.delai()) this.fermer(); },
};
for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => Garde.touche(), { capture: true, passive: true });
setInterval(() => Garde.voir(), 15000); document.addEventListener('visibilitychange', () => { if (document.hidden) ecrireMaintenant(); else Garde.voir(); });

/* ── la bibliothèque ────────────────────────────────────── */
/* fiche : id, titre, date, duree, etat 'enCours' | 'son' | 'ecriture' | 'pret', part, tetes, soiree, langues */
const Bibli = {
  L: [],
  async charger() { this.L = await coffre.sortir('catalogue') || []; for (const f of [...this.L]) { if (f.etat === 'enCours' && Micro.id !== f.id) await this.reparer(f).catch(console.error); else if (f.etat === 'ecriture' && Copiste.id !== f.id) { const p = await coffre.sortir('p/' + f.id).catch(() => null); if (p && !await coffre.lire('e/' + f.id)) await this.noter(p); else { f.etat = 'son'; await this.garder(); } } } },
  /** met une fiche à jour, même si la bibliothèque a été refermée puis rouverte entre-temps */
  maj(f, o) { Object.assign(f, o); const g = this.fiche(f.id); if (g && g !== f) Object.assign(g, o); return g ? this.garder() : null; },
  garder() { return coffre.ouvert ? coffre.garder('catalogue', this.L) : null; },
  fiche(i) { return this.L.find(f => f.id === i); },
  async creer(o) { const f = { id: id(), date: Date.now(), duree: 0, etat: 'son', tetes: [], ...o }; this.L.unshift(f); await this.garder(); return f; },
  async noter(p) { const f = this.fiche(p.id); if (!f) return; f.titre = p.titre; f.etat = 'pret'; f.tetes = Object.values(p.qui).slice(0, 5).map(q => ({ n: q.n.slice(0, 1), c: q.c, tete: q.tete || null })); delete f.part; await this.garder(); },
  /** l'appli s'est arrêtée en plein enregistrement : on récupère tout ce qui était déjà rangé */
  async reparer(f) { await signalPret; const K = (await coffre.cles(`s/${f.id}/`)).map(k => +k.split('/')[2]).sort((a, b) => a - b); if (!K.length) { this.L = this.L.filter(x => x !== f); return this.garder(); } const e = {}, N = []; let n = 0; for (const k of K) { const m = await coffre.sortir(`s/${f.id}/${k}`); const x = Signal.enReels(m); Signal.passeHaut(x, e); N.push(Signal.niveaux(x)); n = k * MORCEAU + m.length; } const niv = new Float32Array(N.reduce((s, m) => s + m.length, 0)); let o = 0; for (const m of N) { niv.set(m, o); o += m.length; } await coffre.garder('n/' + f.id, { n, niv }); f.etat = 'son'; f.duree = n / SR; await this.garder(); mot('Un enregistrement interrompu a été récupéré.'); },
  effacer(i) { const f = this.fiche(i); demander(`Effacer « ${f?.titre || 'cette pièce'} » ?`, 'Le texte, le son et les portraits disparaissent de cet appareil, pour toujours.', 'Effacer', async () => { if (Copiste.id === i) Copiste.arreter(); if (P.id === i) P = { v: 1, titre: '', note: '', qui: {}, l: [] }; aSauver = null; for (const k of ['p/', 'n/', 'e/', 'i/', 'v/']) await coffre.oter(k + i); await coffre.oterTout(`s/${i}/`); this.L = this.L.filter(x => x.id !== i); await this.garder(); allerVue('accueil'); mot('Effacé.'); }, { grave: true }); },
  options(f) { volet(f.titre, [f.etat === 'table' || f.etat === 'enCours' ? null : f.etat !== 'pret' ? lien('livre', f.part ? 'Continuer l’écriture' : 'Écrire la pièce', null, () => preparer(f)) : lien('livre', 'Ouvrir la pièce', null, () => ouvrirPiece(f.id)), lien('reglages', 'Changer le titre', null, () => { const c = el('input', { class: 'champ', value: f.titre, maxlength: 80, 'aria-label': 'Titre' }); volet('Le titre', [c, el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: async () => { f.titre = c.value.trim() || f.titre; await this.garder(); const p = await coffre.sortir('p/' + f.id); if (p) { p.titre = f.titre; await coffre.garder('p/' + f.id, p); } fermer(); this.montrer(); } }, 'C’est bon'))]); c.focus(); c.select(); }), f.etat === 'pret' && f.duree && !f.soiree ? lien('micro', 'Réécrire depuis l’enregistrement', 'Le texte actuel sera remplacé', () => preparer(f)) : null, f.etat === 'son' && !f.soiree ? lien('partager', 'L’écrire sur un ordinateur', 'Une copie protégée, à ouvrir là-bas', () => copieDuSon(f)) : null, lien('gomme', 'Effacer', null, () => this.effacer(f.id))]); },
  montrer() {
    if (vueActuelle !== 'accueil') return; $('#b-cle').hidden = !coffre.ouvert; const M = [];
    const livret = (f, sous, faire) => el('li', {}, el('button', { class: 'couverture', onclick: faire }, el('span', { class: 't' }, typo(f.titre || 'Sans titre')), f.part && f.etat !== 'pret' ? el('span', { class: 'avance' }, el('i', { style: `width:${Math.round(f.part * 100)}%` })) : null, el('span', { class: 'tetes' }, (f.tetes || []).map(t => medaillon(t, 32))), el('small', {}, sous)), f.id ? el('button', { class: 'options', 'aria-label': 'Options de ' + f.titre, onclick: () => this.options(f) }, ic('points')) : null);
    if (coffre.ouvert) for (const f of this.L) M.push(livret(f, f.etat === 'pret' ? `${dateCourte(f.date)}, ${mmss(f.duree)}` : f.etat === 'enCours' ? 'en cours d’enregistrement' : f.etat === 'table' ? 'la table est mise' : f.part ? `écrite à ${Math.round(f.part * 100)} %` : `à écrire, ${mmss(f.duree)}`, () => f.etat === 'pret' ? ouvrirPiece(f.id) : f.etat === 'enCours' ? allerVue('micro') : f.etat === 'table' ? Soiree.ouvrir(f) : Copiste.id === f.id ? allerVue('ecriture') : preparer(f)));
    $('#etagere').replaceChildren(...M, livret({ titre: 'Sept dans l’ascenseur', tetes: DEMO ? Object.values(DEMO.qui).slice(0, 5) : [] }, 'un exemple', () => ouvrirDemo()));
    coffre.existe().then(o => { const v = $('#sous-cle'); v.hidden = !o || coffre.ouvert; });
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
const importer = liste => Garde.tenir(() => importerFichiers(liste));
async function importerFichiers(liste) {
  const F2 = [...liste]; if (!F2.length) return; const proteges = F2.filter(f => /\.souffleur$/i.test(f.name)); if (proteges.length) return Paquet.ouvrir(proteges[0]);
  const textes = F2.filter(f => /\.(html?|vtt|srt|txt|json)$/i.test(f.name)), sons = F2.filter(f => !textes.includes(f)); if (!await coffreOuvert()) return echecImport('Il faut d’abord choisir ton code, ou le donner : c’est lui qui protège l’enregistrement.'); mot('J’ouvre le fichier…', 600000); await signalPret; const titre = (sons[0] || textes[0]).name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 80); let f = null;
  try {
    if (sons[0]) {
      mot('J’ouvre l’enregistrement…', 600000); let g = null; const eveil = garderEveille();
      try { for await (const { x, p } of Tranches.lire(sons[0])) { if (!g) { f = await Bibli.creer({ titre, etat: 'enCours', date: sons[0].lastModified || Date.now() }); g = new Rangeur(f.id); } for (let i = 0; i < x.length; i += 30 * SR) { g.ajouter(x.subarray(i, i + 30 * SR)); await g.file; } mot(`Je l’ouvre et je le ferme à clé : ${Math.round(p * 100)} %`, 600000); } } catch (x) { if (x.name === 'QuotaExceededError') throw x; if (!g || g.n < 2 * SR) { if (f) { Bibli.L = Bibli.L.filter(y => y !== f); await Bibli.garder(); } return echecImport(illisible(x) || (!sons[0].size ? 'Ce fichier est vide. S’il est dans un nuage (Drive, OneDrive), télécharge-le d’abord.' : sons[0].size > 3e8 ? 'Ce fichier est trop long pour cet appareil. Coupe-le en deux, ou ouvre-le sur un ordinateur.' : 'Je ne sais pas lire ce format de son.'), x, sons[0]); } mot('La fin du fichier est abîmée. Le début est gardé.', 6000); } finally { eveil(); }
      const { duree } = await g.finir(); f.duree = duree; f.etat = 'son'; await Bibli.garder();
    }
    if (textes.length) {
      const T = []; let piece = null; for (const t of textes) { const r = lireTexte(t.name, await t.text()); if (r.piece) piece = r.piece; else if (r.seg.length) T.push(r); } if (!piece && !T.length) return mot('Je n’ai trouvé aucune réplique dans ce fichier.');
      f ||= await Bibli.creer({ titre }); const p = piece || fusionner(T); p.id = f.id; p.titre = titre; p.muet = !sons[0]; delete p.demo; for (const q of Object.values(p.qui)) q.tete = teteSure(q.tete); await coffre.garder('p/' + f.id, p); await Bibli.noter(p); $('#mot').hidden = true; return ouvrirPiece(f.id, async () => { if (!piece && REC.la) { await distribuer(); misenpage(); sauver(); } distribution(); });
    }
    $('#mot').hidden = true; Bibli.montrer(); preparer(f);
  } catch (x) { echecImport(x.name === 'QuotaExceededError' ? 'Il n’y a pas assez de place sur cet appareil.' : illisible(x) || 'Ce fichier n’a pas pu être lu.', x, F2[0]); }
}

/* ── écrire la pièce ────────────────────────────────────── */
async function preparer(f) {
  if (!await coffreOuvert()) return; if (Copiste.id) return Copiste.id === f.id ? allerVue('ecriture') : mot('Une autre pièce est en train de s’écrire. Elle passe d’abord.');
  let L = f.langues || reglages.lire().langues || ['fr', 'es']; const la = await Oreille.presents().catch(() => ({})), v = reglages.lire().vitesse, dico = () => L.includes('es') && !('Translator' in self) && !la.dico, poids = () => (la.oreille ? 0 : POIDS.oreille) + (dico() ? POIDS.dico : 0);
  const dit = el('p', { class: 'dit' }), maj = () => dit.textContent = poids() ? `La première fois, l’appli installe ses oreilles : ${poids()} Mo, en Wi-Fi. Ensuite, tout se passe sur cet appareil, même sans internet.` : v ? `Environ ${dureeEnMots(v * f.duree)} sur cet appareil, écran allumé et branché.` : 'Garde l’appareil branché, l’appli ouverte.'; maj();
  volet('Écrire la pièce', [el('p', { class: 'etq' }, 'Quelles langues entend-on ?'), el('div', { class: 'puces-langues', role: 'group', 'aria-label': 'Langues' }, Object.entries(LANGUES).map(([k, t]) => el('button', { class: 'puce', 'aria-pressed': String(L.includes(k)), onclick: e => { L = L.includes(k) ? L.length > 1 ? L.filter(x => x !== k) : L : Object.keys(LANGUES).filter(x => L.includes(x) || x === k); for (const [i, b] of [...e.currentTarget.parentNode.children].entries()) b.setAttribute('aria-pressed', String(L.includes(Object.keys(LANGUES)[i]))); maj(); } }, t))), dit, el('div', { class: 'pied' }, el('button', { class: 'puce', onclick: fermer }, 'Plus tard'), el('button', { class: 'principal', onclick: () => { reglages.garder({ langues: L }); f.langues = L; for (const l of L) if (l !== 'fr') TRAD.navigateur(l); lancerEcriture(f, L.includes('es') && !la.dico); } }, f.part ? 'Continuer' : 'Écrire'))]);
}
const dureeEnMots = s => s < 90 ? 'une minute' : s < 3600 ? Math.round(s / 60) + ' minutes' : Math.floor(s / 3600) + ' h ' + String(Math.round(s % 3600 / 60)).padStart(2, '0');
async function lancerEcriture(f, dico) {
  allerVue('ecriture'); const E = $('#ecriture'), dit = E.querySelector('.etat'), bar = E.querySelector('.avance i'), texte = E.querySelector('.fil'), reste = E.querySelector('.reste'), C2 = {}, dites = {}; let nv = 0; E.querySelector('h2').textContent = f.titre; texte.replaceChildren(); reste.textContent = ''; bar.style.width = (f.part || 0) * 100 + '%'; const t0 = performance.now(), p0 = f.part || 0;
  try {
    const la = await Oreille.presents(), attente = dico ? TRAD.navigateur('es') : null, G = [!la.oreille && 'oreille'].filter(Boolean); if (!G.length && dico) dit.textContent = 'Je cherche mon dictionnaire'; if (dico && !await attente) G.push('dico'); if (G.length) { dit.textContent = 'J’installe mes oreilles'; const eveil = garderEveille(); try { await Oreille.installer(G, p => { bar.style.width = p * 100 + '%'; reste.textContent = `${Math.round(p * G.reduce((s, g) => s + POIDS[g], 0))} Mo sur ${G.reduce((s, g) => s + POIDS[g], 0)}`; }); } finally { eveil(); } bar.style.width = '0'; }
    dit.textContent = 'Je me prépare'; reste.textContent = ''; Bibli.maj(f, { etat: 'ecriture' });
    const t1 = performance.now(), r = await Copiste.ecrire(f, f.langues, m => {
      if (m.accord) dit.textContent = 'J’accorde mes oreilles à cet appareil'; if (m.reveil) dit.textContent = 'Je me prépare'; if (m.part != null) { Bibli.maj(f, { part: m.part }); bar.style.width = m.part * 100 + '%'; const n = Object.values(dites).filter(x => x > 1).length; dit.textContent = m.phase === 1 ? 'Je fais connaissance avec les voix' : n > 1 ? `J’écris, et j’entends ${n} voix` : 'J’écris'; reste.textContent = m.reste ? 'encore ' + dureeEnMots(m.reste) : ''; }
      if (m.l && coffre.ouvert) for (const l of m.l) if (l.m) { if (!texte.lastChild?.matches?.('.chanson')) texte.append(el('p', { class: 'chanson' }, 'une chanson')); while (texte.children.length > 9) texte.firstChild.remove(); } else if (l.x) { dites[l.v] = (dites[l.v] || 0) + 1; if (!(l.v in C2)) C2[l.v] = nv++; texte.append(f.soiree ? el('p', { c: C2[l.v] % 10, class: 'muette' }, Array.from({ length: Math.min(12, Math.ceil(l.x.length / 9)) }, (_, k) => el('i', { style: `width:${28 + (l.x.length * 7 + k * 31) % 46}px` }))) : el('p', { c: C2[l.v] % 10 }, el('b', {}, LETTRES[C2[l.v]] || '?'), typo(l.x, l.l))); while (texte.children.length > 9) texte.firstChild.remove(); }
    });
    if (!r) { await Bibli.maj(f, { etat: 'son' }); if (vueActuelle === 'ecriture') allerVue('accueil'); return mot('En pause. Tu reprendras là où ça s’est arrêté.'); }
    dit.textContent = 'Je relie le livre'; reste.textContent = ''; if (p0 < .05) reglages.garder({ vitesse: Math.round((performance.now() - t1) / 10 / f.duree) / 100 });
    const p = f.soiree ? await Soiree.assembler(f, r) : assembler(f, r); Oreille.tuer(); if (!p) { await Bibli.maj(f, { etat: 'son' }); return allerVue('accueil'); } const cle = Copiste.cle; p.id = f.id; p.titre = f.titre; p.langues = f.langues; p.neuve = 1; if (p.voix) await coffre.garder('v/' + f.id, r.prises.map(x => ({ a: x.a, b: x.b, d: x.d, e: x.e })), cle); await coffre.garder('p/' + f.id, p, cle); await coffre.oter('e/' + f.id); f.etat = 'pret'; delete f.part;
    if (!coffre.ouvert) return; await Bibli.noter(p); if (vueActuelle === 'ecriture') await ouvrirPiece(f.id); else { Bibli.montrer(); mot(`« ${f.titre} » est écrite.`, 8000); }
  } catch (x) { console.error(x); Oreille.tuer(); await Bibli.maj(f, { etat: 'son' }); if (vueActuelle === 'ecriture') allerVue('accueil'); mot(ERREURS[x.message] || (x.message === 'arrêt' ? 'En pause.' : 'Cet appareil n’a pas assez de mémoire pour écrire. Garde une copie protégée et ouvre-la sur un ordinateur.'), 9000); }
}
/** pièce ordinaire : les voix sont numérotées, corrigées par leurs empreintes, et les murmures signalés */
function assembler(f, r) {
  const S2 = [...r.lignes, ...r.murmures.filter(m => m.b - m.a > .5)], c = composer(S2, s => { const v = s.k >= 0 && r.qui[s.k] != null ? r.qui[s.k] : r.voix?.[s.v] ?? s.v; return s.m || v === -2 ? MUS : v; }, null, r.bruits); if (!c.l.some(l => l.k === 'r')) { mot('Je n’ai entendu personne parler dans cet enregistrement.', 7000); return null; } return { v: 1, titre: f.titre, note: '', qui: c.qui, l: c.l, proches: r.proches.map(([a, b]) => [c.noms[a], c.noms[b]]).filter(([a, b]) => a && b), voix: r.qui.map((v, i) => !r.prises[i].m && c.noms[v] || null) };
}

/* ── réglages ───────────────────────────────────────────── */
async function ouvrirReglages() {
  const G = await Oreille.presents().catch(() => ({})), noms = { oreille: 'Oreilles, pour écrire', troupe: 'Voix de comédiens', dico: 'Dictionnaire espagnol', visages: 'Crayons, pour les portraits' }, place = await navigator.storage?.estimate?.().catch(() => null), existe = await coffre.existe();
  volet('Réglages', [
    installee() ? null : lien('installer', 'Installer l’appli', 'Son icône parmi tes autres applis', installer),
    existe ? el('p', { class: 'etq' }, 'Se referme à clé après') : null, existe ? el('div', { class: 'puces egales' }, puces('Se referme après', [[1, '1 min'], [5, '5 min'], [30, '30 min'], [120, '2 h']], reglages.lire().delai ?? 5, v => reglages.garder({ delai: v }))) : null,
    existe ? lien('cle', 'Changer de code', null, changerCode) : null,
    Object.keys(noms).some(g => G[g]) ? el('p', { class: 'etq' }, 'Installé sur cet appareil') : null, ...Object.keys(noms).filter(g => G[g]).map(g => el('div', { class: 'rang' }, el('span', { style: 'flex:1' }, noms[g], el('small', { class: 'gris' }, ' ' + POIDS[g] + ' Mo')), el('button', { class: 'puce petite', onclick: async () => { await Oreille.demander('oublier', { groupe: g }); if (g === 'troupe') { NAT.la = NAT.ok = false; NAT.pret = null; NAT.w?.terminate(); } ouvrirReglages(); } }, 'Retirer'))),
    place ? el('p', { class: 'dit' }, `L’appli occupe ${Math.round(place.usage / 1e6)} Mo ici.`) : null,
    lien('cadenas', 'Ce qui est protégé, et comment', null, () => { location.href = '../a-propos/#souffleur'; }), lien('table', 'Toutes les applis', null, () => { location.href = '../'; }), existe ? lien('gomme', 'Tout effacer', 'Les pièces, les sons, les portraits, le code', () => demander('Tout effacer ?', 'Toutes tes pièces disparaissent de cet appareil, pour toujours. Les copies rangées ailleurs ne bougent pas.', 'Tout effacer', toutEffacer, { grave: true })) : null,
  ]);
}
function changerCode() { const a = champCode('Code actuel'), n = champCode('Nouveau code'), m = champCode('Encore une fois'), d = el('p', { class: 'dit', role: 'status' }), b = el('button', { class: 'principal', onclick: async () => { if (n.champ.value.length < 6) return d.textContent = 'Six caractères au moins.'; if (n.champ.value !== m.champ.value) return d.textContent = 'Les deux nouveaux codes sont différents.'; b.disabled = true; if (await coffre.changer(a.champ.value, n.champ.value)) { fermer(); mot('Le code est changé.'); } else { d.textContent = 'Le code actuel n’est pas le bon.'; b.disabled = false; } } }, 'Changer'); volet('Changer de code', [a, n, m, d, el('div', { class: 'pied' }, b)], { retour: ouvrirReglages }); a.champ.focus(); }

/* ── les copies protégées ───────────────────────────────────
   Un fichier .souffleur : la pièce et son enregistrement, chiffrés avec un code choisi pour l'occasion. */
const Paquet = {
  MAGIE: 'SOUFFLEUR1',
  faire(...a) { return Garde.tenir(() => this.fabriquer(...a)); },
  async fabriquer(piece, code, bobine, niv, sur) {
    const sel = hasard(16), cle = await cleDuCode(code, sel), T = [], bloc = async (o, k) => { const s = await sceller(cle, emballer(o), 'bloc' + k), t = new Uint8Array(4); new DataView(t.buffer).setUint32(0, s.c.length, true); T.push(t, s.iv, s.c); }, n = bobine ? Math.ceil(bobine.n / MORCEAU) : 0;
    T.push(utf(this.MAGIE), sel, new Uint8Array(new Uint32Array([TOURS, n + 1]).buffer)); await bloc({ piece, son: bobine ? { n: bobine.n, niv } : null }, 0); for (let k = 0; k < n; k++) { await bloc(await bobine.morceau(k) || new Int16Array(0), k + 1); sur?.(k / n); } return new Blob(T, { type: 'application/octet-stream' });
  },
  async ouvrir(f) {
    if (!await coffreOuvert()) return; const t = new Uint8Array(await f.slice(0, 34).arrayBuffer()); if (new TextDecoder().decode(t.subarray(0, 10)) !== this.MAGIE) return mot('Ce fichier n’est pas une copie du Souffleur.'); const sel = t.slice(10, 26), v = new DataView(t.buffer), tours = v.getUint32(26, true), nb = v.getUint32(30, true); if (tours > 5e6 || nb > 40000) return mot('Ce fichier est abîmé.');
    const z = champCode('Le code de ce fichier'), d = el('p', { class: 'dit', role: 'status' }), b = el('button', { class: 'principal', onclick: () => Garde.tenir(async () => {
      b.disabled = true; d.textContent = 'J’ouvre…'; let o = 34; const cle = await cleDuCode(z.champ.value, sel, tours), lire = async k => { const e = new Uint8Array(await f.slice(o, o + 16).arrayBuffer()), n = new DataView(e.buffer).getUint32(0, true), c = new Uint8Array(await f.slice(o + 16, o + 16 + n).arrayBuffer()); o += 16 + n; return deballer(await desceller(cle, { iv: e.slice(4, 16), c }, 'bloc' + k)); }; let q; try { q = await lire(0); } catch { d.textContent = 'Ce n’est pas ce code, ou le fichier est abîmé.'; b.disabled = false; return; }
      const p = q.piece; for (const x of Object.values(p.qui || {})) x.tete = teteSure(x.tete); const fiche = await Bibli.creer({ titre: p.titre, etat: p.aEcrire ? 'son' : 'pret', duree: q.son ? q.son.n / SR : 0, langues: p.langues }); for (let k = 1; k < nb; k++) { await coffre.garder(`s/${fiche.id}/${k - 1}`, await lire(k)); d.textContent = `J’ouvre… ${Math.round(k / nb * 100)} %`; } if (q.son) await coffre.garder('n/' + fiche.id, q.son); if (p.aEcrire) { fermer(); Bibli.montrer(); return preparer(fiche); } p.id = fiche.id; await coffre.garder('p/' + p.id, p); await Bibli.noter(p); fermer(); ouvrirPiece(p.id);
    }) }, 'Ouvrir'); z.champ.onkeydown = e => { if (e.key === 'Enter') b.click(); }; volet('Un fichier protégé', [z, d, el('div', { class: 'pied' }, b)]); z.champ.focus();
  },
};
function copieProtegee() {
  const z = champCode('Un code pour ce fichier'), d = el('p', { class: 'dit', role: 'status' }, 'Donne ce code de vive voix, jamais avec le fichier.'), son = el('input', { type: 'checkbox', id: 'avec-son', checked: REC.la }), b = el('button', { class: 'principal', onclick: async () => { if (z.champ.value.length < 6) return d.textContent = 'Six caractères au moins.'; b.disabled = true; const f = await Paquet.faire(sansSecrets(P), z.champ.value, son.checked && REC.la ? REC.bobine : null, REC.niv, p => d.textContent = `Je ferme à clé… ${Math.round(p * 100)} %`); fermer(); telecharger(f, nomFichier() + '.souffleur'); } }, 'Faire la copie');
  volet('Copie protégée', [z, REC.la ? el('label', { class: 'rang', style: 'min-height:44px' }, son, el('span', {}, 'Avec l’enregistrement, ' + Math.max(1, Math.round(REC.duree * .032)) + ' Mo')) : null, d, el('div', { class: 'pied' }, b)], { retour: partage }); z.champ.focus();
}
/** emporter un enregistrement pas encore écrit, pour l'écrire sur un appareil plus puissant */
function copieDuSon(f) { const z = champCode('Un code pour ce fichier'), d = el('p', { class: 'dit', role: 'status' }, 'Ouvre ce fichier dans Le Souffleur sur ton ordinateur : la pièce s’y écrira plus vite.'), b = el('button', { class: 'principal', onclick: async () => { if (z.champ.value.length < 6) return d.textContent = 'Six caractères au moins.'; b.disabled = true; const s = await coffre.sortir('n/' + f.id), x = await Paquet.faire({ v: 1, titre: f.titre, langues: f.langues, aEcrire: 1, qui: {}, l: [] }, z.champ.value, new Bobine(f.id, s.n), s.niv, p => d.textContent = `Je ferme à clé… ${Math.round(p * 100)} %`); fermer(); telecharger(x, nomFichier(f.titre) + '.souffleur'); } }, 'Faire la copie'); volet('Emporter sur un ordinateur', [z, d, el('div', { class: 'pied' }, b)]); z.champ.focus(); }
