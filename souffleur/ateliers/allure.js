// Dire une phrase comme elle a été dite. Le comédien donne sa voix ; la vraie phrase donne le rythme, les silences, la mélodie et la force.
// 1. on aligne les deux sons, instant par instant ; 2. on relève la hauteur et la force de la vraie phrase ; 3. on les pose sur la voix du comédien,
// période par période (méthode PSOLA), dans des limites où elle reste naturelle. Rien de la vraie voix ne s'entend : seulement sa façon de dire.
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
/** pose rythme, hauteur et force sur x : temps(s de sortie) → s d'entrée ; ecart(i) demi-tons et force(i) en décibels, par centième de l'entrée */
function poser(x, sr, F, carte, ecart, gain, duree) {
  const n = x.length, N = Math.round(duree * sr), y = new Float32Array(N + sr * .06 | 0), p = new Float32Array(y.length), marques = [], voise = []; let i = 0; const f0 = s => F[clamp(Math.round(s / sr * 100), 0, F.length - 1)];
  while (i < n) { const f = f0(i); if (f) { const T = sr / f, a = Math.max(0, Math.round(i - T * .3)), b = Math.min(n - 1, Math.round(i + T * .3)); let m = -1e9, k = i; for (let j = a; j <= b; j++) { const v = Math.abs(x[j]) + (marques.length && voise.at(-1) ? -.3 * Math.abs(x[j]) * Math.abs(j - i) / T : 0); if (v > m) { m = v; k = j; } } marques.push(k); voise.push(T); i = Math.max(k, marques.at(-2) ?? 0) + T; } else { marques.push(Math.round(i)); voise.push(0); i += sr * .006; } }
  let o = 0, g = 0, avant = -1; while (o < N) {
    const c = carte(o / sr); if (c < 0) { o += sr * .004; continue; } /* un silence ajouté */ const s = c * sr; while (g + 1 < marques.length && Math.abs(marques[g + 1] - s) <= Math.abs(marques[g] - s)) g++; while (g > 0 && Math.abs(marques[g - 1] - s) < Math.abs(marques[g] - s)) g--;
    const T = voise[g], e = clamp(Math.round(c * 100), 0, ecart.length - 1), w = Math.round(T || sr * .006), pas = T ? T / 2 ** (ecart[e] / 12) : w, a = 10 ** (gain[e] / 20), retour = !T && g === avant; // un souffle répété est retourné, sinon il bourdonne
    for (let j = -w; j <= w; j++) { const k = marques[g] + (retour ? -j : j), q = Math.round(o) + j; if (k < 0 || k >= n || q < 0 || q >= y.length) continue; const h = .5 + .5 * Math.cos(Math.PI * j / w); y[q] += x[k] * h * a; p[q] += h; } avant = g; o += pas;
  }
  for (let j = 0; j < y.length; j++) if (p[j] > .6) y[j] /= p[j]; else if (p[j] > .05) y[j] /= .6; return y.subarray(0, Math.min(y.length, N + sr * .02 | 0));
}
/** x : la voix du comédien (sr) ; R : relever(la vraie phrase) ou null.
    o : { note : hauteur habituelle de la vraie voix en hertz ; niveau : sa force habituelle en décibels ; vite : vitesse voulue ; lettres ; suivre : 0 à 1 } */
export function dansSonAllure(x, sr, R, o = {}) {
  const x16 = vers16(x, sr), A = relever(x16), vite = o.vite || 1; if (!A) return { y: x, suivi: 0 }; const n = A.n; let suivi = o.suivre ?? 1, V = null; if (R && R.n >= 12 && R.n < 3000) { V = aligner(A, R); if (V.cout > 1.6) suivi *= clamp((1.9 - V.cout) / .3, 0, 1); } else suivi = 0;
  // le rythme : la vraie phrase accélère, traîne, s'arrête ; on la suit, sans jamais avaler un mot
  const vitesse = new Float32Array(n).fill(1), pause = new Float32Array(n), dure = A.dit.reduce((s, v) => s + v, 0) / 100, lettres = o.lettres || dure * 13.5;
  if (suivi > .05) {
    const J = lisser(V.B, 4), pas = 9; for (let t = 0; t < n; t++) { const a = Math.max(0, t - pas), b = Math.min(n - 1, t + pas); vitesse[t] = clamp((J[b] - J[a]) / (b - a), .45, 2.2); }
    const tot = J[n - 1] - J[0] + 1, vrai = R.dit.reduce((s, v) => s + v, 0) / 100, juste = clamp(vrai, lettres / 17.5, lettres / 8.5) / Math.max(.1, dure); /* de 8,5 à 17,5 lettres par seconde : au-delà, on ne comprend plus */ let m = 0, p = 0; for (let t = 0; t < n; t++) if (A.dit[t]) { m += vitesse[t]; p++; } m = m / Math.max(1, p) || 1; void tot;
    for (let t = 0; t < n; t++) vitesse[t] = clamp(1 + (juste * clamp(vitesse[t] / m, .6, 1.6) - 1) * suivi, .62, 1.75);
    for (let j = 0; j < R.n;) { if (R.dit[j]) { j++; continue; } const d = j; while (j < R.n && !R.dit[j]) j++; const l = (j - d) / 100; if (d < 5 || j > R.n - 5 || l < .18) continue; let t = 0; while (t < n - 1 && V.B[t] < (d + j) / 2) t++; for (let k = Math.max(0, t - 12), e = 1e9, q = t; k <= Math.min(n - 1, t + 12); k++) { if (A.E[k] < e) { e = A.E[k]; q = k; } if (k === Math.min(n - 1, t + 12)) t = q; } let vide = 0; for (let k = Math.max(0, t - 15); k < Math.min(n, t + 15); k++) if (!A.dit[k]) vide += .01; const manque = Math.min(.75, l) - vide; if (manque > .06 && A.E[t] < A.haut - 9) pause[t] = Math.max(pause[t], manque * suivi); }
  }
  const lente = lisser(vitesse, 5), T = [0]; for (let t = 0; t < n; t++) T.push(T[t] + (.01 * lente[t] + pause[t]) / vite); const duree = T[n]; let k = 0; const carte = s => { while (k + 1 < n && T[k + 1] <= s) k++; while (k > 0 && T[k] > s) k--; const u = s - T[k], d = .01 * lente[k] / vite; return u > d ? -1 : (k + u / d) * .01; };
  // la mélodie et la force
  const V0 = A.F.filter(Boolean), mA = V0.length ? centile(V0, .5) : 0, ecart = new Float32Array(n), gain = new Float32Array(n), a = mA && melodie(A.F, mA), b = suivi > .05 && o.note ? melodie(R.F, o.note) : null, mel2 = a && b;
  if (mel2) for (let t = 0; t < n; t++) { const j = clamp(Math.round(V.B[t]), 0, R.n - 1); ecart[t] = clamp((clamp(b[j], -8, 10) * .92 - a[t]) * suivi, -7, 7); }
  if (suivi > .05) { const eb = lisser(R.E.map(e => clamp(e - R.haut, -24, 3)), 4), ea = lisser(A.E.map(e => clamp(e - A.haut, -24, 3)), 4), total = o.niveau != null ? clamp((R.haut - o.niveau) * .7, -6, 6) : 0; for (let t = 0; t < n; t++) gain[t] = total + (A.dit[t] ? clamp((eb[clamp(Math.round(V.B[t]), 0, R.n - 1)] - ea[t]) * .5 * suivi, -7, 6) : 0); }
  const y = poser(x, sr, A.F, carte, lisser(ecart, 3), lisser(gain, 4), duree); let mx = .01; for (const v of y) mx = Math.max(mx, Math.abs(v)); if (mx > .97) for (let i = 0; i < y.length; i++) y[i] *= .97 / mx; return { y, suivi, cout: V?.cout, duree };
}
