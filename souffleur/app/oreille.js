/* ── l'atelier d'écoute, vu depuis la page ──────────────────── */
const Oreille = {
  w: null, n: 0, att: new Map(), bobine: null, sur: {},
jeton: 0, ouvre: null,
  atelier() {
    const j = this.jeton; return this.ouvre ||= ouvrirAtelier('ateliers/ecoute-atelier.js').then(w => {
      if (j !== this.jeton) { w.terminate(); throw Error('arrêt'); } this.w = w;
      w.onmessage = async e => {
        const m = e.data; if (m.veut) { const x = this.bobine ? await this.bobine.lire(m.a, m.b) : new Float32Array(m.b - m.a); return this.w?.postMessage({ son: m.veut, x }, [x.buffer]); }
        if (m.evt) return this.sur[m.evt]?.(m); const a = this.att.get(m.n); this.att.delete(m.n); if (a) m.err ? a[1](Error(m.err)) : a[0](m.r);
      };
      w.onerror = e => { console.error(e.message); this.tuer('atelier'); }; return w;
    });
  },
  demander(quoi, o = {}, dons = []) { return new Promise((r, j) => { const n = ++this.n; this.att.set(n, [r, j]); this.atelier().then(w => w.postMessage({ n, quoi, ...o }, dons)).catch(x => { this.ouvre = null; this.att.delete(n); j(x); }); }); },
  /** rend la mémoire : les modèles sont lourds */
  tuer(raison = 'arrêt') { if (raison === 'arrêt' && this.inst) this.arretInst(); this.jeton++; this.ouvre = null; this.w?.terminate(); this.w = null; this.bobine = null; for (const [, j] of this.att.values()) j(Error(raison)); this.att.clear(); },
  /** ce qui est déjà installé ; demandé d'ici, sans déranger l'atelier qui travaille */
  presents() { return import('../ateliers/reserve.js').then(m => m.presents()); },
  /** Les téléchargements se font dans un atelier à part, le seul relié à internet, qui ne reçoit ni son ni texte. */
installer(groupes, sur) { return new Promise((r, j) => { let fini = false; this.arretInst = () => { fini = true; this.inst?.terminate(); this.inst = null; j(Error('arrêt')); }; ouvrirAtelier('ateliers/installateur.js').then(w => { if (fini) return w.terminate(); const fin = (f, x) => { fini = true; w.terminate(); if (this.inst === w) this.inst = null; f(x); }; this.inst = w; w.onmessage = e => { const m = e.data; if (m.p != null) sur(m.p); else if (m.err) fin(j, Error(m.err)); else fin(r); }; w.onerror = e => fin(j, Error(e.message || 'atelier')); w.postMessage({ groupes }); }, j); }); },
};
/* poids à annoncer avant un téléchargement, en Mo */
/** la grande oreille demande un ordinateur : de la mémoire, et du temps */
const grandOrdi = () => !/Android|iPhone|iPad|Mobile/.test(navigator.userAgent) && crossOriginIsolated && (navigator.deviceMemory ?? 8) >= 8;
const POIDS = { grande: 1657, oreille: 667, dico: 131, troupe: 399, visages: 21 };
const ERREURS = { 'fermée': 'L’enregistrement est verrouillé. Relance : ton empreinte l’ouvrira.', reseau: 'La connexion a coupé. Ce qui est déjà téléchargé est gardé.', place: 'Pas assez de place sur cet appareil.', abime: 'Le fichier est arrivé abîmé. Réessaie plus tard.' };

/* ── le copiste : de l'enregistrement à la pièce ────────────── */
const Copiste = {
  id: null, cle: null, lignes: [], temps: [],
  /** Une fois par appareil, avant la première écriture : quel moteur donne exactement le bon texte, et lequel va le plus vite ? Chacun est essayé dans un atelier neuf, refermé ensuite. */
  async accorder(sur) {
    const { json } = await import('../ateliers/reserve.js'), a = await json('accord.json').catch(() => null); if (a?.v === 3 && !(a.n < 3)) return; const son = await temoinSonore(); if (!son) return; const x = son.slice(33 * SR, 45 * SR), n = (a?.v === 3 && a.n || 0) + 1, { saitVite } = await import('../ateliers/moteur.js');
    const noter = o => Oreille.demander('noter', { accord: { v: 3, gpu: false, ...o } }).catch(console.warn), essai = async mode => { sur({ accord: 1 }); try { return await Oreille.demander('essayer', { x, mode }); } catch (e) { if (e.message === 'arrêt') throw e; console.warn('essai', JSON.stringify(mode), e.message); return 0; } finally { Oreille.tuer('essai'); } };
    Oreille.sur.allege = m => sur({ allege: m.p }); await noter({ n }); Oreille.tuer('essai');   // si l'appareil cale pendant un essai, le prochain lancement restera prudent
    let vite = saitVite(), cpu = vite ? await essai({ vite }) : 0; if (!cpu) { vite = false; cpu = await essai({}); } let carte = 0; if (navigator.gpu && 'Suspending' in WebAssembly && (!cpu || cpu > 700)) carte = await essai({ gpu: true });
    await noter({ vite, cpu, carte, gpu: !!carte && (!cpu || carte < .65 * cpu) });
  },
  /** sur({ part, phase, t, l, echo, allege, accord, reveil }) : chaque petit pas */
  async ecrire(f, langues, sur) {
    const id = f.id, son = await coffre.sortir('n/' + id), cle = this.cle = coffre.cle; if (!son) throw Error('son'); await signalPret;
    const av = await coffre.sortir('e/' + id).catch(() => null), reprise = av && av.v === 2 && (av.devance ? av.langues.length > 1 && langues.length > 1 || av.langues.join() === langues.join() : av.langues.join() === langues.join() && !!av.grande === !!f.grande) ? av : null; /* le premier passage ne dépend pas des langues choisies, seulement de savoir s'il y en a une ou plusieurs */ this.id = id; this.lignes = reprise?.lignes || []; this.temps = []; 
    const pas = p => { const t = performance.now(), T = this.temps; T.push([t, p]); while (T.length > 2 && t - T[0][0] > 420000) T.shift(); };
    Object.assign(Oreille.sur, { demeler: m => sur({ demeler: 1, part: m.part }), reveil: () => sur({ reveil: 1 }), allege: m => sur({ allege: m.p }), pret: m => { pas(m.part); sur({ part: m.part, pret: 1 }); }, avance: m => { pas(m.part); sur(m); },
      etape: async m => { this.lignes.push(...m.l); sur({ part: m.part, range: 1 }); await coffre.garder('e/' + id, { v: 2, langues, ...(f.grande ? { grande: 1 } : {}), lignes: this.lignes, part: m.part, etat: m.etat }, cle).catch(console.error); } });
    try {
      await this.accorder(sur); await Carnet.ecouterPresents(f); const lexique = await Carnet.pour(f); lexique.lieux = await lieux(langues); if (!await Voute.libre(id)) throw Error('fermée'); Oreille.bobine = new Bobine(id, son.n, null, true); const M = f.ancres && await Voute.sortir('m/' + id, id, true).catch(() => null), ancres = f.ancres ? { ...f.ancres, E: f.ancres.K.map(k => M?.[k] || null) } : undefined; const voix = inscrits(f) && !f.refaire && f.musique !== 0 ? ((await coffre.sortir('i/' + id).catch(() => null))?.gens || []).map(g => g.voix).filter(Boolean) : undefined, demande = e => Oreille.demander('ecrire', { duree: son.n, bruits: bruitsDe(son.niv), langues, reprise: e, phrases: this.lignes, lexique, grande: !!f.grande, musique: f.musique, seuls: inscrits(f) && !f.refaire, sobre: (f.sobre || 0) > 1 || !!f.rapide, autour: f.tele === 1 || f.autres > 0 ? { tele: f.tele, autres: f.autres } : undefined, combien: f.combien || undefined, ancres, voix }); let r;
      try { r = await demande(reprise?.etat); } catch (x) { // la carte graphique peut lâcher (mémoire, veille) : on reprend au dernier morceau rangé, sur le processeur
        const a = await import('../ateliers/reserve.js').then(m => m.json('accord.json')).catch(() => null); if (x.message === 'arrêt' || !a?.gpu) throw x; console.warn(x.message); Oreille.tuer('perdue'); await Oreille.demander('noter', { accord: { v: 3, gpu: false, raison: 'carte perdue' } }).catch(() => 0); Oreille.tuer('perdue'); Oreille.bobine = new Bobine(id, son.n, null, true); const e = await coffre.sortir('e/' + id, cle).catch(() => null); this.lignes = e?.lignes || []; this.temps = []; r = await demande(e?.etat); }
      return { lignes: this.lignes, ...r };
    } finally { this.id = null; }
  },
  /** temps restant, en secondes, d'après la vitesse réelle de ces dernières minutes ; rien tant qu'on ne sait pas */
  reste() { const T = this.temps, a = T[0], b = T.at(-1); if (!a || b[1] - a[1] < .004 || b[0] - a[0] < 20000) return null; return (b[0] - a[0]) / 1000 * (1 - b[1]) / (b[1] - a[1]); },
};
/** l'enregistrement d'exemple sert de diapason : l'appli connaît déjà la bonne réponse */
let temoinP; const temoinSonore = () => temoinP ||= fetch('demo/enregistrement.mp3').then(r => r.arrayBuffer()).then(decoder).then(x => x.slice(0, 47 * SR)).catch(() => null);
/** l'écran reste allumé pendant qu'on écoute ou qu'on écrit */
function garderEveille() { let v = null, fin = false; const prendre = async () => { if (fin || document.hidden) return; try { v = await navigator.wakeLock?.request('screen'); } catch { /* refusé : batterie faible */ } }; prendre(); document.addEventListener('visibilitychange', prendre); return () => { fin = true; document.removeEventListener('visibilitychange', prendre); v?.release().catch(() => 0); }; }

/** les phrases trouvées deviennent une pièce ; les voix sont nommées par ordre d'entrée en scène, les chansons rangées à part */
const MUS = 'Mus', FOND = 'Fond', enFond = k => k === MUS || k === FOND;
function composer(S, qui, nomDe, bruits, origine) {
  const noms = {}, Q = {}, L = []; let k = 0; S = S.filter(s => s.x || s.q.includes('trou')).sort((a, b) => a.a - b.a || a.b - b.b);
  for (const s of S) {
    const v = qui ? qui(s) : s.v; if (v == null || v < 0) continue; if (enFond(v)) { noms[v] = v; Q[v] ||= { ...nouveau(9), n: v === MUS ? 'La musique' : 'Autour, sans jouer', hors: 1 }; } else if (!(v in noms)) { noms[v] = LETTRES[k] || 'P' + (k + 1); Q[noms[v]] = { ...nouveau(k), ...(nomDe?.(v) || {}) }; k++; }
    const l = { i: id(), k: 'r', p: noms[v], o: s.x, l: s.l || 'fr', a: +s.a.toFixed(2), b: +s.b.toFixed(2), ...(s.k >= 0 ? { n: s.k } : {}) }; if (origine) l.s = origine(s); if (s.q.length && !enFond(v)) l.q = s.q; if (s.alt?.length) l.alt = s.alt.slice(0, 4); if (s.w?.length) l.w = s.w.map(w => w[0]); if (s.dt?.some(d => d > 9)) l.dt = s.dt; L.push(l);
  }
  const pris = new Set(Object.values(Q).filter(q => !q.hors && (q.sien != null || q.n.length > 1)).map(q => q.c)); for (const q of Object.values(Q)) if (q.n.length === 1 && pris.has(q.c)) { const c = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].find(c => !Object.values(Q).some(z => z.c === c)); if (c != null) q.c = c; } /* une couleur par personne */
  return { qui: Q, l: mettreEnScene(L, bruits), noms };
}
/** paroles simultanées, silences, bruits et scènes */
function mettreEnScene(lignes, bruits = []) {
  const dites = lignes.filter(l => !enFond(l.p)); let e = 0; for (let i = 1; i < dites.length; i++) { const a = dites[i - 1], b = dites[i]; if (a.p !== b.p && a.b != null && a.b - b.a > .3) { a.e ||= ++e; b.e = a.e; } }
  const L = [{ i: id(), k: 's', x: 'Scène 1' }], did = x => L.push({ i: id(), k: 'd', x }), T = [...lignes.map(l => ({ a: l.a, l })), ...bruits.map(b => ({ a: b.a, x: b.x }))].map((t, i) => ({ ...t, i })).sort((p, q) => (p.a ?? 0) - (q.a ?? 0) || p.i - q.i); let sc = 1, av = null, son = false, vide = true, seule = false, pause = 9;
  for (const { l, x, a } of bruits.length ? T : lignes.map(l => ({ l, a: l.a }))) {
    if (!l) { // un bruit : la musique reste, le reste passe. S'il tombe pendant une phrase, il attend la suivante
      if (/^La musique/.test(x)) son = false; else if (/^Musique/.test(x)) { son = true; seule = false; } if (av != null && a - av > 40) { L.push({ i: id(), k: 's', x: 'Scène ' + ++sc }); av = a; } did(x); vide = false; continue; }
    if (enFond(l.p)) { L.push(l); continue; }
    if (av != null && a != null) { const t = a - av; if (t > 40) { L.push({ i: id(), k: 's', x: 'Scène ' + ++sc }); seule = false; } else if (t > 14 && son && !seule) { did('On n’entend plus que la musique.'); seule = true; } else if (vide && (t > 14 || t > 4 && pause > 5)) { did(t > 14 && !son ? 'Un long silence.' : 'Un temps.'); pause = 0; } }
    L.push(l); pause++; vide = true; if (l.b != null) av = Math.max(av || 0, l.b);
  }
  return L;
}
