// L'oreille fine : une seconde empreinte de voix (ReDimNet2+), bien plus sûre quand on joue, qu'on est loin ou qu'il y a du bruit, mais lente.
// Elle ne sert donc qu'à quelques moments de chaque voix. Ses poids voyagent en 8 bits et reprennent leur forme ici (voir docs/souffleur/fine.py).
import { corps, deplier, monter, plan } from './poids.js';
export async function oreilleFine(ort) {
  const p = await plan('fine'), C = await corps('fine', p.h), s = await monter(ort, 'fine.onnx', 'fine.data', deplier(C, { octets: p.octets, e: p.echelles, q: C.length - p.echelles, t: p.t }));
  return { s, /** 192 nombres, comparables par simple produit */ async marquer(x) {
    let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); const n = Math.max(16000, x.length), y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = x[i % x.length] / m;
    const r = await s.run({ waveform: new ort.Tensor('float32', y, [1, n]) }), v = r.embeddings.data, k = 1 / Math.hypot(...v); return Number.isFinite(k) ? Float32Array.from(v, a => a * k) : null; } };
}
