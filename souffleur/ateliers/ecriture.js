// De la soirée au texte. Chaque prise de parole est écoutée seule, et aussi dans une longue fenêtre qui donne le contexte.
// L'ouïe (qui parle, quels bruits) travaille en avance dans un autre atelier ; ici, on lit ce qui est dit.
// Si les deux lectures ne s'accordent pas, une troisième écoute se fait sur le son éclairci. Si le doute reste, la phrase est signalée.
import { PAS_BLOC, moyenne, pareil, tours } from './ecoute.js';
import { NB, couvert, didascalies } from './bruits.js';
import { communs, propre } from './relecture.js';
import { suivre, verifier } from './attribution.js';
import { SIX } from './versions.js';
import { conversations } from './conversations.js';
const { net, langue, parmi, euh, ressemble, ecartSon, son, INVENTEES } = globalThis.Mots;
const V = 8, AVANCE = 4, PREMIER = .38;
/** réglages mesurés sur des dialogues publics transcrits à la main (voir docs/SOUFFLEUR.md) */
export const REG = { langue: 2, sur: 2, connu: 9, grande: 1.2, lieu: .3, lieuG: 12, appel: .97, sure: -.12, melange: .15, seule: 1, bord: .3 };
const boucle = x => { const y = x.replace(/(\S+(?:\s+\S+){0,5}?)(?:[\s,.!?…]+\1){3,}/giu, '$1'); return { x: y, b: y !== x }; };

export class Ecriture {
  /** o : { ouie, plume, source, duree, langues } — duree en échantillons */
  constructor(o, reprise) {
    Object.assign(this, o); this.T = Math.floor(o.duree / 160); this.S = this.T * .01; const p = reprise || {}; this.phase = p.phase || 1; this.a = this.d = p.a || 0; this.file = []; this.attente = []; this.mem = p.mem;
    this.R = new Uint8Array(this.T * V); if (p.R) this.R.set(p.R); this.B = new Uint8Array(Math.ceil(this.S) * NB); if (p.B) this.B.set(p.B.subarray(0, this.B.length)); this.lu = p.lu || 0; this.w = p.w || 0; this.fini = p.fini || Array(V).fill(0); this.prises = p.prises || []; this.mots = p.mots || []; this.penche = p.penche || {}; this.recent = p.recent || []; for (const x of this.prises) if (x.s) this.reconnaitre(x);
  }
  /** l'enregistrement continue : il y a plus à écouter. duree : en échantillons ; on s'arrête sur un morceau entier, avec de quoi entendre la suite */
  allonger(duree) { this.ouvert = true; const T = Math.max(this.T0 || 0, Math.floor((Math.floor(duree / 160) - 500) / PAS_BLOC) * PAS_BLOC); this.T0 = this.T = T; this.S = T * .01; this.source.n = duree; const g = (x, n) => { if (x.length === n) return x; const y = new Uint8Array(n); y.set(x.subarray(0, Math.min(n, x.length))); return y; }; this.R = g(this.R, T * V); this.B = g(this.B, (Math.ceil(this.S) + 2) * NB); }
  etat() { return { phase: this.phase, a: this.a, R: this.R.slice(0, this.a * V), lu: this.lu, w: this.w, fini: this.fini, mots: this.mots, prises: this.prises, penche: this.penche, B: this.B, recent: this.recent.map(({ L, ...r }) => r), mem: this.mem }; }
  /** où l'on en est, de 0 à 1 : le premier passage prend entre un tiers et la moitié du temps */
  get part() { return this.phase === 1 ? PREMIER * this.lu / this.S : PREMIER + (1 - PREMIER) * Math.min(1, this.w / this.S); }
  /** demande les prochains morceaux d'avance : l'ouïe n'attend jamais l'écriture, ni l'inverse */
  prevoir() { while (this.file.length < AVANCE && this.d < this.T) { const p = this.ouie.bloc(this.d, this.phase === 2); p.catch(() => 0); this.file.push(p); this.d += PAS_BLOC; } }
  /** Fait avancer d'un morceau de 27 s ; rend les phrases trouvées, ou null quand tout est écouté.
      Premier passage : l'ouïe fait connaissance avec toutes les voix, et on lit de longues fenêtres pour le contexte. Second passage : chaque prise de parole est relue seule.
      sur({ part, l, echo }) : ce qui vient d'être fait, au fil de l'eau */
  async avancer(sur = () => {}) {
    if (this.a >= this.T) { if (this.phase === 2 || this.ouvert) return null; this.phase = 2; this.a = this.d = 0; }
    this.prevoir(); const { R, B, mem } = await this.file.shift(); this.prevoir(); this.R.set(R, this.a * V); if (B) this.B.set(B.x, B.i * NB); this.a = Math.min(this.T, this.a + PAS_BLOC); this.mem = mem; const fin = this.a === this.T && !this.ouvert, lim = this.a * .01;
    if (this.phase === 1) { let w; while ((w = this.coupe(fin)) != null) { const echo = await this.fenetre(this.lu, w); this.lu = w; sur({ part: this.part, echo, t: w }); } return []; }
    for (const m of this.mots) if (m.v == null && (fin || m.b + .04 <= lim)) { let v = -1, p = 90; for (let k = 0; k < V; k++) { const q = this.proba(k, m.a - .04, m.b + .04); if (q > p) { p = q; v = k; } } m.v = v; }
    const de = Math.max(0, this.a - PAS_BLOC - 15000), L = tours(this.R.subarray(de * V, this.a * V)).map(t => ({ ...t, a: t.a + de * .01, b: t.b + de * .01 })).filter(t => t.b > this.fini[t.v] + .05 && (!t.ouverte || fin)).flatMap(t => this.partager(t)), S = [];
    for (const t of L) { if (t.b - t.a < .16) continue; const r = await this.tour(t); this.fini[t.v] = t.b; this.w = Math.max(this.w, t.a); S.push(...r); sur({ part: this.part, l: r, t: t.b }); }
    const seuls = await this.orphelins(fin); this.w = Math.max(this.w, fin ? this.S : Math.min(lim - 2, ...L.map(t => t.b))); S.push(...seuls); sur({ part: this.part, l: seuls, t: lim }); return S.sort((x, y) => x.a - y.a);
  }
  /** les empreintes demandées en route sont toutes là */
  async rassembler() { await Promise.all(this.attente); }
  reconnaitre(p) { this.attente.push(this.ouie.marquer(...p.s).then(e => { p.e = e; delete p.s; })); this.attente.at(-1).catch(() => 0); }
  didascalies() { const D = didascalies(this.B); return this.musique === 0 ? D.filter(d => !/usique/.test(d.x)) : D; }
  couvre(a, b) { return couvert(this.B, a, b, this.musique); }
  /** les voix d'une pièce déjà corrigée : pour chaque personne, les moments où l'on sait que c'est elle. Rien si l'une d'elles n'a pas deux secondes à elle. */
  async modeles({ L: ancres, E }) { const O = []; for (const [k, L] of ancres.entries()) { const M = []; let n = 0; for (const [a, b] of L) { if (n > 10 * 16000) break; const x = await this.source.extrait(a, b); M.push(x); n += x.length; } if (n < 32000) { if (!E?.[k]?.length) return null; O.push(E[k]); continue; } const x = new Float32Array(n); let i = 0; for (const m of M) { x.set(m, i); i += m.length; } O.push([...await this.ouie.versions(x), ...(E?.[k] || [])]); } return O; }
  /** les moments où cette voix est la seule qu'on entende, en centièmes de seconde */
  seule(v, mini) { const R = this.R, M = []; for (const p of this.prises) { if (p.v !== v || p.m) continue; let d = -1; const fin = Math.min(this.T, Math.floor(p.b * 100)); for (let i = Math.floor(p.a * 100); i <= fin; i++) { let ok = i < fin && R[i * V + v] >= 140; if (ok) for (let q = 0; q < V; q++) if (q !== v && R[i * V + q] >= 90) ok = false; if (ok) { if (d < 0) d = i; } else if (d >= 0) { if (i - d >= mini) M.push([d, Math.min(i, d + 400)]); d = -1; } } } return M; }
  /** Pour chaque voix trouvée, ses meilleurs moments (où elle parle seule, dix secondes au plus), entendus de plusieurs façons : c'est ce qui dit si deux voix sont la même personne. */
  async portraits(peu, sur) {
    const R = this.R, O = {}, W = [...new Set(this.prises.map(p => p.v))]; for (const [k, v] of W.entries()) { sur?.(k / W.length);
      const M = this.seule(v, 60); M.sort((a, b) => b[1] - b[0] - a[1] + a[0]); const L = []; let n = 0; for (const [a, b] of M) { if (n > 1000) break; L.push(await this.source.extrait(a * .01, b * .01)); n += b - a; } if (n < 80) continue; const x = new Float32Array(L.reduce((s, m) => s + m.length, 0)); let i = 0; for (const m of L) { x.set(m, i); i += m.length; } O[v] = await this.ouie.versions(x, peu);
    } return O;
  }
  /** Une chanson couvre quelqu'un : l'oreille des bruits croit entendre chanter. Mais une voix qui parle surtout sans musique est celle d'un acteur, pas d'un chanteur : ses mots lui reviennent, à vérifier.
      Mesuré sur 16 dialogues avec une chanson en fond : 152 secondes de vraies paroles sur 1 893 partaient dans « La musique », 12 avec cette règle. */
  rendre(S) {
    const C = {}, L = {}, rendues = new Set(); for (const p of this.prises) { const T = p.m ? C : L; T[p.v] = (T[p.v] || 0) + p.b - p.a; }
    for (const v in C) { if ((L[v] || 0) < 3 || C[v] / (C[v] + L[v]) > .6) continue; const N = this.prises.filter(p => p.v === +v && !p.m && p.e && p.d >= .7), c = N.length ? moyenne(N.map(p => [p.e, Math.min(6, p.d)])) : null; this.prises.forEach((p, i) => { if (p.v !== +v || !p.m || c && p.e && p.d >= .7 && pareil(p.e, c) < .2) return; delete p.m; rendues.add(i); }); }
    for (const l of S) if (l.m === 2 && rendues.has(l.k)) { delete l.m; l.q = ['mus']; } return rendues.size;
  }
  /** Qui est qui ? Les portraits d'abord ; puis l'oreille fine écoute les trois meilleurs moments de chaque voix, pour réunir celles d'une même personne. seuls : tout le monde s'est inscrit, on comparera aux inscriptions. */
  async demeler({ autour, combien, ...o }) {
    if (o.seuls || !autour) { const r = await this.reunir({ combien, ...o }); if (o.seuls) r.groupes = this.tablees(p => p.v); else r.apart = this.ailleurs(r.qui); return r; }
    const F = await this.isoler(combien); if (F) { for (const i of F.I) this.prises[i].m = 3; let r; try { r = await this.reunir({ combien, ...o }); } finally { for (const i of F.I) this.prises[i].m = 0; } for (const i of F.I) { r.qui[i] = -3; r.source[i] = 100 + F.source[i]; } this.prises.forEach((p, i) => { if (r.voix[p.v] === -2 && r.qui[i] === -3) r.voix[p.v] = -3; }); return r; }
    // ils se parlaient tous : ceux qui ne jouaient pas sont, sans doute, ceux qui ont le moins parlé
    const k = autour.autres || 0, r = await this.reunir({ combien: combien && k && k < 9 ? combien + k : undefined, ...o }), T = {}; r.qui.forEach((q, i) => { if (q >= 0) T[q] = (T[q] || 0) + this.prises[i].b - this.prises[i].a; }); const K = Object.keys(T).sort((a, b) => T[b] - T[a]), dehors = new Set((combien ? K.slice(combien) : k && k < 9 && K.length > k + 1 ? K.slice(-k) : []).map(Number));
    if (dehors.size) { r.qui = r.qui.map(q => dehors.has(q) ? -3 : q); for (const v in r.voix) if (dehors.has(r.voix[v])) r.voix[v] = -3; r.proches = r.proches.filter(p => !p.some(x => dehors.has(x))); } return r;
  }
  /** qui parle avec qui, d'après les tours de parole. nom(p, i) : la voix de chaque prise. Rend, pour chaque voix, le numéro de sa conversation. */
  tablees(nom) { const L = this.prises.map((p, i) => ({ v: nom(p, i), a: p.a, b: p.b, m: p.m })).filter(p => p.v >= 0 && !p.m), O = {}; if (L.length) conversations(L, this.S).G.forEach((g, k) => { for (const v of g.V) O[v] = k; }); return O; }
  /** quelqu'un a dit qu'il y avait une télé, ou d'autres gens : on garde la conversation qu'on entend le mieux, les autres sont mises de côté. n : combien de personnes jouaient */
  async isoler(n, avant) {
    const { source } = verifier(this.prises), L = this.prises.map((p, i) => ({ v: source[i], a: p.a, b: p.b })).filter(p => p.v >= 0); if (!L.length) return null; const { G } = conversations(L, this.S); if (G.length < 2) return null;
    /* on compare les voix seules : quand tout le monde parle, on ne sait pas qui est fort */
    const force = async v => { const E = []; for (const w of new Set(this.prises.filter((_, i) => source[i] === v).map(p => p.v))) for (const [a, b] of this.seule(w, 25).sort((x, y) => y[1] - y[0] - x[1] + x[0]).slice(0, 8)) { const x = await this.source.extrait(a * .01, b * .01); for (let i = 0; i + 320 <= x.length; i += 320) { let s = 0; for (let j = i; j < i + 320; j++) s += x[j] * x[j]; E.push(10 * Math.log10(s / 320 + 1e-12)); } } E.sort((a, b) => a - b); return E.length > 20 ? E[Math.floor(E.length * .7)] : -120; };
    for (const g of G) { g.f = -120; if (avant) { let s = 0, t = 0; for (const p of L) if (g.V.includes(p.v)) { t += p.b - p.a; for (const [a, b, , c] of avant) if (c >= .5) s += Math.max(0, Math.min(b, p.b) - Math.max(a, p.a)); } g.f = s / t; continue; } /* une pièce déjà corrigée : on sait où sont les acteurs */ for (const v of g.V) if (L.reduce((s, p) => s + (p.v === v ? p.b - p.a : 0), 0) > 3) g.f = Math.max(g.f, await force(v)); } G.sort((a, b) => b.f - a.f); const jeu = avant ? G.filter((g, i) => !i || g.f > .4).flatMap(g => g.V) : [...G[0].V]; let k = 1; while (!avant && n && jeu.length < n && k < G.length) jeu.push(...G[k++].V); /* pas assez de voix : la conversation suivante en fait partie */
    const I = this.prises.map((_, i) => i).filter(i => source[i] >= 0 && !jeu.includes(source[i])); return I.length ? { I, source } : null;
  }
  /** la même chose pour une pièce déjà corrigée, dont on connaît les voix */
  async retrouver(modeles, avant, autour) { const r = suivre(this.prises, modeles, avant); if (!autour) return r; const F = await this.isoler(modeles.length, avant); if (F) { for (const i of F.I) { r.qui[i] = -3; r.source[i] = 100 + F.source[i]; } const T = {}; this.prises.forEach((p, i) => { const t = T[p.v] ||= {}; t[r.qui[i]] = (t[r.qui[i]] || 0) + p.b - p.a; }); for (const v in T) r.voix[v] = +Object.entries(T[v]).sort((a, b) => b[1] - a[1])[0][0]; } return r; }
  /** Personne n'a rien dit d'une télé, mais une conversation se tient à part, sans jamais répondre à l'autre : on le signalera. */
  ailleurs(qui) {
    const L = this.prises.map((p, i) => ({ v: qui[i], a: p.a, b: p.b, m: p.m })).filter(p => p.v >= 0 && !p.m); if (!L.length) return []; const { G, lien } = conversations(L, this.S); if (G.length < 2) return []; const [r, w] = lien(G[0].V, G[1].V); return G.length === 2 && G[1].t > 15 && w > 12 && r > .75 ? G[1].V : [];
  }
  /** Les portraits d'abord, puis l'oreille fine. */
  async reunir({ temoins, combien, seuls, sobre, sur = () => 0 }) {
    if (sobre) return verifier(this.prises, { combien }); /* l'appareil a calé ici la dernière fois : on s'en tient aux empreintes déjà faites */
    const peu = combien && !seuls ? 6 : 0, portraits = await this.portraits(peu, p => sur(p * (seuls ? 1 : .6))).catch(x => (console.warn(x), null)); if (peu) temoins = temoins.map(t => SIX.map(i => t[i])); const premier = verifier(this.prises, { portraits, temoins, combien }); if (seuls || new Set(premier.source.filter(v => v >= 0)).size < 2) return premier;
    const n = {}, I = this.prises.map((_, i) => i).filter(i => { const p = this.prises[i]; return p.e && p.d >= .6 && !p.m && premier.source[i] >= 0; }).sort((a, b) => this.prises[b].d - this.prises[a].d).filter(i => (n[premier.source[i]] = (n[premier.source[i]] || 0) + 1) <= 3);
    try { const F = []; for (let k = 0; k < I.length; k += 2) { sur(.6 + .4 * k / I.length); F.push(...await this.ouie.fines(I.slice(k, k + 2).map(i => [this.prises[i].a, Math.min(this.prises[i].b, this.prises[i].a + 6)]), k + 2 >= I.length)); } I.forEach((i, k) => { if (F[k]) this.prises[i].f = F[k]; }); return verifier(this.prises, { portraits, temoins, combien }); } catch (x) { console.warn(x); return premier; /* sans réseau la première fois : l'oreille ordinaire suffit */ } finally { for (const i of I) delete this.prises[i].f; }
  }
  /** tout est écrit : on met au propre, avec l'enregistrement entier sous les yeux */
  propre(S, verdict) { return propre(S, verdict, (v, a, b) => this.proba(v, a, b), this.prises); }
  /** des voix devinées, trop faibles pour être sûres et que personne n'a écrites : à vérifier à l'oreille */
  murmures(S) {
    const n = this.a, pris = new Uint8Array(n); for (const s of S) for (let t = Math.max(0, Math.floor(s.a * 100) - 25); t < Math.min(n, s.b * 100 + 25); t++) pris[t] = 1; const R = []; let d = -1, der = -1, voix = {};
    for (let t = 0; t <= n; t++) { let m = 0, v = 0; if (t < n && !pris[t]) for (let k = 0; k < V; k++) if (this.R[t * V + k] > m) { m = this.R[t * V + k]; v = k; } if (m >= 50) { if (d < 0) { d = t; voix = {}; } der = t; voix[v] = (voix[v] || 0) + m; } else if (d >= 0 && (t - der > 30 || t === n)) { if (der - d >= 45 && !this.couvre(d * .01, der * .01)) R.push({ a: d * .01, b: der * .01, v: +Object.entries(voix).sort((a, b) => b[1] - a[1])[0][0], k: -1, x: '', l: this.langues[0], q: ['trou'], alt: [] }); d = -1; } } return R;
  }
  proba(v, a, b) { let s = 0, n = 0; for (let t = Math.max(0, Math.floor(a * 100)); t < Math.min(this.a, Math.ceil(b * 100)); t++) { s += this.R[t * V + v]; n++; } return n ? s / n : 0; }
  bruitVoix(t) { let m = 0; for (let v = 0; v < V; v++) m += this.R[t * V + v]; return m; }
  /** où couper la longue écoute : dans un silence si possible */
  coupe(fin) {
    const lim = this.a * .01, reste = lim - this.lu; if (reste < .3) return null; if (fin && reste <= 30) return lim; if (reste < 14) return null;
    const a = Math.floor((this.lu + 8) * 100), b = Math.min(this.a, Math.floor((this.lu + 30) * 100)); let n = 0; for (let t = b - 1; t > a; t--) { if (this.bruitVoix(t) < 70) { if (++n >= 28) return (t + 14) * .01; } else n = 0; }
    if (reste < 30) return null; let m = 1e9, k = b - 1; for (let t = b - 1; t > b - 1000; t--) { let s = 0; for (let j = -10; j < 10; j++) s += this.bruitVoix(Math.min(b - 1, t + j)); if (s < m) { m = s; k = t; } } return k * .01;
  }
  partager(t) { if (t.b - t.a <= 28) return [t]; let m = 1e9, k = 0; for (let i = Math.floor((t.a + 10) * 100); i < Math.floor(Math.min(t.a + 27, t.b - 1) * 100); i++) { let s = 0; for (let j = -8; j < 8; j++) s += this.R[(i + j) * V + t.v]; if (s <= m) { m = s; k = i * .01; } } return [{ ...t, b: k }, ...this.partager({ ...t, a: k })]; }
  /** À quel point attend-on cette langue de cette personne ? La première langue choisie est celle qu'on parle surtout ; puis on apprend de toute la soirée, et de la personne elle-même. */
  croire(v, l) { const L = this.langues, somme = p => Object.values(p || {}).reduce((s, n) => s + n, 0), G = {}; for (const q in this.penche) for (const k in this.penche[q]) G[k] = (G[k] || 0) + this.penche[q][k]; const base = L.length === 1 ? 1 : l === L[0] ? .85 : .15 / (L.length - 1), tous = ((G[l] || 0) + 25 * base) / (somme(G) + 25), p = this.penche[v]; return ((p?.[l] || 0) + 12 * tous) / (somme(p) + 12); }
  /** une écoute : la langue est choisie par le modèle quand c'est clair, sinon départagée ; plus la phrase est courte, plus on s'en tient à la langue attendue */
  async lireUne(E, v, brouillon) {
    const P = this.plume, L = this.langues, lu = (r, l) => r.perdu ? r : { ...r, c: P.suretes(r), l: L.length === 1 ? l : (g => g.sur ? g.l : l)(parmi(r.x, L)) }; if (L.length === 1) return lu(await P.ecrire(E, L[0], undefined, brouillon), L[0]);
    const note = (r, l) => r.p + REG.langue * Math.log(Math.max(.004, this.croire(v, l))) / r.pr.length, r = await P.ecrire(E, null, undefined, brouillon), g = parmi(r.x, L), n = net(r.x).length; if (r.x && g.sur && r.p > -.12 && (this.croire(v, g.l) > .4 || n > 5)) return lu(r, g.l);
    const C = r.x && g.sur ? [{ r: lu(r, g.l), s: note(r, g.l) }] : []; for (const l of [...L].sort((a, b) => this.croire(v, b) - this.croire(v, a))) { const q = await P.ecrire(E, l, undefined, r.ids, Math.max(-9, ...C.map(c => c.s)) - .15); if (q.perdu || !q.x) continue; const z = parmi(q.x, L), d = z.sur ? z.l : l; C.push({ r: lu(q, d), s: note(q, d) - (d !== l ? .06 : 0) }); } return C.length ? C.sort((a, b) => b.s - a.s)[0].r : lu(r, L[0]);
  }
  async fenetre(a, b) {
    let nv = 0, nc = 0; for (let s = Math.floor(a); s < b; s++) { let on = 0; for (let t = s * 100; t < Math.min(this.a, s * 100 + 100) && !on; t += 4) for (let v = 0; v < V; v++) if (this.R[t * V + v] >= 128) on = 1; if (on) { nv++; if (this.couvre(s, s + 1) === 2) nc++; } } if (nv && nc > .85 * nv) return; // rien que des chansons : inutile de s'y attarder
    let m = 0; for (let t = Math.floor(a * 100); t < Math.min(this.a, b * 100); t++) for (let v = 0; v < V; v++) m = Math.max(m, this.R[t * V + v]); if (m < 40) return;
    const E = await this.plume.entendre(await this.source.extrait(a, b)); if (!E) return; const r = await this.plume.ecrire(E, this.langues.length === 1 ? this.langues[0] : null, 400), mots = this.mots, W = await this.plume.reperes(E, boucle(r.x).x), c = this.plume.suretes(r); E.fin(); if (!W) return;
    const J = this.plume.parMot(r.ids), tel = J.length === W.length, sur = tel && c?.length === W.length; for (const [i, w] of W.entries()) { if (/[\p{L}\p{N}]/u.test(w.x)) mots.push({ x: w.x, a: a + w.a, b: a + w.b, v: null, pris: 0, ...(tel ? { j: J[i] } : {}), ...(sur ? { p: c[i] } : {}) }); else if (mots.length) mots[mots.length - 1].x += (/[?!]/.test(w.x) ? ' ' : '') + w.x; } return W.map(w => w.x).join(' ');
  }
  /** l'empreinte de la voix, prise là où la personne parle seule */
  marquer(t, z) {
    let a = t.a, d = 0, i0 = -1; const i1 = Math.floor(t.b * 100); for (let i = Math.floor(t.a * 100); i <= i1; i++) { let m = 0; if (i < i1) for (let v = 0; v < V; v++) if (v !== t.v) m = Math.max(m, this.R[i * V + v]); if (i < i1 && m < 90) { if (i0 < 0) i0 = i; } else if (i0 >= 0) { if ((i - i0) * .01 > d) { d = (i - i0) * .01; a = i0 * .01; } i0 = -1; } }
    const seul = d >= .5, p = { v: t.v, a: t.a, b: t.b, e: null, s: [seul ? a : t.a, seul ? Math.min(a + 8, a + d) : t.b], d: seul ? d : 0, ...(z ? { m: z } : {}) }; this.reconnaitre(p); return this.prises.push(p) - 1;
  }
  async tour(t) {
    const z = this.couvre(t.a, t.b), k = this.marquer(t, z), L = await this.ecouter(t, z); for (const l of L) { l.k = k; this.dessous(l, z); } return L.filter(l => !z || l.x);
  }
  /** la musique couvre la voix : une chanson se range à part ; quelqu'un qui parle dessous reste, avec un doute */
  dessous(l, z) { if (!z || !l.x) return; const ailleurs = !this.langues.includes(langue(l.x, this.langues).l); if (z === 2 || ailleurs) { l.m = ailleurs ? 1 : 2; l.q = []; } else l.q = ['mus', ...l.q.filter(q => q !== 'diff' && q !== 'seul' && q !== 'doute')]; }
  /** quelqu'un d'autre parle-t-il pendant cette prise ? La part du temps où l'on entend deux voix. */
  melange(t) { const i0 = Math.max(0, Math.floor(t.a * 100)), i1 = Math.min(this.a, Math.ceil(t.b * 100)); let n = 0; for (let i = i0; i < i1; i++) for (let v = 0; v < V; v++) if (v !== t.v && this.R[i * V + v] >= 128) { n++; break; } return n / Math.max(1, i1 - i0); }
  /** Trois secondes où cette voix est seule, cherchées une fois dans tout l'enregistrement : c'est ce qu'il faut pour la séparer des autres. */
  async montrer(v) {
    const L = this.montrees ||= {}; if (v in L) return L[v]; const R = this.R, M = []; let d = -1;
    for (let i = 0; i <= this.T; i++) { let ok = i < this.T && R[i * V + v] >= 150; if (ok) for (let q = 0; q < V; q++) if (q !== v && R[i * V + q] >= 60) { ok = false; break; } if (ok) { if (d < 0) d = i; } else if (d >= 0) { if (i - d >= 60) M.push([d, i]); d = -1; } }
    M.sort((a, b) => b[1] - b[0] - a[1] + a[0]); const X = []; let n = 0; for (const [a, b] of M) { if (n >= 48000) break; const x = await this.source.extrait(a * .01 + .05, b * .01 - .05); X.push(x); n += x.length; } if (n < 40000) return L[v] = null;
    const x = new Float32Array(n); let i = 0; for (const y of X) { x.set(y, i); i += y.length; } return L[v] = x;
  }
  /** Sous la musique, trois secondes prises dans la soirée sont couvertes, elles aussi. La voix donnée à l'inscription, elle, est nette : on la reconnaît par son empreinte, sans jamais la forcer. */
  nette(v) {
    const L = this.prises.filter(p => p.v === v && p.e && p.b - p.a >= 1), dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }; if (!this.nets?.length || !L.length) return null;
    const S = this.nets.map(n => { const t = L.map(p => Math.max(...n.E.map(e => dot(e, p.e)))).sort((a, b) => a - b); return t[t.length >> 1]; }), k = S.indexOf(Math.max(...S)), second = Math.max(-1, ...S.filter((_, i) => i !== k)); return S[k] > .35 && S[k] - second > .08 ? { x: this.nets[k].x, cle: 100 + k } : null;
  }
  /** de a à b, avec la voix v seulement : là où quelqu'un d'autre parle, elle est séparée ; ailleurs, le son reste tel quel */
  async seulement(v, a, b, z) {
    const net = z || this.musique === 1 ? this.nette(v) : null, x = net?.x || await this.montrer(v), cle = net?.cle ?? v; if (!x) return null; const y = await this.source.extrait(a, b), n = y.length, B = [], m = REG.bord; let d = -1; const i0 = Math.floor(a * 100), i1 = Math.min(this.a, Math.ceil(b * 100));
    for (let i = i0; i <= i1; i++) { let autre = false; if (i < i1) for (let q = 0; q < V; q++) if (q !== v && this.R[i * V + q] >= 100) { autre = true; break; } if (autre) { if (d < 0) d = i; } else if (d >= 0) { const p = Math.max(a, d * .01 - m), z = Math.min(b, i * .01 + m); if (B.length && p < B.at(-1)[1] + .3) B.at(-1)[1] = z; else B.push([p, z]); d = -1; } }
    for (const [p, z] of B) { const w = await this.ouie.isoler(cle, x, p, z); if (!w) return null; const o = Math.round((p - a) * 16000), f = 480; for (let i = 0; i < w.length && o + i < n; i++) { const g = Math.min(1, p > a ? i / f : 1, z < b ? (w.length - i) / f : 1); y[o + i] = y[o + i] * (1 - g) + w[i] * g; } } return B.length ? y : null;
  }
  async ecouter(t, z) {
    const a = Math.max(0, t.a - .12), b = Math.min(this.S, t.b + .2), dans = m => (m.a + m.b) / 2 > t.a - .15 && (m.a + m.b) / 2 < t.b + .15, M = this.mots.filter(m => m.v === t.v && dans(m)), C = []; for (const m of this.mots) if (dans(m)) m.pris = 1;
    const X = M.map(m => m.x).join(' '); let brouillon = M.flatMap(m => m.j || []); if (M.length) C.push({ x: X, p: -.1, M, c: M.every(m => m.p != null) ? M.map(m => m.p) : null });
    /* deux voix à la fois : on n'écoute que celle de cette personne */
    if (this.ouie.isoler && z !== 2 && t.b - t.a > .5 && this.melange(t) > REG.melange) { const y = await this.seulement(t.v, a, b, z), E = y && await this.plume.entendre(y); if (E) { const r = await this.lireUne(E, t.v, brouillon), u = boucle(r.x); if (net(u.x).length) C.push({ x: u.x, p: r.p - (u.b ? .5 : 0), E, I: 1, l: r.l, c: u.b ? null : r.c }); else E.fin(); } }
    for (const clair of [false, true]) { if (clair && (z === 2 && C.length || C.some(c => c.I))) break; if (clair && C.some(c => c.E && c.p > -.15 && M.length && ressemble(c.x, X) > .9)) break; const E = await this.plume.entendre(await this.source.extrait(a, b, clair)); if (!E) continue; const r = await this.lireUne(E, t.v, brouillon), y = boucle(r.x); brouillon = r.ids; if (net(y.x).length) C.push({ x: y.x, p: r.p - (y.b ? .5 : 0), E, l: r.l, c: y.b ? null : r.c }); else E.fin(); }
    // la grande oreille, quand elle est là, réécoute ce qui n'est pas limpide : son avis pèse plus lourd, et son désaccord est un signe d'erreur
    if (this.grande && z !== 2 && !limpide(C)) { const E = await this.grande.entendre(await this.source.extrait(a, b, false)); if (E) { const petite = this.plume; this.plume = this.grande; let r; try { r = await this.lireUne(E, t.v, brouillon); } finally { this.plume = petite; } const y = boucle(r.x); if (net(y.x).length) C.push({ x: y.x, p: r.p - (y.b ? .5 : 0), E, G: 1, l: r.l, c: y.b ? null : r.c }); else E.fin(); } }
    const lib = () => C.forEach(c => c.E?.fin()); const trou = { a: t.a, b: t.b, v: t.v, x: '', l: this.langues[0], q: ['trou'], alt: [] }; if (!C.length) return t.b - t.a > .35 ? [trou] : [];
    const meme = this.recent.filter(r => r.v !== t.v && r.x && Math.min(r.b, t.b) - Math.max(r.a, t.a) > .3 * Math.min(r.b - r.a, t.b - t.a)), copie = (x, r) => { const n = net(x), m = net(r.x); return ressemble(x, r.x) > .72 ? 2 : n.every(w => m.includes(w)) ? 1 : 0; };
    const gout = c => { const g = parmi(c.x, this.langues); return g.sur ? .5 * Math.min(1, 1.4 * this.croire(t.v, g.l)) : .3; };
    
    for (const c of C) c.s = (meme.some(r => copie(c.x, r)) ? -1.5 : 0) + C.reduce((s, d) => s + (d === c ? 0 : ressemble(c.x, d.x)), 0) + REG.sur * Math.exp(3 * c.p) - (INVENTEES.test(c.x) ? 2 : 0) + gout(c) + (c.G ? REG.grande : 0) + (c.I ? REG.seule : 0); C.sort((x, y) => y.s - x.s); await this.retoucher(C[0], C);
    const m = C[0], autres = C.slice(1), acc = autres.length ? Math.max(...autres.map(c => ressemble(m.x, c.x))) : 0, W = m.M ? m.M.map(w => ({ ...w })) : surs((await (m.G ? this.grande : this.plume).reperes(m.E, m.x) || []).map(w => ({ x: w.x, a: a + w.a, b: a + w.b })), m); lib(); appuyer(W, m.x, autres.map(c => c.x));
    const q = []; if (INVENTEES.test(m.x) || net(m.x).length / (t.b - t.a) > 11) q.push('inv'); else if (acc < .8 && autres.length) q.push('diff'); else if (!autres.length) q.push('seul'); if (m.p < -.45 && !q.length) q.push('doute');
    // deux personnes en même temps : le même texte ne peut pas être dit par les deux
    const wa = W.length ? W[0].a : t.a, wb = W.length ? W[W.length - 1].b : t.b, iou = (p, r) => Math.max(0, Math.min(p[1], r[1]) - Math.max(p[0], r[0])) / (Math.max(p[1], r[1]) - Math.min(p[0], r[0]));
    for (const r of meme) {
      const c = copie(m.x, r); if (!c) continue;
      if (c === 2 && r.L && iou([wa, wb], [t.a, t.b]) > iou([wa, wb], [r.a, r.b]) + .12) { r.L.splice(1); Object.assign(r.L[0], trou, { a: r.a, b: r.b, v: r.v, l: r.l }); r.x = ''; break; } // c'était l'autre personne
      return t.b - t.a > .35 ? [{ ...trou, l: r.l }] : [];
    }
    const moi = { v: t.v, a: t.a, b: t.b, x: m.x, l: parmi(m.x, this.langues).l }; this.recent = [...this.recent.filter(r => r.b > t.b - 40), moi].slice(-24);
    const pr = this.penche[t.v] ||= {}, ph = decouper(m.x, W, t); const alt = [...new Set(autres.map(c => c.x))].filter(x => !(' ' + net(m.x).join(' ') + ' ').includes(' ' + net(x).join(' ') + ' '));
    const S = ph.map((p, k) => { const g = parmi(p.x, this.langues), l = g.sur ? g.l : m.l || this.langues.slice().sort((x, y) => this.croire(t.v, y) - this.croire(t.v, x))[0]; if (g.sur && !q.length) pr[g.l] = (pr[g.l] || 0) + net(p.x).length; return { a: p.a, b: p.b, v: t.v, x: euh(p.x, l), w: p.w, l, q: [...q], alt: ph.length === 1 ? alt : alt.length ? recouper(alt, ph, k) : [] }; }); moi.L = S; return S;
  }
  /** Ce qu'on a appris des corrections : un nom, un mot qu'on se trompe toujours à écrire. On ne remplace jamais les yeux fermés :
      le modèle réécoute, et le mot connu ne gagne que si le son peut vraiment le dire. */
  async retoucher(m, C) {
    const X = this.lexique, u = C.find(c => c.E && c.G) || C.find(c => c.E), plume = u?.G ? this.grande : this.plume; if (!u || !X || !(X.mots?.length || X.fautes?.length || X.lieux?.length)) return; const M = m.x.split(/\s+/).filter(Boolean), P = M.map(x => net(x).join(' ')), O = [], n = M.length, poser = (i, j, y, g) => { const fin = M[j - 1].match(/[.,;:?!…»"]+$/)?.[0] || '', deb = M[i].match(/^(?:[«"(¿¡]+|[ldjqcnmst]['’](?=\p{L}))/iu)?.[0] || ''; O.push({ i, j, y: deb + y + fin, g }); };
    for (const [de, vers, k] of X.fautes || []) { const D = net(de), z = D.length; for (let i = 0; i + z <= n; i++) if (D.join(' ') === P.slice(i, i + z).join(' ')) poser(i, i + z, vers, 1.5 + Math.min(4, k || 1)); }
    for (const w of X.mots || []) { const a = son(w), z = w.split(/\s+/).length; if (a.length < 3) continue; for (let l = Math.max(1, z - 1); l <= z + 2; l++) for (let i = 0; i + l <= n; i++) { const s = P.slice(i, i + l).join(' ').replace(/^[ldjqcnmst] (?=.)/, ''); if (s === net(w).join(' ')) { O.length = O.filter(o => o.j <= i || o.i >= i + l).length; continue; } const d = ecartSon(s, w); if (d <= (a.length < 5 ? .2 : .4)) poser(i, i + l, w, REG.connu * (1 - d)); } }
    if (X.lieux?.length) { // un lieu connu, écrit comme on l'entend : « porte choisi » pour Porte de Choisy
      const T = P.map(p => son(p.replace(/^[ldjqcnmst] (?=.)/, ''))), pris = (i, l) => O.some(o => o.i < i + l && i < o.j);
      for (const [w, a, z, nw] of X.lieux) for (let l = 1; l <= z + 1; l++) for (let i = 0; i + l <= n; i++) {
        let k = 0; for (let j = i; j < i + l; j++) k += T[j].length; if (Math.abs(k - a.length) > Math.max(1, a.length * REG.lieu) || pris(i, l)) continue; const q = P.slice(i, i + l).join(' ').replace(/^[ldjqcnmst] (?=.)/, ''); if (q === nw) { if (z > 1 && M.slice(i, i + l).join(' ').replace(/^[ldjqcnmst]['’]|[.,;:!?…]+$/gi, '') !== w) poser(i, i + l, w, 2); continue; }
        const d = ecartSon(q, w); if (d <= REG.lieu && (z > 1 || a.length > 5 || d < .13)) poser(i, i + l, w, REG.lieuG * (1 - d) - (z > 1 ? 0 : 3));
      }
    }
    if (!O.length) return; const l = m.l || parmi(m.x, this.langues).l; let base = await plume.peser(u.E, l, plume.jetons(m.x)), pris = []; O.sort((a, b) => b.g - a.g);
    for (const o of O.slice(0, 6)) { if (pris.some(p => o.i < p.j && p.i < o.j)) continue; const L = [...pris, o].sort((a, b) => b.i - a.i), Y = M.slice(); for (const p of L) Y.splice(p.i, p.j - p.i, p.y); const x = Y.join(' '), s = await plume.peser(u.E, l, plume.jetons(x)); if (s > base - o.g) { pris.push(o); base = s; m.x = x; m.M = null; if (!m.E) { m.E = u.E; m.G = u.G; } m.c = null; m.connu = 1; } }
  }
  /** les mots entendus dans la longue écoute que personne ne semble avoir dits : une petite phrase est réécoutée seule, une miette collée à une réplique est oubliée */
  async orphelins(fin) {
    const lim = fin ? 1e9 : this.a * .01 - 6, G = [], S = [], reste = []; let g = null; const pose = () => { if (g) G.push(g); g = null; };
    for (const m of this.mots) { if (m.b > lim) { reste.push(m); continue; } if (m.pris) { pose(); continue; } if (g && m.a - g.b > .8) pose(); g ||= { a: m.a, b: m.b, m: [] }; g.m.push(m); g.b = m.b; } pose();
    for (const { a, b, m } of G) {
      const x = m.map(w => w.x).join(' '), dit = net(x), n = m.length; if (n < 2 && dit.join('').length < 5 || INVENTEES.test(x) || b - a > 2.5 * n + .5) continue;
      if (this.recent.some(r => r.b > a - 1.2 && r.a < b + 1.2 && (R => dit.every(w => R.includes(w)))(net(r.x))) || n < 3 && this.recent.some(r => r.x && r.b > a - .6 && r.a < b + .6)) continue;
      let v = 0, d = 1e9; for (const r of this.recent) { const e = Math.max(0, r.a - b, a - r.b); if (e < d) { d = e; v = r.v; } }
      if (n > 2 && b - a > .7) { for (const w of m) { w.v = v; w.pris = 0; } const L = await this.tour({ v, a: Math.max(0, a - .1), b: Math.min(this.T * .01, b + .15) }); if (L.some(l => l.x)) { S.push(...L); continue; } }
      const l = { a, b, v, k: -1, x: euh(x, parmi(x, this.langues).l), w: m.map(w => [rond(w.a), rond(w.b), rond(w.p ?? 0), -1]), l: parmi(x, this.langues).l, q: ['seul'], alt: [] }; this.dessous(l, this.couvre(a, b)); S.push(l);
    } this.mots = reste; return S;
  }
}
/** toutes les écoutes disent pareil, et chaque mot est sûr : rien à réécouter */
const limpide = C => C.length > 1 && C.every(c => ressemble(c.x, C[0].x) >= REG.appel) && C.some(c => c.c?.every(p => p > REG.sure));
const rond = v => Math.round(v * 100) / 100, parole = m => /[\p{L}\p{N}]/u.test(m), compter = x => x.split(/\s+/).filter(parole).length;
/** à quel point chaque mot repéré est sûr */
function surs(W, { x, c }) { const m = x.split(/\s+/).filter(Boolean); if (c?.length === m.length) { const s = c.filter((_, i) => parole(m[i])); if (s.length === W.length) W.forEach((w, i) => { w.p = s[i]; }); } return W; }
/** combien des autres écoutes ont entendu ce mot, à cet endroit de la phrase ? */
function appuyer(W, x, autres) { const A = x.split(/\s+/).filter(parole).map(m => net(m).join(' ')); if (A.length !== W.length || !autres.length) return; for (const w of W) w.n = 0; for (const y of autres) for (const i of communs(A, y.split(/\s+/).filter(parole).map(m => net(m).join(' ')))) W[i].n++; }
/** une prise de parole devient des phrases, chacune avec son début et sa fin */
export function decouper(x, W, t) {
  const F = (x.match(/[^.!?…]+[.!?…]+["»”’]?\s*|[^.!?…]+$/g) || [x]).map(s => s.trim()).filter(s => net(s).length), P = []; for (const f of F) { const d = P[P.length - 1]; if (d && (net(d).length < 3 && (d + f).length < 70 || (d + f).length < 34)) P[P.length - 1] = d + ' ' + f; else P.push(f); }
  if (!P.length) return []; let k = 0; const R = P.flatMap(f => f.length > 230 ? couperLong(f) : [f]).map(f => { const n = compter(f), w = W.slice(k, k + n); k += n; return { x: f, a: w[0]?.a, b: w[w.length - 1]?.b, w: w.length === n ? w.map(m => [rond(m.a), rond(m.b), rond(m.p ?? 0), m.n ?? -1]) : null }; });
  R[0].a = t.a; R[R.length - 1].b = t.b; for (let i = 0; i < R.length; i++) { R[i].a ??= R[i - 1].b ?? t.a; R[i].b ??= t.b; if (i) R[i].a = Math.max(R[i].a, R[i - 1].a + .1); R[i].b = Math.max(R[i].b, R[i].a + .15); } return R;
}
function couperLong(f) { const m = f.split(/(?<=,)\s+/), R = []; let t = ''; for (const p of m) { if (t && (t + p).length > 170) { R.push(t); t = ''; } t += (t ? ' ' : '') + p; } R.push(t); return R; }
/** pour chaque phrase, le morceau correspondant des autres écoutes, s'il est différent */
function recouper(alt, ph, k) {
  const O = []; for (const x of alt) { const F = decouper(x, [], { a: 0, b: 1 }).map(f => f.x); let best = null, s = 0; for (let i = 0; i < F.length; i++) for (let j = i; j < Math.min(F.length, i + 3); j++) { const c = F.slice(i, j + 1).join(' '), r = ressemble(c, ph[k].x); if (r > s) { s = r; best = c; } } if (best && s > .3 && !(' ' + net(ph[k].x).join(' ') + ' ').includes(' ' + net(best).join(' ') + ' ')) O.push(best); } return [...new Set(O)];
}
