// De la soirée au texte. Chaque prise de parole est écoutée seule, et aussi dans une longue fenêtre qui donne le contexte.
// Si les deux lectures ne s'accordent pas, une troisième écoute se fait sur le son éclairci. Si le doute reste, la phrase est signalée.
import { Oreille, PAS_BLOC, empreinte, tours } from './ecoute.js';
import { NB, couvert, didascalies, sonder } from './bruits.js';
import { SR, eclaircir } from './signal.js';
const { net, langue, ressemble, INVENTEES } = globalThis.Mots;
const V = 8, etranger = x => /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(x);
const boucle = x => { const y = x.replace(/(\S+(?:\s+\S+){0,5}?)(?:[\s,.!?…]+\1){3,}/giu, '$1'); return { x: y, b: y !== x }; };

export class Ecriture {
  /** o : { ort, voix, marque, plume, sons, son(a,b), duree, bruit(t), langues } — duree en échantillons */
  constructor(o, reprise) {
    Object.assign(this, o); this.T = Math.floor(o.duree / 160); const p = reprise || {};
    this.a = p.a || 0; this.R = new Uint8Array(this.T * V); if (p.R) this.R.set(p.R); this.w = p.w || 0; this.fini = p.fini || Array(V).fill(0); this.prises = p.prises || []; this.mots = p.mots || []; this.penche = p.penche || {}; this.recent = p.recent || []; this.phase = p.phase || 1; this.B = new Uint8Array(Math.ceil(this.T * .01) * NB); if (p.B) this.B.set(p.B); this.nb = p.nb || 0; this.oreille = new Oreille(o.ort, o.voix, p.mem);
  }
  etat() { return { phase: this.phase, a: this.a, R: this.R.slice(0, this.a * V), w: this.w, fini: this.fini, mots: this.mots, prises: this.prises, penche: this.penche, B: this.B.slice(0, this.nb * NB), nb: this.nb, recent: this.recent.map(({ L, ...r }) => r), mem: this.oreille.etat() }; }
  get part() { return this.phase === 1 ? .1 * this.a / this.T : .1 + .9 * this.w / (this.T * .01); }
  /** Fait avancer d'un morceau de 27 s ; rend les phrases trouvées, ou null quand tout est écouté.
      Première phase : faire connaissance avec toutes les voix. Seconde phase : tout réécouter en les connaissant, et écrire. */
  async avancer(sur = () => {}) {
    if (this.phase === 1) {
      const B = await this.oreille.bloc((a, b) => this.son(a, b), this.a, this.T); this.R.set(B, this.a * V); this.a = Math.min(this.T, this.a + PAS_BLOC); if (this.a < this.T) return [];
      this.oreille.retenir(); this.phase = 2; this.a = 0; return [];
    }
    if (this.a >= this.T) return null; const B = await this.oreille.bloc((a, b) => this.morceau(a, b, true), this.a, this.T); this.R.set(B, this.a * V); this.a = Math.min(this.T, this.a + PAS_BLOC); await this.sonder(Math.min(this.B.length / NB, Math.ceil(this.a * .01) + 1));
    const fin = this.a === this.T; let w; while ((w = this.coupe(fin)) != null) { await this.fenetre(this.w, w); this.w = w; }
    const de = Math.max(0, Math.floor((this.w - 150) * 100)), L = tours(this.R.subarray(de * V, this.a * V)).map(t => ({ ...t, a: t.a + de * .01, b: t.b + de * .01 })).filter(t => t.b > this.fini[t.v] + .05 && t.b <= this.w + .01 && (!t.ouverte || fin)).flatMap(t => this.partager(t)), S = [];
    for (const [k, t] of L.entries()) { if (t.b - t.a < .16) continue; const r = await this.tour(t); this.fini[t.v] = t.b; S.push(...r); sur(r, k / L.length); }
    const seuls = await this.orphelins(fin); S.push(...seuls); if (seuls.length) sur(seuls, 1); return S.sort((x, y) => x.a - y.a);
  }
  /** parole, chanson, rires : une note par seconde */
  async sonder(j) { if (!this.sons || j <= this.nb) return; this.B.set(await sonder(this.ort, this.sons, (a, b) => this.son(a, b), this.nb, j), this.nb * NB); this.nb = j; }
  didascalies() { return this.sons ? didascalies(this.B) : []; }
  /** des voix devinées, trop faibles pour être sûres et que personne n'a écrites : à vérifier à l'oreille */
  murmures(S) {
    const n = this.a, pris = new Uint8Array(n); for (const s of S) for (let t = Math.max(0, Math.floor(s.a * 100) - 25); t < Math.min(n, s.b * 100 + 25); t++) pris[t] = 1; const R = []; let d = -1, der = -1, voix = {};
    for (let t = 0; t <= n; t++) { let m = 0, v = 0; if (t < n && !pris[t]) for (let k = 0; k < V; k++) if (this.R[t * V + k] > m) { m = this.R[t * V + k]; v = k; } if (m >= 50) { if (d < 0) { d = t; voix = {}; } der = t; voix[v] = (voix[v] || 0) + m; } else if (d >= 0 && (t - der > 30 || t === n)) { if (der - d >= 45 && !couvert(this.B, d * .01, der * .01)) R.push({ a: d * .01, b: der * .01, v: +Object.entries(voix).sort((a, b) => b[1] - a[1])[0][0], k: -1, x: '', l: this.langues[0], q: ['trou'], alt: [] }); d = -1; } } return R;
  }
  proba(v, a, b) { let s = 0, n = 0; for (let t = Math.max(0, Math.floor(a * 100)); t < Math.min(this.a, Math.ceil(b * 100)); t++) { s += this.R[t * V + v]; n++; } return n ? s / n : 0; }
  bruitVoix(t) { let m = 0; for (let v = 0; v < V; v++) m += this.R[t * V + v]; return m; }
  /** où couper la longue écoute : dans un silence si possible */
  coupe(fin) {
    const lim = this.a * .01, reste = lim - this.w; if (reste < .3) return null; if (fin && reste <= 30) return lim; if (reste < 14) return null;
    const a = Math.floor((this.w + 8) * 100), b = Math.min(this.a, Math.floor((this.w + 30) * 100)); let n = 0; for (let t = b - 1; t > a; t--) { if (this.bruitVoix(t) < 70) { if (++n >= 28) return (t + 14) * .01; } else n = 0; }
    if (reste < 30) return null; let m = 1e9, k = b - 1; for (let t = b - 1; t > b - 1000; t--) { let s = 0; for (let j = -10; j < 10; j++) s += this.bruitVoix(Math.min(b - 1, t + j)); if (s < m) { m = s; k = t; } } return k * .01;
  }
  partager(t) { if (t.b - t.a <= 28) return [t]; let m = 1e9, k = 0; for (let i = Math.floor((t.a + 10) * 100); i < Math.floor(Math.min(t.a + 27, t.b - 1) * 100); i++) { let s = 0; for (let j = -8; j < 8; j++) s += this.R[(i + j) * V + t.v]; if (s <= m) { m = s; k = i * .01; } } return [{ ...t, b: k }, ...this.partager({ ...t, a: k })]; }
  async morceau(i, j, clair) { if (!clair) return this.son(i, j); const m = 9600, x = await this.son(i - m, j + m); return eclaircir(x, this.bruit((i + j) / 2 / SR)).subarray(m, m + j - i); }
  extrait(a, b, clair) { return this.morceau(Math.max(0, Math.round(a * SR)), Math.min(this.T * 160, Math.round(b * SR)), clair); }
  /** part de cette langue dans ce que la personne a déjà dit de sûr (1 tant qu'on ne la connaît pas) */
  habitude(v, l) { const p = this.penche[v] || {}, t = Object.values(p).reduce((s, n) => s + n, 0); return t < 15 ? 1 : (p[l] || 0) / t; }
  async lireUne(E, v) { // une écoute : la langue est choisie par le modèle, ou départagée quand elle hésite
    const P = this.plume, L = this.langues; if (L.length === 1) return P.ecrire(E, L[0]); const r = await P.ecrire(E, null), g = langue(r.x, L); if (r.x && !etranger(r.x) && g.sur && r.p > -.12 && (this.habitude(v, g.l) > .15 || net(r.x).length > 3)) return r;
    const C = r.x && !etranger(r.x) ? [{ r, s: r.p }] : [], pr = this.penche[v] || {}, tot = L.reduce((s, l) => s + (pr[l] || 0), 0); for (const l of L) { const q = await P.ecrire(E, l), z = langue(q.x, L); C.push({ r: q, s: q.p - (z.sur && z.l !== l ? .06 : 0) + (tot > 8 ? .08 * (pr[l] || 0) / tot : 0) }); } return C.sort((a, b) => b.s - a.s)[0].r;
  }
  async fenetre(a, b) {
    let nv = 0, nc = 0; for (let s = Math.floor(a); s < b; s++) { let on = 0; for (let t = s * 100; t < Math.min(this.a, s * 100 + 100) && !on; t += 4) for (let v = 0; v < V; v++) if (this.R[t * V + v] >= 128) on = 1; if (on) { nv++; if (couvert(this.B, s, s + 1) === 2) nc++; } } if (nv && nc > .85 * nv) return; // rien que des chansons : inutile de s'y attarder
    let m = 0; for (let t = Math.floor(a * 100); t < Math.min(this.a, b * 100); t++) for (let v = 0; v < V; v++) m = Math.max(m, this.R[t * V + v]); if (m < 40) return;
    const E = await this.plume.entendre(await this.extrait(a, b)); if (!E) return; const r = await this.plume.ecrire(E, this.langues.length === 1 ? this.langues[0] : null, 400), W = etranger(r.x) ? null : this.plume.reperes(E, boucle(r.x).x); E.fin(); if (!W) return;
    for (const w of W) { const x = a + w.a, y = a + w.b; let v = -1, p = 90; for (let k = 0; k < V; k++) { const q = this.proba(k, x - .04, y + .04); if (q > p) { p = q; v = k; } } if (/[\p{L}\p{N}]/u.test(w.x)) this.mots.push({ x: w.x, a: x, b: y, v, pris: 0 }); else if (this.mots.length) this.mots[this.mots.length - 1].x += (/[?!]/.test(w.x) ? ' ' : '') + w.x; }
  }
  /** l'empreinte de la voix, prise là où la personne parle seule */
  async marquer(t, z) {
    let a = t.a, d = 0, i0 = -1; const i1 = Math.floor(t.b * 100); for (let i = Math.floor(t.a * 100); i <= i1; i++) { let m = 0; if (i < i1) for (let v = 0; v < V; v++) if (v !== t.v) m = Math.max(m, this.R[i * V + v]); if (i < i1 && m < 90) { if (i0 < 0) i0 = i; } else if (i0 >= 0) { if ((i - i0) * .01 > d) { d = (i - i0) * .01; a = i0 * .01; } i0 = -1; } }
    const seul = d >= .5, e = await empreinte(this.ort, this.marque, await this.extrait(seul ? a : t.a, seul ? Math.min(a + 8, a + d) : t.b)); this.prises.push({ v: t.v, a: t.a, b: t.b, e, d: seul ? d : 0, ...(z ? { m: z } : {}) }); return this.prises.length - 1;
  }
  async tour(t) {
    const z = couvert(this.B, t.a, t.b), k = await this.marquer(t, z), L = await this.ecouter(t, z); for (const l of L) { l.k = k; this.dessous(l, z); } return L.filter(l => !z || l.x);
  }
  /** la musique couvre la voix : une chanson se range à part ; quelqu'un qui parle dessous reste, avec un doute */
  dessous(l, z) { if (!z || !l.x) return; if (z === 2 || !this.langues.includes(langue(l.x, this.langues).l)) { l.m = 1; l.q = []; } else l.q = ['mus', ...l.q.filter(q => q !== 'diff' && q !== 'seul' && q !== 'doute')]; }
  async ecouter(t, z) {
    const a = Math.max(0, t.a - .12), b = Math.min(this.T * .01, t.b + .2), dans = m => (m.a + m.b) / 2 > t.a - .15 && (m.a + m.b) / 2 < t.b + .15, M = this.mots.filter(m => m.v === t.v && dans(m)), C = []; for (const m of this.mots) if (dans(m)) m.pris = 1;
    const X = M.map(m => m.x).join(' '); if (M.length) C.push({ x: X, p: -.1, M });
    for (const clair of [false, true]) { if (clair && z === 2 && C.length) break; if (clair && C.some(c => c.E && c.p > -.15 && M.length && ressemble(c.x, X) > .9)) break; const E = await this.plume.entendre(await this.extrait(a, b, clair)); if (!E) continue; const r = await this.lireUne(E, t.v), y = boucle(r.x); if (net(y.x).length) C.push({ x: y.x, p: r.p - (y.b ? .5 : 0), E }); else E.fin(); }
    const lib = () => C.forEach(c => c.E?.fin()); const trou = { a: t.a, b: t.b, v: t.v, x: '', l: 'fr', q: ['trou'], alt: [] }; if (!C.length) return t.b - t.a > .35 ? [trou] : [];
    const meme = this.recent.filter(r => r.v !== t.v && r.x && Math.min(r.b, t.b) - Math.max(r.a, t.a) > .3 * Math.min(r.b - r.a, t.b - t.a)), copie = (x, r) => { const n = net(x), m = net(r.x); return ressemble(x, r.x) > .72 ? 2 : n.every(w => m.includes(w)) ? 1 : 0; };
    const gout = x => { const g = langue(x, this.langues); return g.sur ? .5 * this.habitude(t.v, g.l) : .3; };
    for (const c of C) c.s = (meme.some(r => copie(c.x, r)) ? -1.5 : 0) + C.reduce((s, d) => s + (d === c ? 0 : ressemble(c.x, d.x)), 0) + .5 * Math.exp(3 * c.p) + (c.M ? 0 : .12) - (INVENTEES.test(c.x) ? 2 : 0) + gout(c.x); C.sort((x, y) => y.s - x.s);
    const m = C[0], autres = C.slice(1), acc = autres.length ? Math.max(...autres.map(c => ressemble(m.x, c.x))) : 0, W = m.M ? m.M.map(w => ({ ...w })) : (this.plume.reperes(m.E, m.x) || []).map(w => ({ x: w.x, a: a + w.a, b: a + w.b })); lib();
    const q = []; if (INVENTEES.test(m.x) || net(m.x).length / (t.b - t.a) > 11) q.push('inv'); else if (acc < .8 && autres.length) q.push('diff'); else if (!autres.length) q.push('seul'); if (m.p < -.45 && !q.length) q.push('doute');
    // deux personnes en même temps : le même texte ne peut pas être dit par les deux
    const wa = W.length ? W[0].a : t.a, wb = W.length ? W[W.length - 1].b : t.b, iou = (p, r) => Math.max(0, Math.min(p[1], r[1]) - Math.max(p[0], r[0])) / (Math.max(p[1], r[1]) - Math.min(p[0], r[0]));
    for (const r of meme) {
      const c = copie(m.x, r); if (!c) continue;
      if (c === 2 && r.L && iou([wa, wb], [t.a, t.b]) > iou([wa, wb], [r.a, r.b]) + .12) { r.L.splice(1); Object.assign(r.L[0], trou, { a: r.a, b: r.b, v: r.v, l: r.l }); r.x = ''; break; } // c'était l'autre personne
      return t.b - t.a > .35 ? [{ ...trou, l: r.l }] : [];
    }
    const moi = { v: t.v, a: t.a, b: t.b, x: m.x, l: langue(m.x, this.langues).l }; this.recent = [...this.recent.filter(r => r.b > t.b - 40), moi].slice(-24);
    const pr = this.penche[t.v] ||= {}, ph = decouper(m.x, W, t); const alt = [...new Set(autres.map(c => c.x))].filter(x => !(' ' + net(m.x).join(' ') + ' ').includes(' ' + net(x).join(' ') + ' '));
    const S = ph.map((p, k) => { const g = langue(p.x, this.langues), tot = this.langues.reduce((s, l) => s + (pr[l] || 0), 0), l = g.sur || !tot ? g.l : this.langues.slice().sort((x, y) => (pr[y] || 0) - (pr[x] || 0))[0]; if (g.sur && !q.length) pr[g.l] = (pr[g.l] || 0) + net(p.x).length; return { a: p.a, b: p.b, v: t.v, x: p.x, l, q: [...q], alt: ph.length === 1 ? alt : alt.length ? recouper(alt, ph, k) : [] }; }); moi.L = S; return S;
  }
  /** les mots entendus dans la longue écoute que personne ne semble avoir dits : une petite phrase est réécoutée seule, une miette collée à une réplique est oubliée */
  async orphelins(fin) {
    const lim = fin ? 1e9 : this.w - 6, G = [], S = [], reste = []; let g = null; const pose = () => { if (g) G.push(g); g = null; };
    for (const m of this.mots) { if (m.b > lim) { reste.push(m); continue; } if (m.pris) { pose(); continue; } if (g && m.a - g.b > .8) pose(); g ||= { a: m.a, b: m.b, m: [] }; g.m.push(m); g.b = m.b; } pose();
    for (const { a, b, m } of G) {
      const x = m.map(w => w.x).join(' '), dit = net(x), n = dit.length; if (n < 2 && dit.join('').length < 5 || INVENTEES.test(x) || b - a > 2.5 * n + .5) continue;
      if (this.recent.some(r => r.b > a - 1.2 && r.a < b + 1.2 && (R => dit.every(w => R.includes(w)))(net(r.x))) || n < 3 && this.recent.some(r => r.x && r.b > a - .6 && r.a < b + .6)) continue;
      let v = 0, d = 1e9; for (const r of this.recent) { const e = Math.max(0, r.a - b, a - r.b); if (e < d) { d = e; v = r.v; } }
      if (n > 2 && b - a > .7) { for (const w of m) { w.v = v; w.pris = 0; } const L = await this.tour({ v, a: Math.max(0, a - .1), b: Math.min(this.T * .01, b + .15) }); if (L.some(l => l.x)) { S.push(...L); continue; } }
      const l = { a, b, v, k: -1, x, l: langue(x, this.langues).l, q: ['seul'], alt: [] }; this.dessous(l, couvert(this.B, a, b)); S.push(l);
    } this.mots = reste; return S;
  }
}
/** une prise de parole devient des phrases, chacune avec son début et sa fin */
export function decouper(x, W, t) {
  const F = (x.match(/[^.!?…]+[.!?…]+["»”’]?\s*|[^.!?…]+$/g) || [x]).map(s => s.trim()).filter(s => net(s).length), P = []; for (const f of F) { const d = P[P.length - 1]; if (d && (net(d).length < 3 && (d + f).length < 70 || (d + f).length < 34)) P[P.length - 1] = d + ' ' + f; else P.push(f); }
  if (!P.length) return []; let k = 0; const R = P.flatMap(f => f.length > 230 ? couperLong(f) : [f]).map(f => { const n = f.split(/\s+/).filter(m => /[\p{L}\p{N}]/u.test(m)).length, w = W.slice(k, k + n); k += n; return { x: f, a: w[0]?.a, b: w[w.length - 1]?.b }; });
  R[0].a = t.a; R[R.length - 1].b = t.b; for (let i = 0; i < R.length; i++) { R[i].a ??= R[i - 1].b ?? t.a; R[i].b ??= t.b; if (i) R[i].a = Math.max(R[i].a, R[i - 1].a + .1); R[i].b = Math.max(R[i].b, R[i].a + .15); } return R;
}
function couperLong(f) { const m = f.split(/(?<=,)\s+/), R = []; let t = ''; for (const p of m) { if (t && (t + p).length > 170) { R.push(t); t = ''; } t += (t ? ' ' : '') + p; } R.push(t); return R; }
/** pour chaque phrase, le morceau correspondant des autres écoutes, s'il est différent */
function recouper(alt, ph, k) {
  const O = []; for (const x of alt) { const F = decouper(x, [], { a: 0, b: 1 }).map(f => f.x); let best = null, s = 0; for (let i = 0; i < F.length; i++) for (let j = i; j < Math.min(F.length, i + 3); j++) { const c = F.slice(i, j + 1).join(' '), r = ressemble(c, ph[k].x); if (r > s) { s = r; best = c; } } if (best && s > .3 && !(' ' + net(ph[k].x).join(' ') + ' ').includes(' ' + net(best).join(' ') + ' ')) O.push(best); } return [...new Set(O)];
}
