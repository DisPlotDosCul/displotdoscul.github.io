// Le Souffleur : l'oreille. Tout se calcule sur l'appareil, aucun son ne part ailleurs.
// Modèles libres : Nemotron 3 Diarization (NVIDIA, OpenMDW 1.1) pour « qui parle »,
// Cohere Transcribe 2 Nano (Cohere, Apache 2.0) pour « ce qui est dit ».
export const SR = 16000;
const PAS = 160, FFT = 512, FEN = 400, MEL = 128, VOIX = 8;

/* ---------- du son aux bandes de fréquences ---------- */
const fenetre = new Float32Array(FFT); for (let i = 0; i < FEN; i++) fenetre[i + 56] = .5 - .5 * Math.cos(2 * Math.PI * i / (FEN - 1));
const banc = (() => { // échelle « slaney », comme à l'entraînement des deux modèles
  const versMel = f => f < 1000 ? f * 3 / 200 : 15 + Math.log(f / 1000) / Math.log(6.4) * 27, deMel = m => m < 15 ? m * 200 / 3 : 1000 * Math.exp((m - 15) * Math.log(6.4) / 27);
  const F = Array.from({ length: MEL + 2 }, (_, i) => deMel(versMel(8000) * i / (MEL + 1))), B = [];
  for (let m = 0; m < MEL; m++) { const [a, b, c] = [F[m], F[m + 1], F[m + 2]], n = 2 / (c - a), p = []; let d = -1; for (let k = 0; k <= FFT / 2; k++) { const f = k * SR / FFT, v = Math.max(0, Math.min((f - a) / (b - a), (c - f) / (c - b))) * n; if (v > 0) { if (d < 0) d = k; p.push(v); } } B.push({ d: Math.max(0, d), p: Float32Array.from(p) }); }
  return B;
})();
const COS = Float32Array.from({ length: FFT / 2 }, (_, i) => Math.cos(2 * Math.PI * i / FFT)), SIN = Float32Array.from({ length: FFT / 2 }, (_, i) => Math.sin(2 * Math.PI * i / FFT));
const REV = Uint16Array.from({ length: FFT }, (_, i) => { let r = 0; for (let b = 0; b < 9; b++) r |= ((i >> b) & 1) << (8 - b); return r; });
function fft(re, im) {
  for (let t = 2; t <= FFT; t *= 2) { const m = t / 2, s = FFT / t; for (let i = 0; i < FFT; i += t) for (let j = 0; j < m; j++) { const c = COS[j * s], n = SIN[j * s], a = i + j, b = a + m, x = re[b] * c + im[b] * n, y = im[b] * c - re[b] * n; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } }
}
/** bandes mel d'un son à 16 kHz : { d: valeurs, n: nombre de trames de 10 ms }. La trame t est centrée sur debut + 160 t. */
export function mel(x, { normer = false, debut = 0, n = Math.floor(x.length / PAS) } = {}) {
  const d = new Float32Array(n * MEL), re = new Float32Array(FFT), im = new Float32Array(FFT), po = new Float32Array(FFT / 2 + 1);
  for (let t = 0; t < n; t++) {
    const o = debut + t * PAS - FFT / 2;
    for (let i = 0; i < FFT; i++) { const k = o + i, v = k >= 0 && k < x.length ? x[k] - (k ? .97 * x[k - 1] : 0) : 0; re[REV[i]] = v * fenetre[i]; im[i] = 0; }
    fft(re, im); for (let k = 0; k <= FFT / 2; k++) po[k] = re[k] * re[k] + im[k] * im[k];
    for (let m = 0; m < MEL; m++) { const b = banc[m]; let s = 0; for (let k = 0; k < b.p.length; k++) s += po[b.d + k] * b.p[k]; d[t * MEL + m] = Math.log(s + 2 ** -24); }
  }
  if (normer) for (let m = 0; m < MEL; m++) { let s = 0, q = 0; for (let t = 0; t < n; t++) { const v = d[t * MEL + m]; s += v; q += v * v; } const my = s / n, e = 1 / (Math.sqrt(Math.max(0, (q - n * my * my) / Math.max(1, n - 1))) + 1e-5); for (let t = 0; t < n; t++) d[t * MEL + m] = (d[t * MEL + m] - my) * e; }
  return { d, n };
}

/* ---------- qui parle ---------- */
// La mémoire des voix suit la méthode du modèle : une file des dernières trames, et une réserve
// qui garde les meilleurs instants de chaque personne, rangées par ordre d'arrivée.
const RESERVE = 264, FILE = 40, VIDANGE = 300, BLOC = 340, AVANCE = 40, DIM = 512;
class Memoire {
  constructor() { this.e = new Float32Array(0); this.p = new Float32Array(0); this.f = new Float32Array(0); this.tasse = false; const b = RESERVE / VOIX - 1; this.min = Math.floor(b * .5); this.fort = Math.floor(b * .75); this.faible = Math.floor(b * 1.5); }
  tout() { const r = new Float32Array(this.e.length + this.f.length); r.set(this.e); r.set(this.f, this.e.length); return r; }
  suivre(bloc, prob, nb, silence) { // bloc : trames du morceau, prob : probabilités (réserve + file + morceau)
    const nc = this.e.length / DIM, nf = this.f.length / DIM, F2 = new Float32Array((nf + nb) * DIM); F2.set(this.f); F2.set(bloc.subarray(0, nb * DIM), nf * DIM);
    const tot = nf + nb; if (tot <= FILE) { this.f = F2; return; }
    const pop = Math.min(tot, Math.max(VIDANGE, tot - FILE)); let ce = new Float32Array((nc + pop) * DIM), cp = new Float32Array((nc + pop) * VOIX);
    ce.set(this.e); ce.set(F2.subarray(0, pop * DIM), nc * DIM); cp.set(this.tasse ? this.p : prob.subarray(0, nc * VOIX)); cp.set(prob.subarray(nc * VOIX, (nc + pop) * VOIX), nc * VOIX);
    this.f = F2.slice(pop * DIM); if (nc + pop > RESERVE) { [ce, cp] = this.tasser(ce, cp, silence); this.tasse = true; } this.e = ce; this.p = cp;
  }
  tasser(e, p, silence) {
    const n = p.length / VOIX, S = []; for (let v = 0; v < VOIX; v++) S.push(new Float64Array(n));
    for (let t = 0; t < n; t++) { let c = 0; const q = p.subarray(t * VOIX, t * VOIX + VOIX), lc = []; for (let v = 0; v < VOIX; v++) { lc[v] = Math.log(Math.max(.25, 1 - q[v])); c += lc[v]; } for (let v = 0; v < VOIX; v++) S[v][t] = q[v] > .5 ? Math.log(Math.max(.25, q[v])) - lc[v] + c + Math.LN2 : -Infinity; }
    const I = Array.from({ length: n }, (_, i) => i), M = n + 1, tous = [];
    for (let v = 0; v < VOIX; v++) {
      const s = S[v]; if (s.filter(x => x > 0).length >= this.min) for (let t = 0; t < n; t++) if (s[t] <= 0) s[t] = -Infinity;
      for (let t = RESERVE; t < n; t++) s[t] += .05;
      for (const [k, b] of [[this.fort, 2 * Math.LN2], [this.faible, Math.LN2]]) for (const t of [...I].sort((a, c) => s[c] - s[a] || a - c).slice(0, k)) s[t] += b;
      for (let t = 0; t < n; t++) tous.push([s[t], v * M + t]); tous.push([Infinity, v * M + n]);
    }
    const g = tous.sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, RESERVE).map(([s, i]) => s === -Infinity ? 1e9 : i).sort((a, b) => a - b);
    const e2 = new Float32Array(RESERVE * DIM), p2 = new Float32Array(RESERVE * VOIX);
    g.forEach((i, k) => { const t = i === 1e9 ? n : i % M; if (t < n) { e2.set(e.subarray(t * DIM, t * DIM + DIM), k * DIM); p2.set(p.subarray(t * VOIX, t * VOIX + VOIX), k * VOIX); } else e2.set(silence, k * DIM); });
    return [e2, p2];
  }
}
export const PAS_BLOC = BLOC * 8;                       // trames de 10 ms traitées à chaque pas (27 s)
/** Suit les voix d'un bout à l'autre, morceau par morceau. Les voix sont numérotées par ordre d'arrivée. */
export class Oreille {
  constructor(ort, session, etat) { this.ort = ort; this.s = session; this.mem = Object.assign(new Memoire(), etat); }
  /** garde le souvenir des voix, oublie où l'on en était : prêt à réécouter depuis le début */
  retenir() { this.mem.f = new Float32Array(0); this.mem.tasse = true; }
  etat() { const { e, p, f, tasse } = this.mem; return { e, p, f, tasse }; }
  /** son(a, b) donne les échantillons ; T : nombre total de trames. Rend les probabilités (0-255) de chaque voix, trame par trame. */
  async bloc(son, a, T) {
    const nb = Math.ceil(T / 8), s = a / 8, e = Math.min(s + BLOC, nb), c = Math.min(e + AVANCE, nb), n = e - s, b = Math.min(c * 8, T), vu = this.mem.tout(), nc = vu.length / DIM, long = c - s, F32 = (x, d) => new this.ort.Tensor('float32', x, d);
    const M = mel(await son(a * PAS - 320, b * PAS + 320), { debut: 320, n: b - a }), f = new Float32Array(long * 8 * MEL); f.set(M.d);
    const o = await this.s.run({ input_features: F32(f, [1, long * 8, MEL]), cached_embeds: F32(vu, [1, nc, DIM]), attention_mask: new this.ort.Tensor('int64', new BigInt64Array(nc + long).fill(1n), [1, nc + long]) });
    const l = o.logits.data, pr = new Float32Array((nc + long) * VOIX), R = new Uint8Array((Math.min(e * 8, T) - a) * VOIX), sig = x => 1 / (1 + Math.exp(-x));
    for (let t = 0; t < nc + long; t++) for (let v = 0; v < VOIX; v++) { let q = 0; for (let k = 0; k < 8; k++) q += sig(l[(t * 8 + k) * VOIX + v]); pr[t * VOIX + v] = q / 8; }
    for (let i = 0; i < R.length; i++) R[i] = Math.round(255 * sig(l[nc * 8 * VOIX + i]));
    this.mem.suivre(o.chunk_embeds.data, pr, n, o.silence_embeds.data); for (const k in o) o[k].dispose?.(); return R;
  }
}
/** les prises de parole d'une suite de probabilités : [{ v: voix, a, b }] en secondes ; ouverte : elle touche la fin */
export function tours(R, { seuil = 128, trou = .45, min = .16 } = {}) {
  const T = R.length / VOIX, L = [];
  for (let v = 0; v < VOIX; v++) { let d = -1, fin = -1; for (let t = 0; t <= T; t++) { const on = t < T && R[t * VOIX + v] >= seuil; if (on) { if (d < 0) d = t; fin = t; } else if (d >= 0 && ((t - fin) * .01 > trou || t === T)) { if ((fin + 1 - d) * .01 >= min) L.push({ v, a: d * .01, b: (fin + 1) * .01, ouverte: (T - fin) * .01 <= trou }); d = -1; } } }
  return L.sort((p, q) => p.a - q.a || p.b - q.b);
}

/* ---------- à qui est cette voix ---------- */
const POVEY = Float32Array.from({ length: FEN }, (_, i) => (.5 - .5 * Math.cos(2 * Math.PI * i / (FEN - 1))) ** .85);
const bancV = (() => { const m = f => 1127 * Math.log(1 + f / 700), lo = m(20), d = (m(7600) - lo) / 81, B = []; for (let k = 0; k < 80; k++) { const a = lo + k * d, c = a + d, b = c + d, p = []; let i0 = -1; for (let i = 0; i < FFT / 2; i++) { const x = m(i * SR / FFT); if (x > a && x < b) { if (i0 < 0) i0 = i; p.push(x <= c ? (x - a) / d : (b - x) / d); } } B.push({ d: Math.max(0, i0), p: Float32Array.from(p) }); } return B; })();
/** l'empreinte d'une voix : 512 nombres, comparables par simple produit (1 : la même voix, 0 : rien à voir) */
export async function empreinte(ort, session, x) {
  const n = Math.floor((x.length + 80) / PAS); if (n < 40) return null; const d = new Float32Array(n * 80), re = new Float32Array(FFT), im = new Float32Array(FFT), y = new Float32Array(FEN), N = x.length;
  for (let t = 0; t < n; t++) {
    const o = t * PAS + 80 - 200; let m = 0; for (let i = 0; i < FEN; i++) { let k = o + i; while (k < 0 || k >= N) k = k < 0 ? -k - 1 : 2 * N - 1 - k; y[i] = x[k]; m += x[k]; } m /= FEN; for (let i = 0; i < FEN; i++) y[i] -= m;
    for (let i = FEN - 1; i > 0; i--) y[i] -= .97 * y[i - 1]; y[0] -= .97 * y[0]; for (let i = 0; i < FFT; i++) { re[REV[i]] = i < FEN ? y[i] * POVEY[i] : 0; im[i] = 0; } fft(re, im);
    for (let b = 0; b < 80; b++) { const { d: i0, p } = bancV[b]; let s = 0; for (let k = 0; k < p.length; k++) s += (re[i0 + k] ** 2 + im[i0 + k] ** 2) * p[k]; d[t * 80 + b] = Math.log(Math.max(s, 1.1920929e-7)); }
  }
  for (let b = 0; b < 80; b++) { let s = 0; for (let t = 0; t < n; t++) s += d[t * 80 + b]; s /= n; for (let t = 0; t < n; t++) d[t * 80 + b] -= s; }
  const r = await session.run({ x: new ort.Tensor('float32', d, [1, n, 80]) }), e = Float32Array.from(r.embedding.data); r.embedding.dispose?.(); const k = 1 / Math.hypot(...e); return e.map(v => v * k);
}
export const pareil = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; };
/** la moyenne de plusieurs empreintes, chacune comptant selon sa durée */
export function moyenne(L) { const n = L[0]?.[0].length || 512, m = new Float32Array(n); for (const [e, w] of L) for (let i = 0; i < n; i++) m[i] += e[i] * w; const k = 1 / (Math.hypot(...m) || 1); return m.map(v => v * k); }

/* ---------- ce qui est dit ---------- */
/** la mémoire du modèle, ramenée aux seuls jetons gardés */
function couper(ort, t, L) { const [, H, n, d] = t.dims; if (n === L) return t; const r = new Float32Array(H * L * d); for (let h = 0; h < H; h++) r.set(t.data.subarray(h * n * d, (h * n + L) * d), h * L * d); return new ort.Tensor('float32', r, [1, H, L, d]); }
/** où reprendre le brouillon après ce qui vient d'être écrit : juste après le même mot, sinon un cran plus loin */
function reprendre(D, i, R) { const a = R.at(-1), b = R.at(-2); let best = -1, m = 0; for (let k = Math.max(0, i - 4); k < Math.min(D.length, i + 9); k++) if (D[k] === a) { const n = 3 + (D[k - 1] === b ? 6 : 0) - Math.abs(k - i) * .5; if (n > m) { m = n; best = k; } } return best >= 0 ? best + 1 : i + 1; }
export class Plume {
  constructor(ort, enc, dec, vocab, vocabT, fusions = [], paires = []) {
    this.idT = vocabT; this.fus = new Map(fusions.map((m, i) => [Array.isArray(m) ? m.join(' ') : m, i])); this.ort = ort; this.enc = enc; this.dec = dec; this.mots = []; for (const [k, i] of Object.entries(vocab)) this.mots[i] = k; this.couches = [...Array(dec.inputNames.filter(n => /^past_key_values\.\d+\.decoder\.key$/.test(n)).length).keys()]; /* 4 étages pour la petite oreille, 8 pour la grande */ this.id = vocab; this.vide = vocabT['▁']; this.ecrit = new Map(paires.map((m, i) => [Array.isArray(m) ? m.join(' ') : m, i]));
    /* les langues proposées s'écrivent toutes en lettres latines : aucun autre alphabet ne peut sortir */
    this.tu = new Uint8Array(16384); this.mots.forEach((k, i) => { if (/[<>]/.test(k) && !/^<(\||0x)/.test(k)) return this.tu[i] = 1; const m = k.match(/^<0x([0-9A-F]{2})>$/), o = m ? parseInt(m[1], 16) : 0; if (o ? o > 0xCF && o !== 0xE2 : /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(k)) this.tu[i] = 1; });
    this.debut = l => ['▁', '<|startofcontext|>', '<|startoftranscript|>', '<|pnc|>', '<|verbatim|>', `<|${l || 'unklang'}|>`].map(t => vocab[t]);
  }
  texte(ids) { const o = []; const te = new TextEncoder(); for (const i of ids) { const k = this.mots[i]; if (!k || k.startsWith('<|')) continue; const m = k.match(/^<0x([0-9A-F]{2})>$/); if (m) o.push(parseInt(m[1], 16)); else o.push(...te.encode(k.replaceAll('▁', ' '))); } return new TextDecoder().decode(Uint8Array.from(o)).trim(); }
  /** les jetons de chaque mot, dans l'ordre */
  parMot(ids) { const M = []; for (const i of ids) { const k = this.mots[i]; if (!k || k.startsWith('<|')) continue; if (k[0] === '▁' || !M.length) M.push([]); M.at(-1).push(i); } return M; }
  async entendre(x) { // une seule écoute par morceau, réutilisée pour chaque langue essayée
    const y = Float32Array.from(x, (v, i) => v + 1e-5 * Math.sin(i * 12.9898) * Math.cos(i * 78.233)), M = mel(y, { normer: true }); if (M.n < 9) return null;
    const o = await this.enc.run({ input_features: new this.ort.Tensor('float32', M.d, [1, M.n, MEL]) }); o.word_boundary_logits?.dispose?.(); return { h: o.last_hidden_state, t: o.word_timestamp_logits, n: M.n, fin() { this.h.dispose?.(); this.t.dispose?.(); } };
  }
  /** Écrit ce qui est entendu. brouillon : les jetons d'une écoute précédente du même passage. On en propose plusieurs d'un coup et on ne garde que ceux
      que le modèle aurait écrits lui-même : le texte est le même, deux à trois fois plus vite.
      plancher : une autre lecture est déjà meilleure que ça ; dès qu'il est clair que celle-ci ne la rattrapera pas, on s'arrête (perdu). */
  async ecrire(E, langue, max = 220, brouillon = [], plancher = -1e9) {
    const ort = this.ort, vide = d => new ort.Tensor('float32', new Float32Array(0), d), V = 16384, D = brouillon, R = [], pr = [], K = this.couches, suite = ['logits', ...K.flatMap(k => [`present.${k}.decoder.key`, `present.${k}.decoder.value`])]; let c = {}, ids = this.debut(langue), s = 0, ici = 0, elan = 12, fini = false; max = Math.min(max, 12 + Math.ceil(E.n / 100 * 9));
    for (const k of K) for (const q of ['key', 'value']) { c[`past_key_values.${k}.decoder.${q}`] = vide([1, 4, 0, 128]); c[`past_key_values.${k}.encoder.${q}`] = vide([1, 8, 0, 128]); }
    while (!fini) {
      const g = D.slice(ici, ici + elan), F = [...ids, ...g], n = F.length, o = await this.dec.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(F, BigInt), [1, n]), encoder_hidden_states: E.h, ...c }, ...(pr.length ? [suite] : [])), l = o.logits.data; let bon = 0, k = 0;
      for (let j = 0; j <= g.length; j++) { // la réponse à chaque jeton : tant que le brouillon dit pareil, on avance
        const d = (n - g.length - 1 + j) * V; let m = -1e9; k = 0; for (let i = 0; i < V; i++) if (l[d + i] > m && !this.tu[i]) { m = l[d + i]; k = i; } let z = 0; for (let i = 0; i < V; i++) z += Math.exp(l[d + i] - m); const p = -Math.log(z); s += p; pr.push(p); if (k === 3 || R.length >= max) { fini = true; break; } R.push(k); if (k !== g[j]) break; bon++;
      }
      if (fini) break; if (s / Math.min(max, 1.5 * D.length + 8) < plancher) return { perdu: true }; elan = bon === g.length ? Math.min(32, elan * 2) : Math.max(8, bon + 4); const L = n - g.length + bon, passe = c['past_key_values.0.decoder.key'].dims[2] + L, c2 = {}; for (const q of K) for (const w of ['key', 'value']) { c2[`past_key_values.${q}.decoder.${w}`] = couper(ort, o[`present.${q}.decoder.${w}`], passe); const e = o[`present.${q}.encoder.${w}`]; c2[`past_key_values.${q}.encoder.${w}`] = e?.dims[2] ? e : c[`past_key_values.${q}.encoder.${w}`]; } c = c2; ids = [k]; ici = reprendre(D, ici + bon, R);
    }
    return { x: this.texte(R), p: s / pr.length, n: R.length, ids: R, pr };
  }
  /** à quel point chaque mot est sûr (0 : certain ; plus c'est bas, plus il est deviné), ou null si les mots ne se comptent pas pareil */
  suretes(r) { const M = [], n = r.x.split(/\s+/).filter(Boolean).length; r.ids.forEach((i, k) => { const m = this.mots[i]; if (!m || m.startsWith('<|')) return; if (m[0] === '▁' && (m !== '▁' || !M.length) || !M.length) M.push([]); M.at(-1).push(r.pr[k]); }); return M.length === n ? M.map(L => Math.min(...L)) : null; }
  /** un texte, en jetons du modèle qui écrit */
  jetons(x) { return x.trim().split(/\s+/).flatMap(m => this.fondre('▁' + m, this.ecrit).flatMap(c => this.id[c] !== undefined ? [this.id[c]] : [...new TextEncoder().encode(c)].map(b => this.id['<0x' + b.toString(16).toUpperCase().padStart(2, '0') + '>'])).filter(i => i !== undefined)); }
  /** ce son peut-il dire ce texte ? La somme des vraisemblances, à comparer entre deux textes pour le même son */
  async peser(E, langue, ids) {
    const ort = this.ort, vide = d => new ort.Tensor('float32', new Float32Array(0), d), V = 16384, c = {}, D = this.debut(langue), F = [...D, ...ids]; for (const k of this.couches) for (const q of ['key', 'value']) { c[`past_key_values.${k}.decoder.${q}`] = vide([1, 4, 0, 128]); c[`past_key_values.${k}.encoder.${q}`] = vide([1, 8, 0, 128]); }
    const o = await this.dec.run({ input_ids: new ort.Tensor('int64', BigInt64Array.from(F, BigInt), [1, F.length]), encoder_hidden_states: E.h, ...c }, ['logits']), l = o.logits.data; let s = 0; for (let j = 0; j <= ids.length; j++) { const d = (D.length - 1 + j) * V; let m = -1e9; for (let i = 0; i < V; i++) if (l[d + i] > m) m = l[d + i]; let z = 0; for (let i = 0; i < V; i++) z += Math.exp(l[d + i] - m); s += l[d + (ids[j] ?? 3)] - m - Math.log(z); } o.logits.dispose?.(); return s;
  }
  fondre(x, F) { const s = [...x]; for (;;) { let m = 1e9, k = -1; for (let i = 0; i + 1 < s.length; i++) { const r = F.get(s[i] + ' ' + s[i + 1]); if (r !== undefined && r < m) { m = r; k = i; } } if (k < 0) return s; s.splice(k, 2, s[k] + s[k + 1]); } }
  /** découpe un mot comme la tête d'horodatage l'a appris */
  morceaux(mot) {
    const s = this.fondre('▁' + mot, this.fus);
    const o = []; for (const c of s) { if (this.idT[c] !== undefined) o.push(this.idT[c]); else for (const b of new TextEncoder().encode(c)) { const j = this.idT['<0x' + b.toString(16).toUpperCase().padStart(2, '0') + '>']; if (j !== undefined) o.push(j); } } return o.filter(i => i !== this.vide);
  }
  /** quand chaque mot est-il dit ? [{ x: mot, a, b }] en secondes, ou null si le texte ne tient pas dans le son */
  reperes(E, texte) {
    const W = texte.split(/\s+/).filter(Boolean).map(x => ({ x, l: this.morceaux(x.normalize('NFKC').toLowerCase().replace(/ß/g, 'ss')) })).filter(w => w.l.length), L = W.flatMap(w => w.l); if (!L.length) return [];
    const D = E.t.data, V = E.t.dims[2], n = E.t.dims[1], min = L.length + L.filter((x, i) => x === L[i - 1]).length, r = n >= min ? 1 : 2; if (n * r < min) return null;
    const S = 2 * L.length + 1, T = n * r, s = new Float64Array(S).fill(-Infinity), pas = new Uint8Array(T * S); s[0] = 0;
    for (let t = 0; t < T; t++) { const o = Math.floor(t / r) * V; for (let k = S - 1; k >= 0; k--) { const e = k % 2 === 1, id = e ? L[k >> 1] : this.vide; let p = k > 0 && s[k - 1] > s[k] ? 1 : 0; if (e && k > 1 && id !== L[(k >> 1) - 1] && s[k - 2] > s[k - p]) p = 2; s[k] = s[k - p] + D[o + id]; pas[t * S + k] = p; } }
    const sp = L.map(() => [0, 0]); let k = s[S - 1] > s[S - 2] ? S - 1 : S - 2; for (let t = T - 1; t >= 0; t--) { if (k % 2) { const q = sp[k >> 1]; q[0] = t; q[1] = q[1] || t + 1; } k -= pas[t * S + k]; }
    let i = 0; const u = .08 / r; return W.map(w => { const a = sp[i][0]; i += w.l.length; return { x: w.x, a: a * u, b: sp[i - 1][1] * u }; });
  }
}
