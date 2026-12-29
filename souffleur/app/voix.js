/* ── les voix ───────────────────────────────────────────── */
/** Un bouton qui fait entendre quelque chose : il réagit dès qu'on le touche (« attend »), s'anime quand le son part (« joue »), et un second appui arrête. */
const Ecoute = {
  b: null,
  async lancer(b, faire, encore) { if (this.b === b && !encore) { this.finir(); return arreter(); } this.finir(); if (!b) return faire(); this.b = b; b.dataset.ecoute = 'attend'; b.setAttribute('aria-busy', 'true'); await image(); if (this.b !== b) return; try { await faire(); } catch (x) { console.warn(x); } finally { if (this.b === b) this.finir(); } },
  part() { const b = this.b; if (!b) return; b.dataset.ecoute = 'joue'; b.removeAttribute('aria-busy'); },
  finir() { const b = this.b; this.b = null; if (b) { delete b.dataset.ecoute; b.removeAttribute('aria-busy'); } },
};
const son = { ctx: null, bande: null };
function ctx() { son.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (son.ctx.state === 'suspended') son.ctx.resume(); return son.ctx; }
const bande = () => son.bande ||= fetch('demo/voix.mp3').then(r => r.arrayBuffer()).then(b => ctx().decodeAudioData(b));
/** t : de -1 (douce, feutrée) à 1 (vive, qui porte) */
function jouer(buf, de = 0, duree = buf.duration, vitesse = 1, t = 0) {
  return new Promise(r => { const s = ctx().createBufferSource(); s.buffer = buf; s.playbackRate.value = vitesse; let sortie = s; if (t) { const f = ctx().createBiquadFilter(), g = ctx().createGain(); f.type = 'highshelf'; f.frequency.value = 2400; f.gain.value = 8 * t; g.gain.value = 10 ** ((t > 0 ? -1.5 : 2.2) * t / 20); s.connect(f).connect(g); sortie = g; } sortie.connect(ctx().destination); s.onended = () => r(); taire = () => { s.onended = null; try { s.stop(); } catch { /* déjà fini */ } r(); }; s.start(0, de, duree); Ecoute.part(); });
}
/* voix installées sur l'appareil. Celles qui passent par internet sont écartées : elles enverraient le texte ailleurs. */
let VS = [];
function chargerVS() { try { VS = speechSynthesis.getVoices().filter(v => v.localService); } catch { VS = []; } }
if ('speechSynthesis' in window) { chargerVS(); speechSynthesis.addEventListener?.('voiceschanged', () => { chargerVS(); if (vueActuelle === 'livre' && !cur && !lect.on && !F) misenpage(); }); }
/* Une seule région par langue : jamais une phrase en français de France et la suivante en français du Canada. */
const REGIONS = { fr: ['fr-fr', 'fr-be', 'fr-ch'], es: ['es-es', 'es-us', 'es-mx'], en: ['en-gb', 'en-us'], it: ['it-it'], pt: ['pt-pt', 'pt-br'], de: ['de-de'] };
const region = v => v.lang.toLowerCase().replace('_', '-');
function voixDe(lang) { const L = VS.filter(v => region(v).startsWith(lang)); for (const r of [...(navigator.languages || []).map(x => x.toLowerCase()).filter(x => x.startsWith(lang + '-') && x !== 'fr-ca'), ...(REGIONS[lang] || [])]) { const M = L.filter(v => region(v) === r); if (M.length) return M; } return L.length ? L.filter(v => region(v) === region(L[0])) : []; }
/* femme ou homme ? Les appareils ne le disent pas : on reconnaît les voix les plus répandues à leur nom, et on ajuste la hauteur des autres */
const DAMES = /am[ée]lie|marie|audrey|aur[ée]lie|hortense|julie|denise|[ée]lo[iï]se|virginie|celine|c[ée]line|chantal|m[oó]nica|paulina|helena|laura|elvira|sabina|samantha|karen|kate|serena|martha|susan|hazel|zira|libby|sonia|alice|elsa|isabella|joana|francisca|anna|katja|petra|hedda|fr-fr-x-(fra|frc|vlf)|es-es-x-(eea|eec|eee)|en-gb-x-(gba|gbc|gbg)|female|femme|flo|sandy|shelley|grandma/i, MESSIEURS = /thomas|nicolas|paul|claude|henri|jacques|jorge|juan|diego|pablo|[áa]lvaro|daniel|arthur|oliver|george|ryan|david|mark|alex|fred|luca|cosimo|diego|duarte|stefan|conrad|markus|fr-fr-x-(frb|frd)|es-es-x-(eed|eef)|en-gb-x-(gbb|gbd|rjs)|\bmale\b|homme|eddy|reed|rocko|grandpa/i;
const sexe = v => DAMES.test(v.name) ? 'F' : MESSIEURS.test(v.name) ? 'M' : null, estFemme = q => q.v?.[0] === 'F', ECARTS = [1, .87, 1.15, .94, 1.07];
function voixSys(k, lang) {
  const q = P.qui[k], L = voixDe(lang); if (!L.length) return null; const g = estFemme(q) ? 'F' : 'M', B = L.filter(v => sexe(v) === g), M = B.length ? B : L.filter(v => !sexe(v)).length ? L.filter(v => !sexe(v)) : L, freres = Object.keys(P.qui).filter(x => estFemme(P.qui[x]) === estFemme(q)), n = Math.max(0, freres.indexOf(k)), v = (q.s && L.find(v => v.name === q.s)) || M[n % M.length], s = sexe(v);
  return { v, h: clamp(q.h * (s === g ? 1 : g === 'F' ? 1.32 : .7) * ECARTS[Math.floor(n / M.length) % 5], .1, 2), d: clamp(q.d * (1 + .05 * (q.t || 0)), .5, 2), f: clamp(.86 + .14 * (q.t || 0) + (q.t > 0 ? 0 : .14), .5, 1) };
}
const clipOK = () => P.demo;
function etiquetteVoix(k) {
  const q = P.qui[k]; if (clipOK() || NAT.ok || NAT.la) return (estFemme(q) ? 'femme' : 'homme') + ', voix ' + NATURELLES[q.v];
  const s = voixSys(k, 'fr'); return s ? (estFemme(q) ? 'femme' : 'homme') + (s.h < .78 ? ', voix grave' : s.h > 1.3 ? ', voix aiguë' : '') : 'voix à installer';
}
function parler(txt, lang, k, f) {
  let s = voixSys(k, lang); if (!s && lang !== 'fr' && f) { lang = 'fr'; txt = aLire(f); s = voixSys(k, 'fr'); }
  if (!s) { mot('Aucune voix de lecture sur cet appareil. Installe les voix naturelles dans le menu.'); return dodo(clamp(txt.length * 60, 700, 6000)); }
  return new Promise(r => {
    const u = new SpeechSynthesisUtterance(txt); u.voice = s.v; u.lang = s.v.lang; u.pitch = s.h; u.rate = clamp(s.d * ALLURE.v, .5, 2.5); u.volume = s.f; let fini = false;
    const fin = () => { if (!fini) { fini = true; clearTimeout(g); r(); } }, g = setTimeout(fin, 5000 + txt.length * 140);
    u.onstart = () => Ecoute.part(); u.onend = u.onerror = fin; taire = () => { speechSynthesis.cancel(); fin(); }; speechSynthesis.cancel(); speechSynthesis.speak(u);
  });
}

/* voix naturelles : modèle libre, téléchargé une fois, puis tout se passe sur l'appareil. Aucun son fabriqué n'est gardé. */
const NAT = {
  ok: false, w: null, attente: new Map(), memoire: new Map(), n: 0, pret: null, la: false, file: [], occupe: null,
  async presente() { return this.la ||= (await Oreille.presents()).troupe; },
  demarrer() {
    return this.pret ||= (async () => {
      if (!await this.presente()) { this.pret = null; return false; } this.w = await ouvrirAtelier('ateliers/voix-atelier.js');
      const p = new Promise((r, j) => { this.w.onmessage = e => { const m = e.data; if (m.allege != null) return mot(`Les comédiens s’échauffent, une seule fois : ${Math.round(m.allege * 100)} %`, 60000); if (m.pret) r(true); else if (m.err && !m.n) j(Error(m.err)); else { const a = this.attente.get(m.n); this.attente.delete(m.n); a?.(m.err ? null : m); } }; this.w.onerror = j; });
      this.w.postMessage({ preparer: 1 }); await p; return this.ok = true;
    })().catch(x => { this.pret = null; throw x; });
  },
  /** Rend un son prêt à jouer ; déjà fabriqué, il est relu. La phrase qu'on attend passe devant celles qu'on prépare. */
  son(txt, lang, q, l, vf, vite) {
    const vrai = l && !vf && !l.muet && !l.sec && !P.livrets?.[l.p] && (REC.la || P.muet) && l.b - l.a > .25 && q.suit === 1, cle = [q.v, q.w || '', q.h, q.d, q.suit || 0, ALLURE.v, lang, l && !vf ? l.i + l.a + l.b : '', txt].join('|'), M = this.memoire; let e = M.get(cle);
    if (e) { M.delete(cle); M.set(cle, e); if (vite && !e.fait) e.vite = ++this.n; } else { e = { cle, vite: vite ? ++this.n : 0, txt, lang, q, l, vrai }; e.p = new Promise(ok => e.ok = ok); M.set(cle, e); this.file.push(e); for (const [c, x] of M) { if (M.size <= 90) break; if (x.fait) M.delete(c); } }
    if (vite && !e.fait && this.occupe && this.occupe !== e && !this.occupe.vite) this.w.postMessage({ laisse: this.occupe.n }); this.suivant(); return e.p;
  },
  /** pendant une écriture, sur un téléphone, les comédiens rendent leur mémoire */
  reposer() { if (!this.w || lect.on) return; this.w.terminate(); for (const [, f] of this.attente) f(null); this.attente.clear(); this.vider(); Object.assign(this, { w: null, ok: false, pret: null, occupe: null }); },
  /** on ne prépare plus ce que personne n'attend */
  vider() { for (const e of this.file.splice(0)) { this.memoire.delete(e.cle); e.ok(null); } if (this.occupe) this.occupe.vite = 0; },
  async suivant() {
    if (this.occupe || !this.file.length || !this.w) return; this.file.sort((a, b) => b.vite - a.vite); const e = this.occupe = this.file.shift(), { q, l } = e, n = e.n = ++this.n; let r = null;
    try {
      const ton = e.vrai ? await Ton.de(l).catch(() => null) : null, x = e.vrai && !ton ? await extrait(Math.max(0, l.a - .04), Math.min(l.a + 28, l.b + .1), false, true).catch(() => null) : null, son = x && Float32Array.from(x), ry = e.vrai || !l ? {} : rythme(l, e.txt), d = clamp(q.d ?? 1, .5, 2) * ALLURE.v * (e.vrai || ry.allant ? 1 : clamp(((q.tim?.debit || 13.5) / 13.5) ** .7, .8, 1.25));
      r = await new Promise(ok => { this.attente.set(n, ok); this.w.postMessage({ n, txt: e.txt, lang: e.lang, voix: q.v + (q.w ? '+' + q.w : ''), h: q.h, vite: d, ...ry, calque: e.vrai ? 1 : 0, presse: e.vite ? 1 : 0, vrai: son, ton, note: q.tim?.hz, debit: q.tim?.debit, fort: l && l.b != null && !l.muet ? force(l) : 0 }, son ? [son.buffer] : []); });
    } catch (x) { console.warn(x); }
    this.occupe = null; if (r?.laisse) this.file.push(e); else if (!r?.p) { this.memoire.delete(e.cle); e.ok(null); } else { const b = ctx().createBuffer(1, r.p.length, r.sr), c = b.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = r.p[i] / 32768; e.fait = 1; e.q = e.l = null; e.ok(b); } this.suivant();
  },
};
/** La vraie phrase donne son allure : combien de lettres par seconde, et où elle s'arrête. Rien qu'avec l'heure de chaque mot : l'enregistrement reste fermé. */
function rythme(l, txt) {
  if (l.b == null || l.muet || l.sec || l.b - l.a < .3) return {}; const lettres = s => (s.match(/[\p{L}\p{N}]/gu) || []).length, dit = aLire(l.o || ''), T = dit.match(/\S*[\p{L}\p{N}]\S*(?:\s+[^\p{L}\p{N}\s]+(?=\s|$))*/gu) || [], O = []; let vide = 0;
  if (dit === txt && l.w?.length === T.length) { let m = []; T.forEach((x, i) => { m.push(x); if (i === T.length - 1) return O.push({ t: m.join(' '), p: 0 }); const trou = l.w[i + 1] - l.w[i] - 1.3 * (lettres(x) / 13.5 + .08); if (trou < .35) return; vide += trou; if (lettres(m.join('')) > 2 && lettres(T.slice(i + 1).join('')) > 2) { O.push({ t: m.join(' '), p: +Math.min(1.3, trou).toFixed(2) }); m = []; } }); }
  const n = lettres(txt); return { ...(O.length > 1 ? { morceaux: O } : {}), ...(n > 5 ? { allant: +clamp(n / Math.max(.25, l.b - l.a - vide), 9.5, 18).toFixed(1) } : {}) };
}
/** de combien cette phrase a été dite plus fort, ou plus bas, que d'habitude par la même personne (décibels) */
const forces = new Map();
function force(l) {
  if (!REC.niv) return 0; const haut = x => { const t = Array.from(REC.niv.subarray(Math.floor(x.a / REC.pas), Math.ceil(x.b / REC.pas))).sort((a, b) => a - b); return t.length ? t[Math.floor(t.length * .9)] : null; }, c = P.id + '|' + l.p; let m = forces.get(c);
  if (m === undefined) { const L = P.l.filter(x => x.k === 'r' && x.p === l.p && x.b - x.a > .6).slice(0, 80).map(haut).filter(x => x != null).sort((a, b) => a - b); forces.set(c, m = L.length > 3 ? L[L.length >> 1] : null); } const h = haut(l); return m == null || h == null ? 0 : clamp((h - m) * .7, -7, 5);
}

/* ── la lecture ─────────────────────────────────────────── */
/* le rythme choisi par la personne qui écoute : v la vitesse, s les silences entre les répliques (0 aucun, 1 courts, 3 longs) */
const ALLURE = { v: clamp(+reglages.lire().vitesse || 1, .5, 2), s: reglages.lire().silences ?? 1 }, VITESSES = [.8, 1, 1.25, 1.5];
const enFois = v => '×' + String(v).replace('.', ',');
function changerVitesse(v) { ALLURE.v = v; reglages.garder({ vitesse: v }); $('#b-vitesse').textContent = enFois(v); $('#b-vitesse').setAttribute('aria-label', 'Vitesse de lecture : ' + enFois(v)); if (lect.on && R.lu) lire(R.lu); }
/** plus vite ou plus lentement sans changer la hauteur : de courts morceaux se recouvrent là où ils se ressemblent */
function etirer(b, de, duree, v) {
  const sr = b.sampleRate, x = b.getChannelData(0).subarray(Math.floor(de * sr), Math.min(b.length, Math.ceil((de + duree) * sr))); if (Math.abs(v - 1) < .02 || x.length < 4096) return null; const W = Math.round(sr * .03), H = W >> 1, J = Math.round(sr * .008), n = Math.floor(x.length / v), r = ctx().createBuffer(1, n + W, sr), y = r.getChannelData(0); let p = 0;
  for (let o = 0; o + W < n; o += H) { const c = Math.round(o * v); let m = -1e9, q = c; if (o) for (let j = Math.max(0, c - J); j <= Math.min(x.length - W, c + J); j += 2) { let s = 0; for (let i = 0; i < H; i += 4) s += x[j + i] * x[p + H + i]; if (s > m) { m = s; q = j; } } for (let i = 0; i < W && q + i < x.length; i++) y[o + i] += x[q + i] * (.5 - .5 * Math.cos(2 * Math.PI * i / W)); p = Math.min(q, x.length - 2 * W); } return r;
}
const lect = { on: false, jeton: 0 };
const veutVF = t => R.langue === 'vf' && t.l !== 'fr' && t.f;
function clip(l, t, vf) { if (!clipOK()) return null; const d = DEMO?.l.find(x => x.i === l.i); if (!d || (vf ? d.f !== t.f : d.o !== t.o)) return null; return BANDE[l.i + (vf ? 'f' : 'o')]; }
async function dire(l, jeton) {
  const t = tx(l), vf = veutVF(t), lang = vf ? 'fr' : t.l, txt = aLire(vf ? t.f : t.o), q = P.qui[l.p];
  if (!/[\p{L}\p{N}]/u.test(txt)) return dodo(600);
  if (q.m) return dodo(clamp(txt.length * 64, 800, 9000));          // ce rôle est joué par la personne qui répète
  if (!vf && (R.ecoute === 'reel' ? voixDansLaPiece(l.p) || R.edition && !gardeVoix(l.p) || OUVERTS[l.p] : R.edition && !gardeVoix(l.p)) && REC.la && l.b && !l.muet) return ecouterReel(l.a - .05, l.b + .08, { vit: ALLURE.v });
  const c = clip(l, t, vf); if (c) { const b = await bande(), e = etirer(b, c[0], c[1] + .06, ALLURE.v); return jeton === lect.jeton ? e ? jouer(e) : jouer(b, c[0], c[1] + .06) : null; }
  if (await comediens()) { attend(l.i); const b = await NAT.son(txt, lang, q, l, vf, true); if (jeton !== lect.jeton) return; attend(); if (b) return jouer(b, 0, b.duration, 1, q.t); }
  return parler(txt, lang, l.p, t.f);
}
/** les voix de comédiens sont-elles là ? On les réveille s'il le faut. */
async function comediens(discret) { if (NAT.ok) return true; if (!NAT.la) return false; if (Plumes.f && !grandOrdi() && (navigator.deviceMemory ?? 4) < 8) { if (!discret) mot('Pendant l’analyse, la voix du téléphone remplace les comédiens.', 5000); return false; } if (!NAT.pret && !discret) mot('Les comédiens s’échauffent…', 60000); const o = await NAT.demarrer().catch(() => false); if (/échauffent/.test($('#mot').textContent)) $('#mot').hidden = true; return o; }
/** à l'ouverture d'une pièce, sans rien demander : la première réplique partira aussitôt */
function echauffer() { if (P.demo || Plumes.f || R.ecoute === 'reel') return; setTimeout(async () => { if (vueActuelle !== 'livre' || !await NAT.presente().catch(() => false)) return; if (await comediens(true)) preparerPage(0); }, 700); }
/** les premières phrases de la page ouverte, prêtes avant qu'on les demande */
let prepT; function preparerPage(ms = 500) { clearTimeout(prepT); if (!NAT.ok || P.demo || R.edition || R.ecoute === 'reel' || Plumes.f) return; prepT = setTimeout(() => { if (lect.on || vueActuelle !== 'livre') return; NAT.vider(); const vues = new Set([...livre.querySelectorAll('.page>.corps>.phr')].map(x => x.dataset.i)); preparerVoix(parlees().filter(l => vues.has(l.i)).slice(0, 6)); }, ms); }
function preparerVoix(L) { if (!NAT.ok || R.ecoute === 'reel') return; for (const l of L) { const t = tx(l), vf = veutVF(t), q = P.qui[l.p]; if (!q.m && !clip(l, t, vf)) NAT.son(aLire(vf ? t.f : t.o), vf ? 'fr' : t.l, q, l, vf); } }
/** la voix se prépare : le haut-parleur touché bat aussitôt */
function attend(i) { livre.querySelectorAll('.attend').forEach(x => x.classList.remove('attend')); if (i) livre.querySelector(`.page>.corps>.phr[data-i="${i}"]`)?.classList.add('attend'); }
async function lire(depuis) {
  arreter(); const mien = lect.jeton; if (depuis) { marquer(depuis); attend(depuis); await image(); if (mien !== lect.jeton) return; } ctx(); const jeton = lect.jeton, eveil = garderEveille(); lect.eveil = eveil; let L = parlees(); if (!L.length) return mot('Il n’y a encore rien à lire.');
  let k = Math.max(0, L.findIndex(x => x.i === depuis)), page = null; lect.on = true; etatLecture();
  while (k < L.length) {
    const l = L[k]; R.lu = l.i; await page; page = montrer(l.i).then(() => { if (jeton === lect.jeton) marquer(l.i); }); await Promise.race([page, dodo(140)]); if (jeton !== lect.jeton) return; // la voix n'attend pas que la page ait fini de tourner
    marquer(l.i); const dit = dire(l, jeton); preparerVoix(L.slice(k + 1, k + 6)); await dit; if (jeton !== lect.jeton) return;
    const V = visibles(), a = V.findIndex(x => x.i === l.i), suite = V[a + 1];
    await dodo((suite && suite.k !== 'r' ? 420 : suite && suite.e && suite.e === l.e ? 0 : suite && suite.p !== l.p ? 130 : 60) * ALLURE.s / ALLURE.v); if (jeton !== lect.jeton) return;
    L = parlees(); k = L.findIndex(x => x.i === l.i) + 1; if (!k) break;
  }
  R.lu = null; arreter();
}
function arreter() { lect.jeton++; lect.on = false; lect.eveil?.(); lect.eveil = null; taire(); taire = () => {}; NAT.vider(); marquer(); attend(); etatLecture(); sauver(); }
function etatLecture() { document.body.classList.toggle('lecture', lect.on); $('#b-lire').setAttribute('aria-label', lect.on ? 'Mettre en pause' : 'Écouter'); }
function lireOuPause() {
  if (lect.on) { const i = R.lu; arreter(); R.lu = i; return; }
  const vues = [...livre.querySelectorAll('.page>.corps>.phr')].map(x => x.dataset.i).filter(i => parlees().some(l => l.i === i));
  lire(R.lu && (vues.includes(R.lu) || !vues.length) ? R.lu : vues[0]);
}
/** une phrase à elle, plutôt courte : la voix se fabrique d'autant plus vite */
function phraseEssai(k) { const L = parlees().filter(x => x.p === k), n = l => aLire(tx(l).o).length, l = L.find(x => n(x) > 18 && n(x) < 62 && !x.q?.length) || L.find(x => n(x) > 8 && n(x) < 90) || L[0]; return { l, txt: l ? aLire(tx(l).o) : 'Bonjour, c’est ma voix.', lang: l ? tx(l).l : 'fr' }; }
async function essai(k) {
  arreter(); ctx(); const { l, txt, lang } = phraseEssai(k), q = P.qui[k];
  const c = l && clip(l, tx(l), false); if (c && !q.t && q.v === DEMO?.qui[k]?.v && q.h === DEMO.qui[k].h && q.d === DEMO.qui[k].d) return jouer(await bande(), c[0], c[1] + .06);
  const jeton = lect.jeton; if (await comediens()) { const b = await NAT.son(txt, lang, q, l, false, true); if (jeton !== lect.jeton) return; if (b) return jouer(b, 0, b.duration, 1, q.t); }
  return parler(txt, lang, k, l && tx(l).f);
}
/** la fiche d'un personnage s'ouvre : sa voix se prépare, et celles qu'on pourrait lui donner aussi. Le bouton répondra aussitôt. */
async function preparerEssais(k, encore) {
  if (Plumes.f || !await NAT.presente().catch(() => false) || !await comediens(true) || !encore()) return; const { l, txt, lang } = phraseEssai(k), q = P.qui[k]; if (await NAT.son(txt, lang, q, l) === null || !encore()) return;
  for (const v of Object.keys(NATURELLES)) if (v[0] === (q.v?.[0] || 'F') && v !== q.v) NAT.son(txt, lang, { ...q, v, w: undefined }, l);
}
