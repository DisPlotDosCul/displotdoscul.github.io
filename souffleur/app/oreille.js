/* ── l'atelier d'écoute, vu depuis la page ──────────────────── */
const Oreille = {
  w: null, n: 0, att: new Map(), bobine: null, sur: {},
  demander(quoi, o = {}, dons = []) {
    if (!this.w) {
      this.w = new Worker('ateliers/ecoute-atelier.js', { type: 'module' });
      this.w.onmessage = async e => {
        const m = e.data; if (m.veut) { const x = this.bobine ? await this.bobine.lire(m.a, m.b) : new Float32Array(m.b - m.a); return this.w?.postMessage({ son: m.veut, x }, [x.buffer]); }
        if (m.evt) return this.sur[m.evt]?.(m); const a = this.att.get(m.n); this.att.delete(m.n); if (a) m.err ? a[1](Error(m.err)) : a[0](m.r);
      };
      this.w.onerror = e => { console.error(e.message); this.tuer('atelier'); };
    }
    return new Promise((r, j) => { this.att.set(++this.n, [r, j]); this.w.postMessage({ n: this.n, quoi, ...o }, dons); });
  },
  /** rend la mémoire : les modèles sont lourds */
  tuer(raison = 'arrêt') { this.w?.terminate(); this.w = null; this.bobine = null; for (const [, j] of this.att.values()) j(Error(raison)); this.att.clear(); },
  presents() { return this.demander('etat'); },
  async installer(groupes, sur) { this.sur.installe = m => sur(m.p); await Garde.tenir(() => this.demander('installer', { groupes })); },
};
/* poids à annoncer avant un téléchargement, en Mo */
const POIDS = { oreille: 667, dico: 131, troupe: 399, visages: 21 };
const ERREURS = { reseau: 'La connexion a coupé. Ce qui est déjà téléchargé est gardé.', place: 'Pas assez de place sur cet appareil.', abime: 'Le fichier reçu ne correspond pas à celui attendu. Réessaie plus tard.' };

/* ── le copiste : de l'enregistrement à la pièce ────────────── */
const Copiste = {
  id: null, cle: null, part: 0, t0: 0, p0: 0, lignes: [], eveil: null,
  async ecrire(f, langues, montrer) {
    const id = f.id, son = await coffre.sortir('n/' + id), cle = this.cle = coffre.cle; if (!son) throw Error('son'); await signalPret;
    const av = await coffre.sortir('e/' + id).catch(() => null), reprise = av && av.langues.join() === langues.join() ? av : null; this.id = id; this.lignes = reprise?.lignes || []; this.part = this.p0 = reprise?.part || 0; this.t0 = 0; Oreille.bobine = new Bobine(id, son.n);
    Oreille.sur.phrases = m => montrer?.({ l: m.l }); Oreille.sur.reveil = () => montrer?.({ reveil: 1 });
    Oreille.sur.etape = async m => { this.t0 ||= performance.now(); if (this.t0 && !this.p1) this.p1 = m.part; this.lignes.push(...m.l); this.part = m.part; montrer?.({ part: m.part, phase: m.phase, reste: this.reste() }); await coffre.garder('e/' + id, { langues, lignes: this.lignes, part: m.part, etat: m.etat }, cle).catch(console.error); };
    this.p1 = 0; this.eveil = garderEveille(); let r;
    Oreille.sur.accord = () => montrer?.({ accord: 1 });
    try {
      const temoin = Signal ? await temoinSonore() : null, demande = e => Oreille.demander('ecrire', { duree: son.n, bruits: bruitsDe(son.niv), langues, reprise: e, phrases: this.lignes.map(l => ({ a: l.a, b: l.b })), temoin });
      try { r = await demande(reprise?.etat); } catch (x) { // la carte graphique peut lâcher (mémoire, veille) : on reprend au dernier morceau rangé, sur le processeur
        if (x.message === 'arrêt' || !navigator.gpu) throw x; console.warn(x.message); await Oreille.demander('sansCarte').catch(() => 0); Oreille.tuer('arrêt'); Oreille.bobine = new Bobine(id, son.n); const e = await coffre.sortir('e/' + id, cle).catch(() => null); this.lignes = e?.lignes || []; r = await demande(e?.etat); }
    } finally { this.eveil(); this.id = null; }
    if (r.arret) return null; return { lignes: this.lignes, ...r };
  },
  /** temps restant estimé, d'après la vitesse réelle de cet appareil */
  reste() { const d = this.part - (this.p1 || this.p0); return d > .01 ? (performance.now() - this.t0) / 1000 * (1 - this.part) / d : null; },
  arreter() { if (this.id) Oreille.demander('arreter').catch(() => 0); },
};
/** l'enregistrement d'exemple sert de diapason : l'appli connaît déjà la bonne réponse */
let temoinP; const temoinSonore = () => temoinP ||= fetch('demo/enregistrement.mp3').then(r => r.arrayBuffer()).then(decoder).then(x => x.slice(0, 47 * SR)).catch(() => null);
/** l'écran reste allumé pendant qu'on écoute ou qu'on écrit */
function garderEveille() { let v = null, fin = false; const prendre = async () => { if (fin || document.hidden) return; try { v = await navigator.wakeLock?.request('screen'); } catch { /* refusé : batterie faible */ } }; prendre(); document.addEventListener('visibilitychange', prendre); return () => { fin = true; document.removeEventListener('visibilitychange', prendre); v?.release().catch(() => 0); }; }

/** les phrases trouvées deviennent une pièce ; les voix sont nommées par ordre d'entrée en scène, les chansons rangées à part */
const MUS = 'Mus';
function composer(S, qui, nomDe, bruits) {
  const noms = {}, Q = {}, L = []; let k = 0, mus = null; S = S.filter(s => s.x || s.q.includes('trou')).sort((a, b) => a.a - b.a || a.b - b.b);
  for (const s of S) {
    const v = qui ? qui(s) : s.v; if (v == null || v < 0) continue; if (v === MUS) { mus = noms[v] = MUS; } else if (!(v in noms)) { noms[v] = LETTRES[k] || 'P' + (k + 1); Q[noms[v]] = { ...nouveau(k), ...(nomDe?.(v) || {}) }; k++; }
    const l = { i: id(), k: 'r', p: noms[v], o: s.x, l: s.l || 'fr', a: +s.a.toFixed(2), b: +s.b.toFixed(2), ...(s.k >= 0 ? { n: s.k } : {}) }; if (s.q.length && v !== MUS) l.q = s.q; if (s.alt?.length) l.alt = s.alt.slice(0, 4); L.push(l);
  }
  if (mus) Q[MUS] = { ...nouveau(9), n: 'La musique', hors: 1 }; return { qui: Q, l: mettreEnScene(L, bruits), noms };
}
/** paroles simultanées, silences, bruits et scènes */
function mettreEnScene(lignes, bruits = []) {
  const dites = lignes.filter(l => l.p !== MUS); let e = 0; for (let i = 1; i < dites.length; i++) { const a = dites[i - 1], b = dites[i]; if (a.p !== b.p && a.b != null && a.b - b.a > .3) { a.e ||= ++e; b.e = a.e; } }
  const L = [{ i: id(), k: 's', x: 'Scène 1' }], did = x => L.push({ i: id(), k: 'd', x }), T = [...lignes.map(l => ({ a: l.a, l })), ...bruits.map(b => ({ a: b.a, x: b.x }))].map((t, i) => ({ ...t, i })).sort((p, q) => (p.a ?? 0) - (q.a ?? 0) || p.i - q.i); let sc = 1, av = null, son = false, vide = true, seule = false, pause = 9;
  for (const { l, x, a } of bruits.length ? T : lignes.map(l => ({ l, a: l.a }))) {
    if (!l) { // un bruit : la musique reste, le reste passe. S'il tombe pendant une phrase, il attend la suivante
      if (/^La musique/.test(x)) son = false; else if (/^Musique/.test(x)) { son = true; seule = false; } if (av != null && a - av > 40) { L.push({ i: id(), k: 's', x: 'Scène ' + ++sc }); av = a; } did(x); vide = false; continue; }
    if (l.p === MUS) { L.push(l); continue; }
    if (av != null && a != null) { const t = a - av; if (t > 40) { L.push({ i: id(), k: 's', x: 'Scène ' + ++sc }); seule = false; } else if (t > 14 && son && !seule) { did('On n’entend plus que la musique.'); seule = true; } else if (vide && (t > 14 || t > 4 && pause > 5)) { did(t > 14 && !son ? 'Un long silence.' : 'Un temps.'); pause = 0; } }
    L.push(l); pause++; vide = true; if (l.b != null) av = Math.max(av || 0, l.b);
  }
  return L;
}
