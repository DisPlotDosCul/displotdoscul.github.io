// Deux personnes parlent en même temps : ce modèle garde la voix qu'on lui montre et enlève l'autre (VoxLock, licence Apache 2.0).
// Il lui faut trois secondes où la personne parle seule. Voir les mesures dans docs/souffleur/VEILLE.md.
import { corps, deplier, monter, plan } from './poids.js';
const PAS = 128, FEN = 512, BLOC = 64, ECH = 48000, W2 = Float32Array.from({ length: FEN }, (_, i) => (.5 - .5 * Math.cos(2 * Math.PI * i / FEN)) ** 2);
export class Isoleur {
  /** ecoute : le modèle qui apprend la voix à garder ; tri : celui qui la sépare du reste */
  constructor(ort, ecoute, tri) { Object.assign(this, { ort, ecoute, tri }); }
  t(x, d) { return new this.ort.Tensor('float32', x, d); }
  /** apprendre(x) : ce qu'il faut savoir d'une voix, une fois pour toutes. x : au moins trois secondes à 16 kHz */
  async apprendre(x) { const y = new Float32Array(ECH); for (let i = 0; i < ECH; i++) y[i] = x[i % x.length]; const r = await this.ecoute.run({ enroll: this.t(y, [1, ECH]) }); return { enroll_n: r.enroll_n, k: r.k, v: r.v }; }
  /** le même passage, avec cette voix seulement */
  async garder(x, voix) {
    const n = x.length, y = new Float32Array(n + 2 * 256); y.set(x, 256); for (let i = 0; i < 256; i++) { y[i] = x[Math.min(n - 1, 256 - i)]; y[n + 256 + i] = x[Math.max(0, n - 2 - i)]; }
    const K = 1 + Math.floor((y.length - FEN) / PAS), o = new Float32Array(y.length + FEN), w = new Float32Array(o.length); let h = this.t(new Float32Array(6 * 32 * 256), [6, 32, 256]), c = this.t(new Float32Array(6 * 32 * 256), [6, 32, 256]);
    for (let a = 0; a < K; a += BLOC) { const k = Math.min(BLOC, K - a), r = await this.tri.run({ wav: this.t(y.slice(a * PAS, (a + k) * PAS + FEN - PAS), [1, k * PAS + FEN - PAS]), ...voix, h, c }), f = r.frames.data; for (let i = 0; i < k; i++) for (let j = 0, d = (a + i) * PAS; j < FEN; j++) { o[d + j] += f[i * FEN + j]; w[d + j] += W2[j]; } h = r.h_out; c = r.c_out; }
    const s = new Float32Array(n); for (let i = 0; i < n; i++) s[i] = o[i + 256] / Math.max(1e-3, w[i + 256]); return s;
  }
}
/** installe et ouvre le modèle : 28 Mo la première fois, puis plus rien à télécharger */
export async function isoleur(ort) { const p = await plan('duo'), C = await corps('duo', p.h); return new Isoleur(ort, await monter(ort, 'duo-ecoute.onnx', 'ecoute.data', deplier(C, p.ecoute)), await monter(ort, 'duo-tri.onnx', 'tri.data', deplier(C, p.tri))); }
