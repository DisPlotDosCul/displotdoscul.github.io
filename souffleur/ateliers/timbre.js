// Le portrait d'une voix, tiré de l'enregistrement : sur quelles notes elle parle, comment ses harmoniques se répartissent, si elle est douce ou perçante.
// Rien n'est appris ni envoyé : ce sont des mesures simples, faites sur l'appareil.
const SR = 16000, PAS = 160, N = 1024, LO = 60, HI = 520;
const FEN = Float32Array.from({ length: N }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (N - 1)));
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let t = 2; t <= n; t *= 2) { const a = -2 * Math.PI / t, m = t / 2; for (let j = 0; j < m; j++) { const c = Math.cos(a * j), s = Math.sin(a * j); for (let i = j; i < n; i += t) { const x = re[i + m] * c - im[i + m] * s, y = re[i + m] * s + im[i + m] * c; re[i + m] = re[i] - x; im[i + m] = im[i] - y; re[i] += x; im[i] += y; } } } }
/** la hauteur à chaque centième de seconde (0 : pas de voix), et la netteté de la vibration (0 à 1). Méthode YIN. */
export function hauteurs(x) {
  const L = 400, tMax = Math.ceil(SR / LO), tMin = Math.floor(SR / HI), T = Math.max(0, Math.floor((x.length - L - tMax) / PAS)), F = new Float32Array(T), C = new Float32Array(T), d = new Float32Array(tMax + 2);
  let fort = 0; const E = new Float32Array(T); for (let t = 0; t < T; t++) { let e = 0; for (let j = 0; j < L; j += 2) e += x[t * PAS + j] ** 2; E[t] = e; } const tri = [...E].sort((a, b) => a - b); fort = tri[Math.floor(T * .9)] || 0;
  for (let t = 0; t < T; t++) {
    if (E[t] < fort * .01 || E[t] < 1e-7) continue; const o = t * PAS; let s = 0, m = -1; d[0] = 1; for (let k = 1; k <= tMax + 1; k++) { let v = 0; for (let j = 0; j < L; j += 2) { const u = x[o + j] - x[o + j + k]; v += u * u; } s += v; d[k] = s ? v * k / s : 1; }
    for (let k = tMin; k <= tMax; k++) if (d[k] < .16) { while (k < tMax && d[k + 1] < d[k]) k++; m = k; break; } if (m < 0) continue; const a = d[m - 1], b = d[m], c = d[m + 1], p = a - 2 * b + c; F[t] = SR / (m + (p ? clamp((a - c) / (2 * p), -1, 1) : 0)); C[t] = 1 - b;
  }
  // un saut d'octave isolé n'est pas une note
  const V = [...F].filter(Boolean).sort((a, b) => a - b), med = V[V.length >> 1] || 0; for (let t = 0; t < T; t++) if (F[t]) { if (F[t] > med * 2.4 || F[t] < med / 2.1) F[t] = 0; else if (!(F[t - 1] || F[t + 1])) F[t] = 0; } return { F, C, E };
}
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), quantile = (L, p) => L[clamp(Math.floor(L.length * p), 0, L.length - 1)], midi = f => 69 + 12 * Math.log2(f / 440);
/** Accumule des extraits où la personne parle seule, puis rend son portrait. lettres : combien de lettres sont dites dans l'extrait. */
export class Portrait {
  constructor() { this.f = []; this.H = Array.from({ length: 12 }, () => []); this.n = 0; this.bas = 0; this.haut = 0; this.net = []; this.niv = []; this.s = 0; this.lettres = 0; }
  ajouter(x, lettres = 0) {
    const { F, C, E } = hauteurs(x), re = new Float32Array(N), im = new Float32Array(N); let vu = 0;
    for (let t = 0; t < F.length; t++) {
      if (!F[t]) continue; vu++; this.f.push(F[t]); this.net.push(C[t]); this.niv.push(10 * Math.log10(E[t] / 200 + 1e-10)); if (t % 3) continue;
      const o = t * PAS - (N - 400 >> 1); for (let i = 0; i < N; i++) { re[i] = (x[o + i] || 0) * FEN[i]; im[i] = 0; } fft(re, im); const p = k => re[k] * re[k] + im[k] * im[k], db = [];
      for (let h = 1; h <= 12; h++) { const c = F[t] * h * N / SR; if (c > N / 2 - 3) break; let m = 1e-12; for (let k = Math.max(1, Math.floor(c - 1.2)); k <= Math.ceil(c + 1.2); k++) m = Math.max(m, p(k)); db.push(10 * Math.log10(m)); }
      const ref = Math.max(...db); db.forEach((v, h) => this.H[h].push(v - ref)); for (let k = 6; k < 64; k++) this.bas += p(k); for (let k = 128; k < 320; k++) this.haut += p(k); this.n++;
    }
    let a = -1, b = 0; for (let t = 0; t < E.length; t++) if (F[t]) { if (a < 0) a = t; b = t; } if (a >= 0) { this.s += (b - a + 1) * .01; this.lettres += lettres; } return vu;
  }
  /** null s'il n'y a pas assez de voix pour en dire quelque chose */
  fini() {
    if (this.f.length < 120) return null; const f = this.f.slice().sort((a, b) => a - b), M = f.map(midi), notes = {}; for (const m of M) { const k = Math.round(m); notes[k] = (notes[k] || 0) + 1; } const tot = M.length, net = this.net.slice().sort((a, b) => a - b), c = clamp(quantile(net, .5), 0, .9995), niv = this.niv.slice().sort((a, b) => a - b);
    return { hz: +quantile(f, .5).toFixed(1), bas: +quantile(f, .08).toFixed(1), haut: +quantile(f, .92).toFixed(1), notes: Object.fromEntries(Object.entries(notes).map(([k, n]) => [k, +(n / tot).toFixed(4)])), harmoniques: this.H.filter(h => h.length > this.n * .3).map(h => +(h.reduce((s, v) => s + v, 0) / h.length).toFixed(1)), eclat: +(10 * Math.log10((this.haut + 1e-9) / (this.bas + 1e-9))).toFixed(1), nettete: +(10 * Math.log10(c / (1 - c))).toFixed(1), relief: +(quantile(niv, .9) - quantile(niv, .15)).toFixed(1), melodie: +(12 * Math.log2(quantile(f, .92) / quantile(f, .08))).toFixed(1), debit: this.lettres && this.s ? +(this.lettres / this.s).toFixed(1) : null, secondes: Math.round(tot / 100) };
  }
}
