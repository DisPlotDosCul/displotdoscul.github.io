// Les voix de comédiens : modèle libre Supertonic 3 (OpenRAIL-M). Tout se fabrique sur l'appareil.
import './verrou.js';
import * as reserve from './reserve.js';
import { leger, moteur } from './moteur.js';
const S = {}, styles = {}, PAS = 5, NATUREL = .78; /* à la vitesse d'origine, elles parlent deux fois trop vite et laissent une demi-seconde de vide de chaque côté */
let ort, cfg, ix, file = Promise.resolve(); const T = (a, d) => new ort.Tensor('float32', a, d);
async function preparer() {
  const a = await reserve.json('accord.json').catch(() => null); ort = await moteur(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)), { vite: !!a?.vite });
  const dit = (d, n) => p => postMessage({ allege: d + n * p }); /* les deux gros modèles sont relus en 8 bits, une seule fois : trois fois moins de place, et bien plus vite */
  S.son = await leger(ort, 'tts-son8', dit(0, .7)); S.voix = await leger(ort, 'tts-voix8', dit(.7, .3)); for (const [k, n] of [['duree', 'tts-duree.onnx'], ['texte', 'tts-texte.onnx']]) S[k] = await ort.InferenceSession.create(await reserve.octets(n), { executionProviders: ['wasm'] }); cfg = await reserve.json('tts.json'); ix = await reserve.json('tts-lettres.json');
}
async function style(v) { if (!styles[v]) { const s = await reserve.json(`tts-${v}.json`); styles[v] = { dp: T(Float32Array.from(s.style_dp.data.flat(9)), s.style_dp.dims), ttl: T(Float32Array.from(s.style_ttl.data.flat(9)), s.style_ttl.dims) }; } return styles[v]; }
/** ôte le vide avant et après la voix */
function rogner(p, sr) { const m = Math.round(sr * .01), n = Math.floor(p.length / m), e = new Float32Array(n); let mx = 0; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < m; j++) s += p[i * m + j] ** 2; e[i] = Math.sqrt(s / m); mx = Math.max(mx, e[i]); } let a = 0, b = n - 1; while (a < b && e[a] < mx * .02) a++; while (b > a && e[b] < mx * .012) b--; a = Math.max(0, a - 2) * m; b = Math.min(n, b + 5) * m; const r = p.slice(a, b), f = Math.min(m, r.length >> 1); for (let i = 0; i < f; i++) { r[i] *= i / f; r[r.length - 1 - i] *= i / f; } return r; }
async function dire(m) {
  let s = (m.lang === 'fr' ? m.txt.replace(/(\d+)\s*h\s*(\d+)?(?![\p{L}\d])/gu, (_, h, n) => `${h} heures${n ? ' ' + n : ''}`) : m.txt).normalize('NFKD').replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/\s+([.!?;:,])/g, '$1').trim(); if (!/[.!?;:,'"]$/.test(s)) s += '.';
  const c = [...('<' + m.lang + '>' + s + '</' + m.lang + '>')], L = c.length, ids = new ort.Tensor('int64', BigInt64Array.from(c, x => BigInt(ix[x.codePointAt(0)] ?? -1)), [1, L]), tm = T(new Float32Array(L).fill(1), [1, 1, L]), { dp, ttl } = await style(m.voix);
  const d = (await S.duree.run({ text_ids: ids, style_dp: dp, text_mask: tm })).duration.data[0] / (m.v * NATUREL), te = (await S.texte.run({ text_ids: ids, style_ttl: ttl, text_mask: tm })).text_emb;
  const sr = cfg.ae.sample_rate, cs = cfg.ae.base_chunk_size * cfg.ttl.chunk_compress_factor, D = cfg.ttl.latent_dim * cfg.ttl.chunk_compress_factor, N = Math.ceil(Math.floor(d * sr) / cs), lm = T(new Float32Array(N).fill(1), [1, 1, N]);
  let x = Float32Array.from({ length: D * N }, () => Math.sqrt(-2 * Math.log(Math.max(1e-4, Math.random()))) * Math.cos(2 * Math.PI * Math.random()));
  for (let k = 0; k < PAS; k++) x = (await S.son.run({ noisy_latent: T(x, [1, D, N]), text_emb: te, style_ttl: ttl, latent_mask: lm, text_mask: tm, current_step: T(new Float32Array([k]), [1]), total_step: T(new Float32Array([PAS]), [1]) })).denoised_latent.data;
  const w = (await S.voix.run({ latent: T(x, [1, D, N]) })).wav_tts.data, n = Math.min(w.length, Math.floor(d * sr)) >> 1, y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = (w[2 * i] + (w[2 * i + 1] || 0)) / 2;
  const r = rogner(y, sr / 2); let e = 0, mx = .05; for (const v of r) { e += v * v; mx = Math.max(mx, Math.abs(v)); } const g = Math.min(.95 / mx, .11 / Math.max(.004, Math.sqrt(e / r.length))), p = Int16Array.from(r, v => v * g * 32767); // toutes les voix au même niveau
  postMessage({ n: m.n, p, sr: sr / 2 }, [p.buffer]);
}
onmessage = e => { const m = e.data; file = file.then(async () => { try { if (m.preparer) { await preparer(); postMessage({ pret: true }); } else await dire(m); } catch (x) { postMessage({ n: m.n, err: String(x?.message || x) }); } }); };
