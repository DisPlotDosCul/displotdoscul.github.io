// Dire une phrase un peu comme elle a été dite. Le comédien donne sa voix et ses silences sont ceux de la vraie phrase ; ici, sa mélodie s’en approche.
// 1. on aligne les deux sons, instant par instant ; 2. on relève la hauteur de la vraie phrase ; 3. on plie celle du comédien vers elle, de 3 demi-tons au plus :
// au-delà, la voix devient robotique (mesures : docs/souffleur/VOIX.md). Rien de la vraie voix ne s’entend : seulement sa façon de monter et de descendre.
import { mel, SR } from './ecoute.js';
import { hauteurs } from './timbre.js';
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), MEL = 128, NC = 13, NB = 32;
const COS = Float32Array.from({ length: NC * NB }, (_, i) => Math.cos(Math.PI * Math.floor(i / NB) * (i % NB + .5) / NB));
export function vers16(x, sr) { const k = sr / SR, n = Math.floor(x.length / k), y = new Float32Array(n), w = Math.max(1, k); for (let i = 0; i < n; i++) { const c = i * k; let s = 0, p = 0; for (let j = Math.max(0, Math.ceil(c - w)); j <= c + w && j < x.length; j++) { const g = 1 - Math.abs(j - c) / (w + 1e-9); s += x[j] * g; p += g; } y[i] = p ? s / p : 0; } return y; }
const lisser = (x, r, bon = () => true) => { const y = new Float32Array(x.length); for (let i = 0; i < x.length; i++) { let s = 0, p = 0; for (let j = Math.max(0, i - r); j <= Math.min(x.length - 1, i + r); j++) if (bon(x[j])) { const g = r + 1 - Math.abs(i - j); s += x[j] * g; p += g; } y[i] = p ? s / p : x[i]; } return y; };
const centile = (L, p) => { const t = Float32Array.from(L).sort(); return t.length ? t[clamp(Math.floor(t.length * p), 0, t.length - 1)] : 0; };
/** ce qu'on sait d'un son à 16 kHz, centième par centième : timbre (sans la personne ni le micro), force, hauteur */
export function relever(x) {
  const M = mel(x), n = M.n, C = new Float32Array(n * NC), E = new Float32Array(n); if (n < 8) return null;
  for (let t = 0; t < n; t++) { const b = new Float32Array(NB); for (let m = 0; m < MEL; m++) b[m >> 2] += M.d[t * MEL + m] / 4; for (let c = 0; c < NC; c++) { let s = 0; for (let k = 0; k < NB; k++) s += b[k] * COS[c * NB + k]; C[t * NC + c] = s / NB; } let e = 0; const a = t * 160, z = Math.min(x.length, a + 320); for (let i = Math.max(0, a - 160); i < z; i++) e += x[i] * x[i]; E[t] = 10 * Math.log10(e / 320 + 1e-10); }
  const haut = centile(E, .92), bas = Math.max(centile(E, .06), haut - 45), dit = Uint8Array.from(E, e => e > Math.max(haut - 26, bas + 6)); // là où ça parle
  for (let c = 0; c < NC; c++) { let s = 0, q = 0, p = 0; for (let t = 0; t < n; t++) if (dit[t]) { const v = C[t * NC + c]; s += v; q += v * v; p++; } const m = p ? s / p : 0, e = Math.sqrt(Math.max(1e-4, q / Math.max(1, p) - m * m)); for (let t = 0; t < n; t++) C[t * NC + c] = clamp((C[t * NC + c] - m) / e, -3, 3); }
  const H = hauteurs(x), F = new Float32Array(n); F.set(H.F.subarray(0, n)); return { n, C, E, F, dit, haut, bas };
}
/** le chemin qui fait correspondre chaque instant du comédien (A) à un instant de la vraie phrase (B). Rend { B: instant pour chaque instant de A, cout } */
function aligner(A, B) {
  const n = A.n, m = B.n, D = new Float32Array((n + 1) * (m + 1)).fill(1e9), Q = new Uint8Array((n + 1) * (m + 1)), W = m + 1, d = (i, j) => { let s = 0; for (let c = 1; c < NC; c++) { const v = A.C[i * NC + c] - B.C[j * NC + c]; s += v * v; } const e = clamp((A.E[i] - A.haut) / 12, -3, 0) - clamp((B.E[j] - B.haut) / 12, -3, 0); return Math.sqrt(s / (NC - 1)) + Math.abs(e) * .6 + (A.dit[i] !== B.dit[j] ? .5 : 0); };
  D[0] = 0; const large = Math.max(60, Math.abs(n - m) + 40, m * .35); for (let i = 1; i <= n; i++) { const c = i / n * m; for (let j = Math.max(1, Math.floor(c - large)); j <= Math.min(m, Math.ceil(c + large)); j++) { const v = d(i - 1, j - 1), a = D[(i - 1) * W + j - 1], b = D[(i - 1) * W + j] + .12, e = D[i * W + j - 1] + .12; let k = 0, p = a; if (b < p) { p = b; k = 1; } if (e < p) { p = e; k = 2; } D[i * W + j] = p + v; Q[i * W + j] = k; } }
  const s = new Float32Array(n), q = new Uint16Array(n); let i = n, j = m, long = 0; while (i > 0 && j > 0) { s[i - 1] += j - 1; q[i - 1]++; long++; const k = Q[i * W + j]; if (k !== 2) i--; if (k !== 1) j--; } for (let t = 0; t < n; t++) s[t] = q[t] ? s[t] / q[t] : t ? s[t - 1] : 0; return { B: s, cout: D[n * W + m] / Math.max(1, long) };
}
/** la mélodie, en demi-tons autour de la note habituelle, sans trou */
function melodie(F, ref) { const n = F.length, y = new Float32Array(n).fill(NaN); let vu = 0; for (let t = 0; t < n; t++) if (F[t]) { y[t] = clamp(12 * Math.log2(F[t] / ref), -14, 14); vu++; } if (vu < 6) return null; let p = -1; for (let t = 0; t < n; t++) if (!Number.isNaN(y[t])) { for (let k = p + 1; k < t; k++) y[k] = p < 0 ? y[t] : y[p] + (y[t] - y[p]) * (k - p) / (t - p); p = t; } for (let k = p + 1; k < n; k++) y[k] = y[p]; const z = Float32Array.from(y); for (let t = 2; t < n - 2; t++) z[t] = [y[t - 2], y[t - 1], y[t], y[t + 1], y[t + 2]].sort((a, b) => a - b)[2]; return lisser(z, 3); }
/** Plier la mélodie sans abîmer la voix : le temps ne bouge pas, les souffles et les consonnes sont recopiés tels quels, et chaque période chantée est prise d'un sommet à l'autre, là où deux périodes se ressemblent le plus.
    ecart : demi-tons, centième par centième. Sans écart, le son ressort identique. */
export function plier(x, sr, F, ecart) {
  const n = x.length, y = Float32Array.from(x), pas = sr / 100, f = i => F[clamp(Math.round(i / pas), 0, F.length - 1)], e = i => ecart[clamp(Math.round(i / pas), 0, ecart.length - 1)], dem = Math.max(1, Math.round(sr / 16000));
  for (let t = 0; t < F.length;) {
    if (!F[t]) { t++; continue; } const d = t; while (t < F.length && (F[t] || F[t + 1] || F[t + 2])) t++; if (t - d < 5) continue; let mx = 0; for (let k = d; k < t; k++) mx = Math.max(mx, Math.abs(ecart[k] || 0)); if (mx < .2) continue;
    const a = Math.round(d * pas), z = Math.min(n - 1, Math.round(t * pas)), T0 = sr / (f(a) || F[d]); let m = a, v = 0; for (let i = a; i < Math.min(z, a + T0 * 1.2); i++) if (Math.abs(x[i]) > v) { v = Math.abs(x[i]); m = i; } const M = [m];
    for (;;) { const T = sr / (f(m) || f(m + T0) || sr / T0), w = Math.round(T * .6), de = Math.round(T * .78), jusque = Math.round(T * 1.28); if (m + jusque + w >= z) break; let mieux = -9, L = Math.round(T); const voir = (l, s) => { let ab = 0, aa = 1e-9, bb = 1e-9; for (let i = -w; i <= w; i += s) { const u = x[m + i] || 0, q = x[m + l + i] || 0; ab += u * q; aa += u * u; bb += q * q; } return ab / Math.sqrt(aa * bb) - .12 * Math.abs(l - T) / T; }; for (let l = de; l <= jusque; l += dem) { const c = voir(l, dem * 2); if (c > mieux) { mieux = c; L = l; } } if (dem > 1) { const c0 = L; mieux = -9; for (let l = c0 - dem; l <= c0 + dem; l++) { const c = voir(l, dem); if (c > mieux) { mieux = c; L = l; } } } m += L; M.push(m); }
    if (M.length < 4) continue; const K = M.length - 1, fin = M[K], S = new Float32Array(fin - M[0] + 2), W = new Float32Array(S.length), o0 = M[0]; let o = M[0], g = 0;
    while (o <= fin + 1) { while (g < K && Math.abs(M[g + 1] - o) < Math.abs(M[g] - o)) g++; const G = g ? M[g] - M[g - 1] : M[1] - M[0], D = g < K ? M[g + 1] - M[g] : G, c = Math.round(o); for (let i = -G; i <= D; i++) { const q = c + i - o0, h = .5 + .5 * Math.cos(Math.PI * i / (i < 0 ? G : D)); if (q < 0 || q >= S.length) continue; S[q] += (x[M[g] + i] || 0) * h; W[q] += h; } o += (g < K ? D : G) / 2 ** (e(o) / 12); }
    const bord = Math.min(Math.round(T0), S.length >> 2); for (let q = 0; q < S.length; q++) { const s = S[q] / Math.max(.55, W[q]), k = Math.min(1, q / bord, (S.length - 1 - q) / bord); y[o0 + q] = s * k + x[o0 + q] * (1 - k); }
  } return y;
}
/** à quel point une prise du comédien monte et descend comme la vraie phrase : de -1 à 1. Sert à garder la meilleure de plusieurs prises, sans toucher au son. */
export function accord(x16, R, note) {
  const A = relever(x16); if (!A || !R || R.n < 12 || R.n > 3000) return null; const V0 = A.F.filter(Boolean); if (V0.length < 8) return null; const a = melodie(A.F, centile(V0, .5)), b = melodie(R.F, note || centile(R.F.filter(Boolean), .5)); if (!a || !b) return null; const V = aligner(A, R); let n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
  for (let t = 0; t < A.n; t++) { const j = clamp(Math.round(V.B[t]), 0, R.n - 1); if (!A.F[t] || !A.dit[t]) continue; const u = a[t], v = b[j]; n++; sa += u; sb += v; aa += u * u; bb += v * v; ab += u * v; } if (n < 8) return null; const c = (ab - sa * sb / n) / Math.sqrt(Math.max(1e-6, (aa - sa * sa / n) * (bb - sb * sb / n))); /* la forme d'abord, l'ampleur ensuite */ const ea = Math.sqrt(Math.max(.01, aa / n - (sa / n) ** 2)), eb = Math.sqrt(Math.max(.01, bb / n - (sb / n) ** 2)); return { c, note: c - .15 * Math.abs(Math.log2(ea / eb)), cout: V.cout };
}
/** La voix du comédien prend un peu de la mélodie de la vraie phrase. x : sa voix (sr) ; R : relever(la vraie phrase) ou null.
    o : { note : hauteur habituelle de la vraie voix en hertz ; suivre : 0 à 1 ; max : l'écart permis, en demi-tons } */
export function dansSonAllure(x, sr, R, o = {}) {
  const A = relever(vers16(x, sr)); if (!A || !R || R.n < 12 || R.n >= 3000) return { y: x, suivi: 0 }; const n = A.n, V = aligner(A, R); let suivi = o.suivre ?? .6; if (V.cout > 1.6) suivi *= clamp((1.9 - V.cout) / .3, 0, 1); if (suivi < .05) return { y: x, suivi: 0, cout: V.cout };
  const max = o.max || 3, voisees = A.F.filter(Boolean), a = voisees.length ? melodie(A.F, centile(voisees, .5)) : null, b = o.note ? melodie(R.F, o.note) : null, vers = t => clamp(Math.round(V.B[t]), 0, R.n - 1), ecart = new Float32Array(n), gain = new Float32Array(n);
  if (a && b) for (let t = 0; t < n; t++) ecart[t] = clamp((clamp(b[vers(t)], -8, 10) * .92 - a[t]) * suivi, -max, max);
  const eb = lisser(R.E.map(e => clamp(e - R.haut, -24, 3)), 4), ea = lisser(A.E.map(e => clamp(e - A.haut, -24, 3)), 4); for (let t = 0; t < n; t++) gain[t] = A.dit[t] ? clamp((eb[vers(t)] - ea[t]) * .5 * suivi, -3, 2) : 0;
  const y = plier(x, sr, A.F, lisser(ecart, 8)), pas = sr / 100, g = lisser(gain, 9); for (let i = 0; i < y.length; i++) { const p = i / pas, k = Math.min(n - 1, Math.floor(p)), q = Math.min(n - 1, k + 1); y[i] *= 10 ** ((g[k] + (g[q] - g[k]) * (p - k)) / 20); } return { y, suivi, cout: V.cout };
}
