// L'oreille fine : une seconde empreinte de voix (ReDimNet2+), bien plus sûre quand on joue, qu'on est loin ou qu'il y a du bruit, mais lente.
// Elle ne sert donc qu'à quelques moments de chaque voix. Ses poids voyagent en 8 bits et reprennent leur forme ici (voir docs/souffleur/fine.py).
import * as reserve from './reserve.js';
const ici = async f => { const r = await fetch(new URL('../oreille/' + f, import.meta.url)); if (!r.ok) throw Error('reseau'); return new Uint8Array(await r.arrayBuffer()); }, juste = async (u, h) => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256', u)))) === h;
export async function oreilleFine(ort) {
  const plan = JSON.parse(new TextDecoder().decode(await ici('fine.json'))); let q = await reserve.octets('fine.bin').catch(() => null);
  if (!q || !await juste(q, plan.h)) { q = await ici('fine.bin'); if (!await juste(q, plan.h)) throw Error('fine'); await reserve.ecrire('fine.bin', q).catch(() => 0); }
  const E = new Float32Array(q.buffer.slice(q.byteOffset, q.byteOffset + plan.echelles)), W = new Int8Array(q.buffer, q.byteOffset + plan.echelles), F = new Float32Array(plan.octets / 4); let e = 0, w = 0;
  for (const [o, n, c] of plan.t) { const l = n / c; let k = o / 4; for (let i = 0; i < c; i++) { const s = E[e++]; for (let j = 0; j < l; j++) F[k++] = W[w++] * s; } }
  const s = await ort.InferenceSession.create(await ici('fine.onnx'), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3, externalData: [{ path: 'fine.data', data: new Uint8Array(F.buffer) }] });
  return { s, /** 192 nombres, comparables par simple produit */ async marquer(x) {
    let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v)); const n = Math.max(16000, x.length), y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = x[i % x.length] / m;
    const r = await s.run({ waveform: new ort.Tensor('float32', y, [1, n]) }), v = r.embeddings.data, k = 1 / Math.hypot(...v); return Number.isFinite(k) ? Float32Array.from(v, a => a * k) : null; } };
}
