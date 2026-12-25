// Petits calculs sur le son, partagés par la page et les ateliers. 16 kHz, une seule voie.
export const SR = 16000, TRAME = 320;                 // un niveau toutes les 20 ms
/** coupe les grondements sous 110 Hz, sur place ; e garde l'état d'un morceau à l'autre */
export function passeHaut(x, e = {}) {
  const w = 2 * Math.PI * 110 / SR, al = Math.sin(w) / Math.SQRT2, co = Math.cos(w), a0 = 1 + al, b0 = (1 + co) / 2 / a0, b1 = -(1 + co) / a0, a1 = -2 * co / a0, a2 = (1 - al) / a0;
  let { x1 = 0, x2 = 0, y1 = 0, y2 = 0 } = e; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b0 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } Object.assign(e, { x1, x2, y1, y2 }); return x;
}
/** niveau de chaque trame de 20 ms, en décibels */
export function niveaux(x) { const n = Math.floor(x.length / TRAME), d = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = i * TRAME; j < (i + 1) * TRAME; j++) s += x[j] * x[j]; d[i] = 10 * Math.log10(s / TRAME + 1e-12); } return d; }
/** bruit de fond : le niveau dépassé 85 % du temps */
export const fond = d => { const t = Float32Array.from(d).filter(v => v > -110).sort(); return t.length ? t[Math.floor(t.length * .15)] : -80; };
/** remonte les voix lointaines et calme celles qui saturent. Le son d'origine n'est pas modifié. */
export function eclaircir(source, bruit) {
  const x = passeHaut(Float32Array.from(source)), d = niveaux(x), n = d.length; if (!n) return x; const g = new Float32Array(n), G = new Float32Array(n + 1), P = Array.from({ length: 15 }, (_, k) => .5 - .5 * Math.cos(2 * Math.PI * (k + 1) / 16)), S = P.reduce((a, b) => a + b);
  for (let i = 0; i < n; i++) { let m = -120; for (let j = Math.max(0, i - 12); j <= Math.min(n - 1, i + 12); j++) m = Math.max(m, d[j]); g[i] = Math.min(24, Math.max(-18, -20 - m)) * Math.min(1, Math.max(0, (m - bruit - 4) / 6)); }
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < 15; k++) s += g[Math.min(n - 1, Math.max(0, i + k - 7))] * P[k]; G[i] = s / S; } G[n] = G[n - 1];
  for (let i = 0; i < x.length; i++) { const f = i / TRAME - .5, k = Math.max(0, Math.min(n - 1, Math.floor(f))), q = Math.min(1, Math.max(0, f - k)); x[i] = Math.tanh(x[i] * 10 ** ((G[k] * (1 - q) + G[k + 1] * q) / 20) * 1.1); }
  return x;
}
export const enEntiers = x => { const p = new Int16Array(x.length); for (let i = 0; i < x.length; i++) p[i] = Math.max(-1, Math.min(1, x[i])) * 32767; return p; };
export const enReels = p => { const x = new Float32Array(p.length); for (let i = 0; i < p.length; i++) x[i] = p[i] / 32767; return x; };
/** un fichier WAV à partir de morceaux de 16 bits */
export function wav(morceaux) {
  const n = morceaux.reduce((s, m) => s + m.length, 0) * 2, v = new DataView(new ArrayBuffer(44)), t = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  t(0, 'RIFF'); v.setUint32(4, 36 + n, true); t(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, SR, true); v.setUint32(28, SR * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); t(36, 'data'); v.setUint32(40, n, true); return new Blob([v, ...morceaux], { type: 'audio/wav' });
}
/** l'enregistrement entier, lu par petits morceaux ; clair : voix lointaines remontées d'après le bruit de fond du moment */
export class Source {
  /** son(a, b) rend des échantillons ; bruits : le fond toutes les 10 s ; n : longueur en échantillons */
  constructor(son, bruits, n) { this.son = son; this.bruits = bruits; this.n = n; }
  bruit(t) { return this.bruits[Math.max(0, Math.min(this.bruits.length - 1, Math.floor(t / 10)))]; }
  async morceau(i, j, clair) { if (!clair) return this.son(i, j); const m = 9600, x = await this.son(i - m, j + m); return eclaircir(x, this.bruit((i + j) / 2 / SR)).subarray(m, m + j - i); }
  /** de a à b, en secondes */
  extrait(a, b, clair) { return this.morceau(Math.max(0, Math.round(a * SR)), Math.min(this.n, Math.round(b * SR)), clair); }
}
