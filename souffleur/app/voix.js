/* ── les voix ───────────────────────────────────────────── */
/** Un bouton qui fait entendre quelque chose : il réagit dès qu'on le touche (« attend »), s'anime quand le son part (« joue »), et un second appui arrête. */
const Ecoute = {
  b: null,
  async lancer(b, faire, encore) { if (this.b === b && !encore) { this.finir(); return arreter(); } this.finir(); if (!b) return faire(); this.b = b; b.dataset.ecoute = 'attend'; b.setAttribute('aria-busy', 'true'); await image(); if (this.b !== b) return; try { await faire(); } catch (x) { console.warn(x); } finally { if (this.b === b) this.finir(); } },
  part() { Attente.cacher(); const b = this.b; if (!b) return; b.dataset.ecoute = 'joue'; b.removeAttribute('aria-busy'); },
  finir() { const b = this.b; this.b = null; if (b) { delete b.dataset.ecoute; b.removeAttribute('aria-busy'); } },
};
/** On a touché « lire » et rien ne s'entend encore : la lampe tourne, et une barre dit où on en est. Elle disparaît au premier son. */
const Attente = {
  t: 0, h: 0, la: false, texte: '', part: null, base: 0,
  debut(texte, ms = 180) { this.texte = texte; this.part = null; this.base = 0; if (this.la) return this.peindre(); clearTimeout(this.t); this.t = setTimeout(() => { if (!lect.on) return; this.la = true; document.body.classList.add('prepare'); $('#attente').hidden = false; this.peindre(); this.h = setInterval(() => this.peindre(), 120); }, ms); },
  /** part : de 0 à 1, ou rien quand on ne sait pas */
  dire(texte, part) { this.texte = texte; this.part = part ?? null; if (this.la) this.peindre(); },
  peindre() {
    if (NAT.eveil && !NAT.ok) { this.base = .7; this.texte = 'Les voix se réveillent'; this.part = .7 * Math.min(.96, (performance.now() - NAT.eveil) / (reglages.lire().reveil || 8000)); } const p = this.part, z = $('#attente'), t = $('#b-lire .tour');
    z.firstChild.textContent = this.texte; z.classList.toggle('sans', p == null); z.querySelector('b').style.width = p == null ? '' : Math.round(p * 100) + '%'; document.body.classList.toggle('compte', p != null); t.style.strokeDasharray = p == null ? '' : `${Math.max(1, p * 100)} 200`;
  },
  cacher() { clearTimeout(this.t); clearInterval(this.h); if (!this.la) return; this.la = false; document.body.classList.remove('prepare', 'compte'); $('#attente').hidden = true; },
};
const son = { ctx: null, bande: null };
function ctx() { son.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (son.ctx.state === 'suspended') son.ctx.resume(); return son.ctx; }
const bande = () => son.bande ||= fetch('demo/voix.mp3').then(r => r.arrayBuffer()).then(b => ctx().decodeAudioData(b));
/* tout passe par la même sortie : la première réplique y arrive en douceur, jamais d'un coup */
function sortieSon() { if (!son.sortie) { son.sortie = ctx().createGain(); son.sortie.connect(ctx().destination); } return son.sortie; }
function enDouceur() { const g = sortieSon().gain, t = ctx().currentTime; g.cancelScheduledValues(t); g.setValueAtTime(.18, t); g.linearRampToValueAtTime(1, t + 1.4); }
/** attend une heure de l'horloge du son. Si elle s'arrête (un appel, une autre appli), on la relance ; si elle ne repart pas, on n'attend pas pour toujours. */
async function jusqua(t, encore = () => true) { const c = ctx(); let vu = c.currentTime, fige = 0; while (encore() && c.currentTime < t - .004) { const p = Math.min(200, Math.max(4, (t - c.currentTime) * 1000)); await dodo(p); if (c.currentTime > vu) { vu = c.currentTime; fige = 0; } else if ((fige += p) > 600) { c.resume?.().catch(() => 0); if (fige > 6000) return false; } } return true; }
const SONS = new Set();
/** t : de -1 (douce, feutrée) à 1 (vive, qui porte). quand : l'heure de départ ; avant : rendre la main un peu avant la fin, pour que la suite s'enchaîne sans trou */
async function jouer(buf, de = 0, duree = buf.duration, vitesse = 1, t = 0, { quand = 0, avant = 0 } = {}) {
  const c = ctx(), s = c.createBufferSource(), g = c.createGain(); if (c.state !== 'running') await Promise.race([c.resume(), dodo(800)]).catch(() => 0); s.buffer = buf; s.playbackRate.value = vitesse; let sortie = s; if (t) { const f = c.createBiquadFilter(); f.type = 'highshelf'; f.frequency.value = 2400; f.gain.value = 8 * t; s.connect(f); sortie = f; } sortie.connect(g).connect(sortieSon());
  const a = Math.max(c.currentTime + .015, quand), z = a + duree / vitesse, v = 10 ** ((t > 0 ? -1.5 : 2.2) * t / 20), o = { s, g }; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + .02); lect.fin = z; let fini = false; SONS.add(o); s.onended = () => SONS.delete(o);
  taire = () => { fini = true; const t = c.currentTime; for (const x of SONS) { try { x.g.gain.cancelScheduledValues(t); x.g.gain.setTargetAtTime(0, t, .012); x.s.stop(t + .06); } catch { /* déjà fini */ } } SONS.clear(); }; s.start(a, de, duree); if (a - c.currentTime > .05) await jusqua(a, () => !fini); if (!fini) Ecoute.part(); await jusqua(z - avant, () => !fini);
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
  if (!s) { mot('Aucune voix de lecture ici. Installe les comédiens dans le menu.'); return dodo(clamp(txt.length * 60, 700, 6000)); }
  return new Promise(r => {
    const u = new SpeechSynthesisUtterance(txt); u.voice = s.v; u.lang = s.v.lang; u.pitch = s.h; u.rate = clamp(s.d * ALLURE.v, .5, 2.5); u.volume = s.f; let fini = false;
    const fin = () => { if (!fini) { fini = true; clearTimeout(g); r(); } }, g = setTimeout(fin, 5000 + txt.length * 140);
    setTimeout(() => { if (!fini && speechSynthesis.speaking) Ecoute.part(); }, 1200); /* certaines voix ne préviennent pas qu'elles commencent */
    u.onstart = () => Ecoute.part(); u.onend = u.onerror = fin; taire = () => { speechSynthesis.cancel(); fin(); }; speechSynthesis.cancel(); speechSynthesis.speak(u);
  });
}

/* le temps d'une phrase : une part fixe, qui vaut FIXE pas de calcul, et chaque pas. En dessous de PASMIN pas, la voix se dégrade. */
const FIXE = 2.5, PASMIN = 4;
/* voix naturelles : modèle libre, téléchargé une fois, puis tout se passe sur l'appareil. Aucun son fabriqué n'est gardé. */
const NAT = {
  mesures: 0, eveil: 0, ok: false, w: null, attente: new Map(), memoire: new Map(), n: 0, pret: null, la: false, file: [], occupe: null,
  async presente() { return this.la ||= (await Oreille.presents()).troupe; },
  demarrer() {
    return this.pret ||= (async () => {
      if (!await this.presente()) { this.pret = null; return false; } this.w = await ouvrirAtelier('ateliers/voix-atelier.js');
      const p = new Promise((r, j) => { this.w.onmessage = e => { const m = e.data; if (m.allege != null) { this.eveil = 0; if (Attente.la) return Attente.dire('Première fois : je range les voix', m.allege); return mot(`Les comédiens s’échauffent, une seule fois : ${Math.round(m.allege * 100)} %`, 60000); } if (m.pret) r(true); else if (m.err && !m.n) j(Error(m.err)); else { const a = this.attente.get(m.n); this.attente.delete(m.n); a?.(m.err ? null : m); } }; this.w.onerror = j; });
      const t0 = this.eveil = performance.now(); this.w.postMessage({ preparer: 1 }); await p; if (this.eveil) reglages.garder({ reveil: Math.round(performance.now() - t0) }); this.eveil = 0; return this.ok = true;
    })().catch(x => { this.pret = null; this.eveil = 0; throw x; });
  },
  cle: (txt, lang, q, l, vf) => [q.v, q.w || '', q.h, q.d, q.suit || 0, ALLURE.v, lang, l && !vf ? l.i + l.a + l.b : '', txt].join('|'),
  /** combien de secondes de son sont prêtes d'avance, à partir de la réplique qu'on entend */
  avance(avec) { if (!lect.on) return 1e3; const L = parlees(); let k = L.findIndex(x => x.i === R.lu), s = Math.max(0, (lect.fin || 0) - ctx().currentTime); if (k < 0) return s; for (const l of L.slice(avec ? k : k + 1, k + 16)) { const t = tx(l), vf = veutVF(t), e = this.memoire.get(this.cle(aLire(vf ? t.f : t.o), vf ? 'fr' : t.l, P.qui[l.p], l, vf)); if (!e?.fait) break; s += e.fait; } return s; },
  /** Le comédien est plus naturel quand il prend son temps (8 pas), mais il doit être prêt à l'heure : on choisit d'après la vitesse de cet appareil et l'avance qu'on a. */
  pas(e) { if (!lect.on && !e.vite) return 8; const d = Math.max(.8, e.txt.length / 14) / ALLURE.v, t = e.vite ? .5 : this.avance() * .7; return Math.floor(clamp(t / (d * this.cout) - FIXE, PASMIN, 8)); },
  /** pour suivre une mélodie : plusieurs prises, s'il y a le temps */
  prises(e) { if (!e.vrai || e.vite) return 1; if (!lect.on) return 3; return clamp(Math.floor(this.avance() * .7 / (Math.max(.8, e.txt.length / 14) / ALLURE.v * this.cout * (FIXE + 8))), 1, 3); },
  cout: reglages.lire().cout || .12,
  /** avant le premier mot : la première réplique, et assez d'avance pour ne plus s'arrêter ensuite. Un appareil lent en demande plus. */
  async reserve(L, bon) {
    const lent = this.cout * (FIXE + PASMIN), but = lent < .45 ? 2 : lent < .85 ? 5 : 12; preparerVoix(L.slice(0, 1), true); preparerVoix(L.slice(1, 16)); const t0 = performance.now(); let t1 = 0;
    while (bon() && this.ok) { const a = this.avance(true), reste = this.file.length || this.occupe, z = Attente.base; Attente.dire('Les voix se préparent', z + (1 - z) * Math.min(1, a / but)); if (a >= but || !reste) break; if (a && !t1) t1 = performance.now(); if (t1 && performance.now() - t1 > 8000 || performance.now() - t0 > 30000) break; await dodo(40); }
  },
  /** Rend un son prêt à jouer ; déjà fabriqué, il est relu. La phrase qu'on attend passe devant celles qu'on prépare. */
  son(txt, lang, q, l, vf, vite) {
    const vrai = l && !vf && !l.muet && !l.sec && !P.livrets?.[l.p] && (REC.la || P.muet) && l.b - l.a > .25 && q.suit === 1, cle = this.cle(txt, lang, q, l, vf), M = this.memoire; let e = M.get(cle);
    if (e) { M.delete(cle); M.set(cle, e); if (vite && !e.fait) e.vite = ++this.n; } else { e = { cle, vite: vite ? ++this.n : 0, txt, lang, q, l, vrai }; e.p = new Promise(ok => e.ok = ok); M.set(cle, e); this.file.push(e); for (const [c, x] of M) { if (M.size <= 90) break; if (x.fait) M.delete(c); } }
    if (vite && !e.fait && this.occupe && this.occupe !== e && !this.occupe.vite) this.w.postMessage({ laisse: this.occupe.n }); this.suivant(); return e.p;
  },
  /** pendant une écriture, sur un téléphone, les comédiens rendent leur mémoire */
  reposer() { if (!this.w || lect.on) return; this.w.terminate(); for (const [, f] of this.attente) f(null); this.attente.clear(); this.vider(); Object.assign(this, { w: null, ok: false, pret: null, occupe: null }); },
  /** on ne prépare plus ce que personne n'attend */
  vider() { for (const e of this.file.splice(0)) { this.memoire.delete(e.cle); e.ok(null); } if (this.occupe) this.occupe.vite = 0; },
  async suivant() {
    if (this.occupe || !this.file.length || !this.w) return; this.file.sort((a, b) => b.vite - a.vite); const e = this.occupe = this.file.shift(), { q, l } = e, n = e.n = ++this.n, pas = this.pas(e); let r = null;
    try {
      const ton = e.vrai ? await Ton.de(l).catch(() => null) : null, x = e.vrai && !ton ? await extrait(Math.max(0, l.a - .04), Math.min(l.a + 28, l.b + .1), false, true).catch(() => null) : null, son = x && Float32Array.from(x), ry = l ? rythme(l, e.txt) : {}, d = clamp(q.d ?? 1, .5, 2) * ALLURE.v * (ry.allant ? 1 : clamp(((q.tim?.debit || 13.5) / 13.5) ** .7, .8, 1.25));
      r = await new Promise(ok => { this.attente.set(n, ok); this.w.postMessage({ n, txt: e.txt, lang: e.lang, voix: q.v + (q.w ? '+' + q.w : ''), h: q.h, vite: d, ...ry, calque: e.vrai ? 1 : 0, prises: this.prises(e), pas, vrai: son, ton, note: q.tim?.hz, debit: q.tim?.debit, fort: l && l.b != null && !l.muet ? force(l) : 0 }, son ? [son.buffer] : []); });
    } catch (x) { console.warn(x); }
    this.occupe = null; if (r?.laisse) this.file.push(e); else if (!r?.p) { this.memoire.delete(e.cle); e.ok(null); } else { const b = ctx().createBuffer(1, r.p.length, r.sr), c = b.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = r.p[i] / 32768; if (r.ms && b.duration > .8) { this.cout = clamp(.7 * this.cout + .3 * r.ms / 1000 / (b.duration * (FIXE + r.pas) * (r.prises || 1)), .004, 1.5); if (++this.mesures % 12 === 0) reglages.garder({ cout: +this.cout.toFixed(4) }); } e.fait = b.duration; e.q = e.l = null; e.ok(b); } this.suivant();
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
const lect = { on: false, jeton: 0, fin: 0 };
const veutVF = t => R.langue === 'vf' && t.l !== 'fr' && t.f;
function clip(l, t, vf) { if (!clipOK()) return null; const d = DEMO?.l.find(x => x.i === l.i); if (!d || (vf ? d.f !== t.f : d.o !== t.o)) return null; return BANDE[l.i + (vf ? 'f' : 'o')]; }
async function dire(l, jeton, o) {
  const t = tx(l), vf = veutVF(t), lang = vf ? 'fr' : t.l, txt = aLire(vf ? t.f : t.o), q = P.qui[l.p];
  if (!/[\p{L}\p{N}]/u.test(txt)) { Attente.cacher(); return dodo(600); }
  if (q.m) { Attente.cacher(); return dodo(clamp(txt.length * 64, 800, 9000)); }          // ce rôle est joué par la personne qui répète
  if (!vf && (R.ecoute === 'reel' ? voixDansLaPiece(l.p) || R.edition && !gardeVoix(l.p) || OUVERTS[l.p] : R.edition && !gardeVoix(l.p)) && REC.la && l.b && !l.muet) { Attente.debut('J’ouvre l’enregistrement', 350); return ecouterReel(l.a - .05, l.b + .08, { vit: ALLURE.v }); }
  const c = clip(l, t, vf); if (c) { const b = await bande(), e = etirer(b, c[0], c[1] + .06, ALLURE.v); return jeton === lect.jeton ? e ? jouer(e, 0, e.duration, 1, 0, o) : jouer(b, c[0], c[1] + .06, 1, 0, o) : null; }
  if (await comediens()) { attend(l.i); if (!Attente.la) Attente.debut('La suite arrive', 350); const b = await NAT.son(txt, lang, q, l, vf, true); if (jeton !== lect.jeton) return; attend(); Attente.cacher(); if (b) return jouer(b, 0, b.duration, 1, q.t, o); }
  return parler(txt, lang, l.p, t.f);
}
/** les voix de comédiens sont-elles là ? On les réveille s'il le faut. */
async function comediens(discret) { if (NAT.ok) return true; if (!NAT.la && !await NAT.presente().catch(() => false)) return false; if (Plumes.f && !grandOrdi() && (navigator.deviceMemory ?? 4) < 8) { if (!discret) mot('Pendant l’écriture, la voix du téléphone remplace les comédiens.', 5000); return false; } if (!NAT.pret && !discret && !lect.on) mot('Les comédiens s’échauffent…', 60000); const o = await NAT.demarrer().catch(() => false); if (/échauffent/.test($('#mot').textContent)) $('#mot').hidden = true; return o; }
/** à l'ouverture d'une pièce, sans rien demander : la première réplique partira aussitôt */
function echauffer() { if (P.demo || Plumes.f || R.ecoute === 'reel') return; setTimeout(async () => { if (vueActuelle !== 'livre' || !await NAT.presente().catch(() => false)) return; if (await comediens(true)) preparerPage(0); }, 700); }
/** dès l'accueil, si l'appareil a la place : les réveiller prend quelques secondes, autant que ce soit avant d'ouvrir une pièce */
function reveiller() { setTimeout(async () => { if ((navigator.deviceMemory ?? 4) < 4 || Plumes.f || Micro.actif || document.hidden || !Bibli.L.some(f => f.etat === 'pret')) return; if (await NAT.presente().catch(() => false)) comediens(true).catch(() => 0); }, 3500); }
/** les premières phrases de la page ouverte, prêtes avant qu'on les demande */
let prepT; function preparerPage(ms = 500) { clearTimeout(prepT); if (!NAT.ok || P.demo || R.edition || R.ecoute === 'reel' || Plumes.f) return; prepT = setTimeout(() => { if (lect.on || vueActuelle !== 'livre') return; NAT.vider(); const vues = new Set([...livre.querySelectorAll('.page>.corps>.phr')].map(x => x.dataset.i)); const L = parlees(); preparerVoix((vues.size ? L.filter(l => vues.has(l.i)) : L /* la couverture : la pièce partira du début */).slice(0, 8)); }, ms); }
function preparerVoix(L, vite) { if (!NAT.ok || R.ecoute === 'reel') return; for (const l of L) { const t = tx(l), vf = veutVF(t), q = P.qui[l.p]; if (!q.m && !clip(l, t, vf)) NAT.son(aLire(vf ? t.f : t.o), vf ? 'fr' : t.l, q, l, vf, vite); } }
/** la voix se prépare : le haut-parleur touché bat aussitôt */
function attend(i) { livre.querySelectorAll('.attend').forEach(x => x.classList.remove('attend')); if (i) livre.querySelector(`.page>.corps>.phr[data-i="${i}"]`)?.classList.add('attend'); }
/* le temps qu'il faut pour passer à la réplique suivante : la page tourne et la voix se place pendant que l'autre finit */
const TOURNE = .35;
/** Le silence après une réplique : celui de l'enregistrement. Un long blanc est raccourci ; si l'autre coupait la parole, il la coupe encore, un peu. */
function apresElle(l, n) {
  if (!n) return .3; const V = visibles(), a = V.findIndex(x => x.i === l.i), entre = V[a + 1] && V[a + 1].k !== 'r', autre = n.p !== l.p; if (ALLURE.s === 0) return .04; let d = autre ? .22 : .12;
  if (l.b != null && n.a != null && !l.sec && !n.sec && n.a >= l.a && n.a - l.b < 600) { d = n.a - l.b; d = d < 0 ? autre && R.ecoute !== 'reel' ? Math.max(d, -.35, -.3 * (l.b - l.a)) : .04 : ALLURE.s === 3 ? Math.max(.6, Math.min(4, d * 1.4)) : Math.min(d, 1.2 + .15 * Math.min(8, Math.max(0, d - 1.2))); } else if (ALLURE.s === 3) d = .8;
  return (entre ? Math.max(.5, d) : d) / ALLURE.v;
}
async function lire(depuis) {
  arreter(); Attente.debut(NAT.la && !NAT.ok ? 'Les voix se réveillent' : 'Les voix se préparent'); const mien = lect.jeton; if (depuis) { marquer(depuis); attend(depuis); await image(); if (mien !== lect.jeton) return; } ctx(); const jeton = lect.jeton, eveil = garderEveille(); lect.eveil = eveil; let L = parlees(); if (!L.length) { Attente.cacher(); return mot('Il n’y a encore rien à lire.'); }
  let k = Math.max(0, L.findIndex(x => x.i === depuis)), page = null, quand = 0; lect.on = true; lect.fin = 0; etatLecture(); R.lu = L[k].i;
  if (R.ecoute !== 'reel' && !P.qui[L[k].p].m && !clip(L[k], tx(L[k]), veutVF(tx(L[k])))) { if (await comediens()) await NAT.reserve(L.slice(k), () => jeton === lect.jeton); if (jeton !== lect.jeton) return; } enDouceur();
  while (k < L.length) {
    const l = L[k]; R.lu = l.i; await page; page = montrer(l.i).then(() => { if (jeton === lect.jeton) marquer(l.i); }); await Promise.race([page, dodo(140)]); if (jeton !== lect.jeton) return; // la voix n'attend pas que la page ait fini de tourner
    marquer(l.i); const s = apresElle(l, L[k + 1]); lect.fin = null; const dit = dire(l, jeton, { quand, avant: Math.max(0, TOURNE - s) }); preparerVoix(L.slice(k + 1, k + 16)); await dit; if (jeton !== lect.jeton) return;
    lect.fin ??= ctx().currentTime; quand = lect.fin + s; if (s > TOURNE) await jusqua(quand - TOURNE, () => jeton === lect.jeton); if (jeton !== lect.jeton) return;
    L = parlees(); k = L.findIndex(x => x.i === l.i) + 1; if (!k) break;
  }
  R.lu = null; arreter();
}
function arreter() { lect.jeton++; lect.on = false; Attente.cacher(); lect.eveil?.(); lect.eveil = null; taire(); taire = () => {}; NAT.vider(); marquer(); attend(); etatLecture(); sauver(); }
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
