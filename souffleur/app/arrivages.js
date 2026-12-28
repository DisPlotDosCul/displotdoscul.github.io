/* ── les enregistrements qui arrivent ───────────────────────
   Le fichier choisi est d'abord recopié, chiffré, dans le coffre : on peut alors quitter l'appli, elle n'en a plus besoin.
   Il est ensuite décodé par tranches d'une minute et demie. Après chaque tranche, on note où l'on en est : si le téléphone ferme l'appli, on reprend à la tranche suivante.
   fiche : 'copie' (on recopie le fichier) → 'arrive' (on le décode) → 'son' (à écrire), ou 'attente' si l'on a déjà demandé de l'écrire
   coffre : d/<id>/<k> le fichier d'origine, par blocs, le temps de l'arrivée ; r/<id> où l'on en est */
const BLOC_FICHIER = 4194304;
/** le fichier recopié se lit comme un fichier ordinaire, sans jamais être ouvert en entier */
class Depot {
  constructor(id, size) { this.id = id; this.size = size; this.cle = coffre.cle; this.garde = new Map(); }
  bloc(k) { let b = this.garde.get(k); if (!b) { b = coffre.sortir(`d/${this.id}/${k}`, this.cle); this.garde.set(k, b); if (this.garde.size > 3) this.garde.delete(this.garde.keys().next().value); } return b; }
  slice(a, b = this.size) { a = Math.min(a, this.size); b = Math.min(b, this.size); return { size: Math.max(0, b - a), arrayBuffer: async () => { const r = new Uint8Array(Math.max(0, b - a)); for (let k = Math.floor(a / BLOC_FICHIER); k * BLOC_FICHIER < b; k++) { const d = k * BLOC_FICHIER, m = await this.bloc(k); if (!m) throw Error('il manque un morceau du fichier'); const i = Math.max(a, d), j = Math.min(b, d + m.length); r.set(m.subarray(i - d, j - d), i - a); } return r.buffer; } }; }
  arrayBuffer() { return this.slice(0).arrayBuffer(); }
}
const Arrivages = {
  f: null, part: 0, fins: new Map(),
  attente() { return Bibli.L.filter(f => f.etat === 'arrive').reverse(); },
  /** recopie le fichier dans le coffre. C'est le seul moment où l'appli a besoin du fichier du téléphone. */
  async copier(file, titre) {
    const f = await Bibli.creer({ titre, etat: 'copie', date: file.lastModified || Date.now(), src: { nom: file.name, type: file.type, taille: file.size } });
    try { for (let k = 0; k * BLOC_FICHIER < file.size; k++) { await coffre.garder(`d/${f.id}/${k}`, new Uint8Array(await file.slice(k * BLOC_FICHIER, (k + 1) * BLOC_FICHIER).arrayBuffer())); if (file.size > 4 * BLOC_FICHIER) mot(`Je recopie le fichier : ${Math.round(Math.min(1, (k + 1) * BLOC_FICHIER / file.size) * 100)} %`, 600000); } } catch (x) { await this.oublier(f); throw x; }
    f.etat = 'arrive'; await Bibli.garder(); return f;
  },
  async oublier(f) { Bibli.L = Bibli.L.filter(x => x.id !== f.id); await Bibli.garder(); await this.vider(f.id); await coffre.oterTout(`s/${f.id}/`); },
  async vider(i) { await coffre.oterTout(`d/${i}/`); await coffre.oter('r/' + i); },
  /** au lancement : une copie complète continue, une copie coupée se refait */
  async retrouver(f) { const n = (await coffre.cles(`d/${f.id}/`)).length; f.etat = n && n >= Math.ceil(f.src.taille / BLOC_FICHIER) ? 'arrive' : 'perdu'; if (f.etat === 'perdu') await this.vider(f.id); await Bibli.garder(); },
  async tourner() {
    if (this.f || this.verrou || !coffre.ouvert || !this.attente().length) return; this.verrou = true; const eveil = garderEveille(), faire = async () => { let f; while (f = this.attente()[0]) await this.ranger(f); }; Fond.demarrer();
    try { if (navigator.locks) await navigator.locks.request('souffleur-arrivage', { ifAvailable: true }, l => l ? faire() : null); else await faire(); } finally { this.verrou = false; eveil(); if (!Plumes.f) Fond.arreter(); Bibli.montrer(); }
  },
  async ranger(f) {
    this.f = f; this.part = f.arrive || 0; let g = null, fin = null; const la = () => Bibli.fiche(f.id); await signalPret;
    try {
      const e = await coffre.sortir('r/' + f.id), D = new Depot(f.id, f.src.taille); g = new Rangeur(f.id, e); let n = e?.tranche || 0; f.chutes = (f.chutes || 0) + 1; await Bibli.garder(); this.montrer();
      try {
        if (f.chutes > 4) throw Error('cette partie ne se lit pas'); // l'appli est tombée plusieurs fois au même endroit : on garde ce qui précède
        for await (const { x, p } of Tranches.lire(D, n, e?.voie)) { if (!la()) return; for (let i = 0; i < x.length; i += 30 * SR) { g.ajouter(x.subarray(i, i + 30 * SR)); await g.file; } await coffre.garder('r/' + f.id, { ...g.etat(), tranche: ++n, voie: Tranches.voie.etat() }); delete f.chutes; this.part = p; await Bibli.maj(f, { arrive: p }); this.montrer(); }
      } catch (x) { if (x.name === 'QuotaExceededError' || g.n < 2 * SR) throw x; console.warn('arrivée :', x); mot('La fin du fichier est abîmée. Le début est gardé.', 6000); }
      if (!la()) return; if (!g.n) throw Error('aucun son'); f.duree = (await g.finir()).duree; for (const k of ['arrive', 'chutes', 'src']) delete f[k]; fin = f.ecrire; delete f.ecrire; f.etat = 'son'; await Bibli.garder(); await this.vider(f.id);
    } catch (x) { if (la()) { const s = f.src; await this.oublier(f); if (this.fins.has(f.id)) this.fins.get(f.id)[1](x); else echecImport(raisonImport(x, { size: s?.taille || 0 }), x, { name: s?.nom || f.titre, type: s?.type, size: s?.taille || 0 }); } return; } finally { this.f = null; Bibli.montrer(); }
    this.fins.get(f.id)?.[0](f); if (fin) await Plumes.confier(f, true);
  },
  /** quand cet enregistrement est rangé */
  fini(f) { return new Promise((r, j) => this.fins.set(f.id, [r, j])).finally(() => this.fins.delete(f.id)); },
  sous(f) { const p = this.f?.id === f.id ? this.part : f.arrive || 0; return (p ? `s’ouvre, ${Math.round(p * 100)} %` : 's’ouvre') + (f.ecrire ? ', puis s’écrira' : ''); },
  montrer() { const f = this.f; if (!f) return; Fond.dire(`J’ouvre « ${f.titre} »`, `${Math.round(this.part * 100)} %`, 0); const c = $(`#etagere [data-id="${f.id}"]`); if (!c?.querySelector('.avance')) return Bibli.montrer(); c.querySelector('.avance i').style.width = this.part * 100 + '%'; c.querySelector('small').textContent = this.sous(f); },
};

/* ── ouvrir un fichier ──────────────────────────────────── */
/** un import raté ne se tait jamais : il dit pourquoi, et reste à l'écran */
function echecImport(texte, x, f) { $('#mot').hidden = true; if (x) console.warn('import :', x); volet('L’import n’a pas marché', [el('p', { class: 'dit' }, texte), x || f ? el('p', { class: 'dit' }, el('small', {}, [f && `${f.name}, ${f.type || 'type inconnu'}, ${(f.size / 1e6).toFixed(1)} Mo`, x && `${x.name} : ${x.message}`].filter(Boolean).join('. '))) : null, el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: () => { fermer(); choisirFichiers(); } }, 'Choisir un autre fichier'))]); }
const illisible = x => /NotReadable|NotFound|Security|NotAllowed/.test(x?.name) ? 'Le téléphone ne laisse pas l’appli lire ce fichier. Copie-le dans « Téléchargements » avec l’appli Fichiers, puis choisis-le là.' : null;
const raisonImport = (x, f) => x?.name === 'QuotaExceededError' ? 'Il n’y a pas assez de place sur cet appareil.' : illisible(x) || (!f.size ? 'Ce fichier est vide. S’il est dans un nuage (Drive, OneDrive), télécharge-le d’abord.' : f.size > 3e8 ? 'Ce fichier est trop long pour cet appareil. Coupe-le en deux, ou ouvre-le sur un ordinateur.' : 'Je ne sais pas lire ce format de son.');
const titreDe = f => f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 80) || 'Enregistrement';
async function importer(liste) {
  const F2 = [...liste]; if (!F2.length) return; const proteges = F2.filter(f => /\.souffleur$/i.test(f.name)); if (proteges.length) return Paquet.ouvrir(proteges[0]); const carte = F2.find(f => /\.voix$/i.test(f.name)); if (carte) return Carnet.recevoir(carte);
  const textes = F2.filter(f => /\.(html?|vtt|srt|txt|json)$/i.test(f.name)), sons = F2.filter(f => !textes.includes(f)); Fond.demarrer(true); if (!await coffreOuvert()) return; let ici = F2[0];
  try {
    const A = []; for (const s of sons) { ici = s; if (!s.size) throw Error('fichier vide'); mot('Je recopie le fichier…', 600000); A.push(await Arrivages.copier(s, titreDe(s))); } $('#mot').hidden = true;
    if (textes.length) return await importerTexte(textes, A[0]);
    Bibli.montrer(); Arrivages.tourner(); preparer(A[0]);
  } catch (x) { if (!Plumes.f && !Arrivages.f) Fond.arreter(); echecImport(raisonImport(x, ici), x, ici); }
}
/** une pièce ou une transcription déjà écrite, avec son enregistrement s'il est là */
async function importerTexte(textes, f) {
  mot('J’ouvre le fichier…', 600000); await signalPret; const T = []; let piece = null, voix = null; for (const t of textes) { const r = lireTexte(t.name, await t.text()); if (r.piece) { piece = r.piece; voix = r.son; } else if (r.seg.length) T.push(r); }
  if (f) { const la = Arrivages.fini(f); Arrivages.tourner(); await la; } if (!piece && !T.length) return mot('Je n’ai trouvé aucune réplique dans ce fichier.');
  const son = !!f, p = piece || fusionner(T), t2 = piece ? piece.titre : f?.titre || titreDe(textes[0]); f ||= await Bibli.creer({ titre: t2 }); if (voix && !son) { const g = new Rangeur(f.id), x = await decoder(voix.buffer); for (let i = 0; i < x.length; i += 30 * SR) { g.ajouter(x.subarray(i, i + 30 * SR)); await g.file; } f.duree = (await g.finir()).duree; }
  p.id = f.id; p.titre = t2; p.muet = !son && !voix; await coffre.garder('p/' + f.id, p); await Bibli.noter(p); $('#mot').hidden = true; return ouvrirPiece(f.id, async () => { if (!piece && REC.la) { await distribuer(); misenpage(); sauver(); } distribution(); });
}
