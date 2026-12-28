/* ── le son d'une pièce ─────────────────────────────────────
   Rangé par morceaux de 10 secondes, chacun chiffré. On n'ouvre que le morceau qu'on écoute. */
const SR = 16000, MORCEAU = 10 * SR;
let Signal; const signalPret = import('../ateliers/signal.js').then(m => Signal = m);
class Bobine {
  constructor(id, n, entier, doux) { this.id = id; this.doux = doux; /* doux : si les voix sont fermées, ne rien demander */ this.n = n; this.entier = entier; this.garde = new Map(); this.dessus = {}; /* les voix qu'une personne vient de rouvrir, posées par-dessus le silence */ }
  async morceau(k) {
    if (this.entier) return this.entier.subarray(k * MORCEAU, (k + 1) * MORCEAU); let m = this.garde.get(k); if (m) return m;
    m = Voute.sortir(`s/${this.id}/${k}`, this.id, this.doux).catch(() => null).then(x => { if (!x) this.garde.delete(k); return x; }); this.garde.set(k, m); if (this.garde.size > 8) this.garde.delete(this.garde.keys().next().value); return m;
  }
  /** échantillons de a à b ; du silence là où il n'y a rien */
  async lire(a, b) { const r = new Float32Array(Math.max(0, b - a)); for (let k = Math.max(0, Math.floor(a / MORCEAU)); k * MORCEAU < Math.min(b, this.n); k++) { const m = await this.morceau(k); if (!m) continue; const d = k * MORCEAU, i0 = Math.max(a, d), i1 = Math.min(b, d + m.length); for (let i = i0; i < i1; i++) r[i - a] = m[i - d] / 32768; } for (const L of Object.values(this.dessus)) for (const { de, x } of L) for (let i = Math.max(a, de); i < Math.min(b, de + x.length); i++) r[i - a] = clamp(r[i - a] + x[i - de] / 32768, -1, 1); return r; }
}
/** reçoit le son au fil de l'eau, le chiffre et mesure ses niveaux */
class Rangeur {
  constructor(id, repris) { this.id = id; this.k = 0; this.t = new Int16Array(MORCEAU); this.p = 0; this.n = 0; this.niv = []; this.e = {}; this.file = Promise.resolve(); this.cle = coffre.cle; if (repris) { const { k, p, n, niv, e, t } = repris; Object.assign(this, { k, p, n, e, niv: [niv] }); this.t.set(t); } }
  /** de quoi reprendre exactement ici plus tard */
  etat() { return { k: this.k, p: this.p, n: this.n, e: this.e, t: this.t.slice(0, this.p), niv: this.niveaux() }; }
  niveaux() { const r = new Float32Array(this.niv.reduce((s, m) => s + m.length, 0)); let o = 0; for (const m of this.niv) { r.set(m, o); o += m.length; } this.niv = [r]; return r; }
  ajouter(x) { for (let i = 0; i < x.length;) { const j = Math.min(x.length - i, MORCEAU - this.p); for (let q = 0; q < j; q++) { const v = x[i + q]; this.t[this.p + q] = (v > 1 ? 1 : v < -1 ? -1 : v) * 32767; } this.p += j; i += j; this.n += j; if (this.p === MORCEAU) this.poser(); } }
  poser() { if (!this.p) return; const m = this.t.slice(0, this.p), k = this.k++; this.p = 0; const y = Signal.enReels(m); Signal.passeHaut(y, this.e); this.niv.push(Signal.niveaux(y)); this.file = this.file.then(() => coffre.garder(`s/${this.id}/${k}`, m, this.cle)); }
  async finir() { this.poser(); await this.file; const niv = this.niveaux(); await coffre.garder('n/' + this.id, { n: this.n, niv }, this.cle); return { n: this.n, duree: this.n / SR }; }
}
/** le bruit de fond change au cours d'une soirée : on le mesure autour de chaque moment, toutes les 10 s */
function bruitsDe(niv) { const R2 = []; for (let i = 0; i * 500 < niv.length || !i; i++) R2.push(Signal.fond(niv.subarray(Math.max(0, i * 500 - 3000), i * 500 + 3500))); return R2; }

const REC = { bobine: null, niv: null, bruits: [], fond: -80, duree: 0, pas: .02, get la() { return !!this.bobine; }, bruit(t) { return this.bruits[clamp(Math.floor(t / 10), 0, this.bruits.length - 1)] ?? -60; } };
function oublierSon() { Object.assign(REC, { bobine: null, niv: null, bruits: [], duree: 0 }); }
async function chargerSon(p) {
  oublierSon(); await signalPret; let d; if (p.demo) { DEMO.son ||= await decoder(await (await fetch('demo/enregistrement.mp3')).arrayBuffer()); const e = Signal.enEntiers(DEMO.son); d = { n: e.length, niv: Signal.niveaux(Signal.passeHaut(Float32Array.from(DEMO.son))), e }; } else if (p.muet) return; else d = await coffre.sortir('n/' + p.id).catch(() => null);
  if (!d || P !== p) return; if (d.n && !p.demo && !(await coffre.cles(`s/${p.id}/`)).length) return; Object.assign(REC, { bobine: new Bobine(p.id, d.n, d.e), niv: d.niv, bruits: bruitsDe(d.niv), fond: Signal.fond(d.niv), duree: d.n / SR });
}
/* Beaucoup de téléphones enregistrent avec deux micros, un en haut, un en bas. Ils entendent la même voix avec un léger décalage :
   les additionner creuse le son. On garde celui où les voix ressortent le mieux, sans changer d'avis pour un rien. */
class Voie {
  constructor(e) { this.h = (e?.h || [0, 0]).map(h => Float64Array.from(h || { length: 130 }, v => v || 0)); this.k = e?.k || 0; }
  etat() { return { h: this.h.map(h => [...h]), k: this.k }; }
  ecart(h) { let t = 0; for (const v of h) t += v; const q = p => { let s = 0; for (let i = 0; i < 130; i++) if ((s += h[i]) >= p * t) return i; return 0; }; return q(.95) - q(.15); }
  choisir(a, b) {
    let ab = 0, aa = 0, bb = 0; for (let i = 0; i < a.length; i += 5) { ab += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; } if (aa < 1e-9 || bb < 1e-9) return aa >= bb ? a : b;
    if (ab / Math.sqrt(aa * bb) > .97) { const r = new Float32Array(a.length); for (let i = 0; i < r.length; i++) r[i] = (a[i] + b[i]) / 2; return r; }   // le même son deux fois
    for (const [c, x] of [a, b].entries()) for (let i = 0; i + 320 <= x.length; i += 320) { let s = 0; for (let j = i; j < i + 320; j += 2) s += x[j] * x[j]; const d = 10 * Math.log10(s / 160 + 1e-12); if (d > -115) this.h[c][Math.max(0, Math.min(129, Math.round(d + 125)))]++; }
    if (this.ecart(this.h[1 - this.k]) > this.ecart(this.h[this.k]) + 2) this.k = 1 - this.k; return [a, b][this.k];
  }
}
async function decoder(octets, voie = new Voie()) {
  const b = await new OfflineAudioContext(1, 1, SR).decodeAudioData(octets), n = b.numberOfChannels, x = b.getChannelData(0); if (n === 2) return voie.choisir(x, b.getChannelData(1));
  for (let c = 1; c < n; c++) { const y = b.getChannelData(c); for (let i = 0; i < x.length; i++) x[i] += y[i]; } if (n > 1) for (let i = 0; i < x.length; i++) x[i] /= n; return x;
}
/** un extrait, tel quel ou éclairci (voix lointaines remontées, voix trop fortes calmées). doux : rien si les vraies voix sont fermées, au lieu de demander à les ouvrir */
async function extrait(a, b, clair, doux) { if (doux && !await Voute.libre(P.id)) return null; const i = Math.round(a * SR), j = Math.round(b * SR); if (!clair) return REC.bobine.lire(i, j); const m = 9600, x = await REC.bobine.lire(i - m, j + m); return Signal.eclaircir(x, REC.bruit((a + b) / 2)).subarray(m, m + j - i); }

let taire = () => {};
const lecteur = new Audio(); lecteur.preload = 'auto'; let urlLue = null;
function ecouterReel(a, b, { vit = 1, ecl = false, boucle = false, sur, bob } = {}) {
  taire(); a = Math.max(0, a); if (!REC.la && !bob) return Promise.resolve();
  return new Promise(async r => {
    let mort = false, h = 0, p; taire = () => { if (mort) return; mort = true; lecteur.pause(); cancelAnimationFrame(h); clearTimeout(p); sur?.(null); r(); }; if (!bob && !await Voute.pret()) return taire(); if (mort) return;
    const w = Signal.wav([Signal.enEntiers(bob ? await bob.lire(Math.round(a * SR), Math.round(b * SR)) : await extrait(a, b, ecl))]); if (mort) return; if (urlLue) URL.revokeObjectURL(urlLue); lecteur.src = urlLue = URL.createObjectURL(w); lecteur.playbackRate = vit; lecteur.preservesPitch = true;
    try { await lecteur.play(); } catch { return taire(); } if (mort) return lecteur.pause(); Ecoute.part(); lecteur.playbackRate = vit;
    const voir = () => { if (mort) return; sur?.(a + lecteur.currentTime); if (lecteur.ended) { if (!boucle) return taire(); p = setTimeout(() => { if (mort) return; lecteur.currentTime = 0; lecteur.play().catch(() => {}); h = requestAnimationFrame(voir); }, 420); return; } h = requestAnimationFrame(voir); }; h = requestAnimationFrame(voir);
  });
}
/** tout l'enregistrement éclairci, en fichier WAV */
async function toutEclaircir(sur) { const M = [], n = REC.bobine.n / SR; for (let t = 0; t < n; t += 30) { M.push(Signal.enEntiers(await extrait(t, Math.min(n, t + 30), true))); sur?.(t / n); } return Signal.wav(M); }
/* les sons ouverts en clair ne survivent pas à la fermeture du coffre */
