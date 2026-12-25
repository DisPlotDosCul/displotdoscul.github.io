// Les voix naturelles de lecture : modèle libre Supertonic 3 (OpenRAIL-M). Tout se fabrique sur l'appareil.
import * as ort from '../moteur/ort.wasm.min.mjs';
import * as reserve from './reserve.js';
ort.env.wasm.wasmPaths = new URL('../moteur/', import.meta.url).href; ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)) : 1; ort.env.logLevel = 'error';
const S = {}, styles = {}; let cfg, ix, file = Promise.resolve(); const T = (a, d) => new ort.Tensor('float32', a, d);
async function preparer() { for (const [k, n] of [['duree', 'tts-duree.onnx'], ['texte', 'tts-texte.onnx'], ['son', 'tts-son.onnx'], ['voix', 'tts-voix.onnx']]) S[k] = await ort.InferenceSession.create(await reserve.octets(n), { executionProviders: ['wasm'] }); cfg = await reserve.json('tts.json'); ix = await reserve.json('tts-lettres.json'); }
async function style(v) { if (!styles[v]) { const s = await reserve.json(`tts-${v}.json`); styles[v] = { dp: T(Float32Array.from(s.style_dp.data.flat(9)), s.style_dp.dims), ttl: T(Float32Array.from(s.style_ttl.data.flat(9)), s.style_ttl.dims) }; } return styles[v]; }
async function dire(m) {
  let s = m.txt.normalize('NFKD').replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/\s+([.!?;:,])/g, '$1').trim(); if (!/[.!?;:,'"]$/.test(s)) s += '.';
  const c = [...('<' + m.lang + '>' + s + '</' + m.lang + '>')], L = c.length, ids = new ort.Tensor('int64', BigInt64Array.from(c, x => BigInt(ix[x.codePointAt(0)] ?? -1)), [1, L]), tm = T(new Float32Array(L).fill(1), [1, 1, L]), { dp, ttl } = await style(m.voix);
  const d = (await S.duree.run({ text_ids: ids, style_dp: dp, text_mask: tm })).duration.data[0] / m.v, te = (await S.texte.run({ text_ids: ids, style_ttl: ttl, text_mask: tm })).text_emb;
  const sr = cfg.ae.sample_rate, cs = cfg.ae.base_chunk_size * cfg.ttl.chunk_compress_factor, D = cfg.ttl.latent_dim * cfg.ttl.chunk_compress_factor, N = Math.ceil(Math.floor(d * sr) / cs), lm = T(new Float32Array(N).fill(1), [1, 1, N]), pas = 6;
  let x = Float32Array.from({ length: D * N }, () => Math.sqrt(-2 * Math.log(Math.max(1e-4, Math.random()))) * Math.cos(2 * Math.PI * Math.random()));
  for (let k = 0; k < pas; k++) x = (await S.son.run({ noisy_latent: T(x, [1, D, N]), text_emb: te, style_ttl: ttl, latent_mask: lm, text_mask: tm, current_step: T(new Float32Array([k]), [1]), total_step: T(new Float32Array([pas]), [1]) })).denoised_latent.data;
  const w = (await S.voix.run({ latent: T(x, [1, D, N]) })).wav_tts.data, n = Math.min(w.length, Math.floor(d * sr)) >> 1, p = new Int16Array(n); let mx = .05; for (let i = 0; i < n; i++) mx = Math.max(mx, Math.abs(w[2 * i])); for (let i = 0; i < n; i++) p[i] = (w[2 * i] + (w[2 * i + 1] || 0)) / 2 / mx * 26000;
  postMessage({ n: m.n, p, sr: sr / 2 }, [p.buffer]);
}
onmessage = e => { const m = e.data; file = file.then(async () => { try { if (m.preparer) { await preparer(); postMessage({ pret: true }); } else await dire(m); } catch (x) { postMessage({ n: m.n, err: String(x?.message || x) }); } }); };
