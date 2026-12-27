// Les bruits de la soirée : parler, chanter, rire, applaudir… Modèle libre CED-tiny (Xiaomi, Apache 2.0), 527 sortes de sons.
// Il donne une note de 0 à 255 par seconde et par sorte de bruit, en écoutant deux secondes à la fois.
import { SR } from './signal.js';
const SORTES = {
  parle: [0, 1, 2, 3, 4, 5, 8, 11, 14, 15], chante: [27, 28, 30, 32, 33, 34, 36, 37, 254, 255], musique: [137],
  rires: [16, 17, 18, 19, 20, 21], bravos: [63, 66, 67], telephone: [389, 390, 391], chien: [74, 75, 78], bebe: [23], tonnerre: [286, 287], petards: [432, 433], eternue: [49], cloches: [201],
};
const CLES = Object.keys(SORTES), DUREE = 2 * SR;
export const NB = CLES.length;
/** ce que l'on écrit entre les répliques, et la note à partir de laquelle on y croit */
const DIDASCALIES = {
  rires: ['Rires.', .45], bravos: ['On applaudit.', .5], telephone: ['Un téléphone sonne.', .55], chien: ['Un chien aboie.', .65], bebe: ['Un bébé pleure.', .65],
  tonnerre: ['Le tonnerre gronde.', .65], petards: ['Des pétards éclatent.', .65], eternue: ['Quelqu’un éternue.', .55], cloches: ['Des cloches sonnent.', .65],
};
/** note les secondes de a à b ; son(i, j) donne les échantillons */
export async function sonder(ort, session, son, a, b) {
  const R = new Uint8Array((b - a) * NB); for (let s = a; s < b; s += 4) {
    const n = Math.min(4, b - s), x = new Float32Array(n * DUREE); for (let k = 0; k < n; k++) x.set(await son((s + k) * SR, (s + k) * SR + DUREE), k * DUREE);
    const o = (await session.run({ waveform: new ort.Tensor('float32', x, [n, DUREE]) })).logits.data; for (let k = 0; k < n; k++) CLES.forEach((c, j) => { let m = 0; for (const i of SORTES[c]) m = Math.max(m, o[k * 527 + i]); R[(s - a + k) * NB + j] = Math.round(m * 255); });
  } return R;
}
/** moyenne entre deux instants : ce qu'on parle, ce qu'on chante, la musique (de 0 à 1) */
export function ambiance(B, a, b) {
  let w = 0, p = 0, c = 0, m = 0; for (let s = Math.max(0, Math.floor(a) - 1); s < b && s * NB < B.length; s++) { const d = Math.min(s + 2, b) - Math.max(s, a); if (d <= 0) continue; w += d; p += d * B[s * NB]; c += d * B[s * NB + 1]; m += d * B[s * NB + 2]; }
  return w ? { p: p / w / 255, c: c / w / 255, m: m / w / 255 } : { p: 1, c: 0, m: 0 };
}
/** la musique couvre-t-elle la voix ? 2 : c'est une chanson ; 1 : quelqu'un parle peut-être dessous. musique : ce qu'on en a dit avant d'écrire (0 il n'y en avait pas, 1 il y en avait) */
export function couvert(B, a, b, musique) { if (musique === 0) return 0; const { p, c, m } = ambiance(B, a, b), oui = musique === 1; return m > (oui ? .32 : .45) && p < (oui ? .35 : .2) ? c >= .035 ? 2 : 1 : 0; }
/** les bruits qui méritent une didascalie, et la musique quand elle commence ou s'arrête */
export function didascalies(B) {
  const n = B.length / NB, R = [], der = {}, j = c => CLES.indexOf(c), M = Float32Array.from({ length: n }, (_, s) => { let t = 0, k = 0; for (let i = Math.max(0, s - 4); i <= Math.min(n - 1, s + 4); i++) { t += B[i * NB + 2]; k++; } return t / k / 255; });
  let on = false; for (let s = 0; s < n; s++) { // la musique : il faut douze secondes d'affilée pour y croire
    const v = on ? M[s] < .15 : M[s] > .5; if (!v) continue; let k = s; while (k < n && (on ? M[k] < .3 : M[k] > .35)) k++; if (k - s >= 12) { on = !on; R.push({ a: on && s < 6 ? 0 : s, x: on ? 'Musique.' : 'La musique s’arrête.' }); } s = k - 1; }
  for (const c in DIDASCALIES) { const [x, seuil] = DIDASCALIES[c], q = j(c); for (let s = 0; s < n; s++) { const v = B[s * NB + q] / 255; if (v < seuil || s + 1 < n && B[(s + 1) * NB + q] > B[s * NB + q]) continue; if (s - (der[c] ?? -99) >= 40) { R.push({ a: s + 1, x }); } der[c] = s; } }
  return R.sort((a, b) => a.a - b.a).filter((r, i, L) => !i || r.a - L[i - 1].a >= 3 || /usique/.test(r.x));
}
