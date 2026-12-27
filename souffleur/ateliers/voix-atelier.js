// Les voix de comédiens : modèle libre Supertonic 3 (OpenRAIL-M). Tout se fabrique sur l'appareil.
import './verrou.js';
import * as reserve from './reserve.js';
import { leger, moteur } from './moteur.js';
import { dansSonAllure, relever } from './allure.js';
import { desserrer } from './ton.js';
const S = {}, styles = {}, PAS = 5, NATUREL = .78; /* à la vitesse d'origine, elles parlent deux fois trop vite et laissent une demi-seconde de vide de chaque côté */
let ort, cfg, ix, file = Promise.resolve(); const T = (a, d) => new ort.Tensor('float32', a, d);
async function preparer() {
  const a = await reserve.json('accord.json').catch(() => null); ort = await moteur(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)), { vite: !!a?.vite });
  const dit = (d, n) => p => postMessage({ allege: d + n * p }); /* les deux gros modèles sont relus en 8 bits, une seule fois : trois fois moins de place, et bien plus vite */
  S.son = await leger(ort, 'tts-son8', dit(0, .7)); S.voix = await leger(ort, 'tts-voix8', dit(.7, .3)); for (const [k, n] of [['duree', 'tts-duree.onnx'], ['texte', 'tts-texte.onnx']]) S[k] = await ort.InferenceSession.create(await reserve.octets(n), { executionProviders: ['wasm'] }); cfg = await reserve.json('tts.json'); ix = await reserve.json('tts-lettres.json');
}
/** le style d'un comédien ; « F1+F3:0.4 » : une voix à lui, à mi-chemin de deux autres */
async function style(nom) {
  if (styles[nom]) return styles[nom]; const [v, w] = nom.split('+'), L = [[v, 1]]; if (w) { const [u, k] = w.split(':'); L[0][1] = 1 - k; L.push([u, +k]); } let r = null;
  for (const [u, k] of L) { const s = await reserve.json(`tts-${u}.json`), d = s.style_dp.data.flat(9), t = s.style_ttl.data.flat(9); r ||= { d: new Float32Array(d.length), t: new Float32Array(t.length), dd: s.style_dp.dims, dt: s.style_ttl.dims }; d.forEach((x, i) => r.d[i] += k * x); t.forEach((x, i) => r.t[i] += k * x); } return styles[nom] = { dp: T(r.d, r.dd), ttl: T(r.t, r.dt) };
}
/** ôte le vide avant et après la voix. fin : le vide qu'il y avait après ; s'il n'y en a pas, le dernier mot a été coupé */
function rogner(p, sr) { const m = Math.round(sr * .01), n = Math.floor(p.length / m), e = new Float32Array(n); let mx = 0; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < m; j++) s += p[i * m + j] ** 2; e[i] = Math.sqrt(s / m); mx = Math.max(mx, e[i]); } let a = 0, b = n - 1; while (a < b && e[a] < mx * .02) a++; while (b > a && e[b] < mx * .006) b--; const fin = (n - 1 - b) * .01; a = Math.max(0, a - 2) * m; b = Math.min(n, b + 6) * m; const r = p.slice(a, b), f = Math.min(m, r.length >> 1); for (let i = 0; i < f; i++) { r[i] *= i / f; r[r.length - 1 - i] *= i / f; } return { r, fin }; }
const ecrit = (txt, lang) => { let s = (lang === 'fr' ? txt.replace(/(\d+)\s*h\s*(\d+)?(?![\p{L}\d])/gu, (_, h, n) => `${h} heures${n ? ' ' + n : ''}`) : txt).normalize('NFKD').replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/\s+([.!?;:,])/g, '$1').trim(); if (!/[.!?;:,'"]$/.test(s)) s += '.'; return s; };
/** une longue tirade se dit phrase par phrase : d'un seul souffle, le comédien en avale la fin */
function souffles(s) { if (s.length <= 170) return [s]; const O = []; let t = ''; for (const m of s.match(/[^.!?;,]+[.!?;,"]*\s*|[.!?;,]+/g) || [s]) { if (t && (t + m).length > 150) { O.push(t.trim()); t = ''; } t += m; } if (t.trim()) O.push(t.trim()); return O; }
const LAISSE = {};
async function fabriquer(s, lang, voix, v, n0) {
  const c = [...('<' + lang + '>' + s + '</' + lang + '>')], L = c.length, ids = new ort.Tensor('int64', BigInt64Array.from(c, x => BigInt(ix[x.codePointAt(0)] ?? -1)), [1, L]), tm = T(new Float32Array(L).fill(1), [1, 1, L]), { dp, ttl } = await style(voix);
  const prevu = (await S.duree.run({ text_ids: ids, style_dp: dp, text_mask: tm })).duration.data[0], te = (await S.texte.run({ text_ids: ids, style_ttl: ttl, text_mask: tm })).text_emb; let mieux = null;
  for (let essai = 0; essai < 3; essai++) { // le dernier mot doit être suivi d'un silence : sinon il est coupé, et on laisse plus de temps
    const d = prevu / (v * NATUREL) * (1 + .22 * essai) + .12 * essai, sr = cfg.ae.sample_rate, cs = cfg.ae.base_chunk_size * cfg.ttl.chunk_compress_factor, D = cfg.ttl.latent_dim * cfg.ttl.chunk_compress_factor, N = Math.ceil(Math.floor(d * sr) / cs), lm = T(new Float32Array(N).fill(1), [1, 1, N]);
    let x = Float32Array.from({ length: D * N }, () => Math.sqrt(-2 * Math.log(Math.max(1e-4, Math.random()))) * Math.cos(2 * Math.PI * Math.random()));
    for (let k = 0; k < PAS; k++) { await pause(); if (laissee === n0) throw LAISSE; x = (await S.son.run({ noisy_latent: T(x, [1, D, N]), text_emb: te, style_ttl: ttl, latent_mask: lm, text_mask: tm, current_step: T(new Float32Array([k]), [1]), total_step: T(new Float32Array([PAS]), [1]) })).denoised_latent.data; }
    const w = (await S.voix.run({ latent: T(x, [1, D, N]) })).wav_tts.data, n = Math.min(w.length, Math.floor(d * sr)) >> 1, y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = (w[2 * i] + (w[2 * i + 1] || 0)) / 2; const { r, fin } = rogner(y, sr / 2); if (!mieux || fin > mieux.fin) mieux = { r, fin }; if (fin > .12) break;
  } return mieux.r;
}
/* la voix telle que le comédien la dit, avant l'allure : gardée un moment, pour changer de vitesse sans tout refaire */
const brutes = new Map();
async function brute(m, v) {
  const cle = [m.voix, m.lang, v, m.txt].join('|'); if (brutes.has(cle)) return brutes.get(cle); const sr = cfg.ae.sample_rate / 2, M = []; for (const s of souffles(ecrit(m.txt, m.lang))) { if (M.length) M.push(new Float32Array(sr * .14 | 0)); M.push(await fabriquer(s, m.lang, m.voix, v, m.n)); }
  const r = new Float32Array(M.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of M) { r.set(x, o); o += x.length; } let e = 0, mx = .05; for (const q of r) { e += q * q; mx = Math.max(mx, Math.abs(q)); } const g = Math.min(.9 / mx, .11 / Math.max(.004, Math.sqrt(e / Math.max(1, r.length)))); for (let i = 0; i < r.length; i++) r[i] *= g; // toutes les voix au même niveau
  brutes.set(cle, r); if (brutes.size > 40) brutes.delete(brutes.keys().next().value); return r;
}
/** m : { txt, lang, voix, h : hauteur, vite, vrai : la vraie phrase à 16 kHz, ou ton : ce qu'on en a retenu (ou rien), note, fort, debit } */
async function dire(m) {
  const sr = cfg.ae.sample_rate / 2, h = m.h || 1, lettres = (m.txt.match(/[\p{L}\p{N}]/gu) || []).length, R = m.ton ? desserrer(m.ton, m.ton.de, m.ton.a) : m.vrai?.length > 3200 ? relever(m.vrai) : null, dit = R ? R.dit.reduce((s, v) => s + v, 0) / 100 : 0, allant = R && lettres > 5 ? lettres / Math.max(.2, dit) : m.debit || 13.5;
  const x = await brute(m, Math.round(Math.min(1.15, Math.max(.85, allant / 13.5)) * 10) / 10), r = dansSonAllure(x, sr, R, { note: m.note, lettres, vite: (m.vite || 1) / h, suivre: m.suivre ?? 1, niveau: null });
  let y = r.y; if (Math.abs(h - 1) > .01) { const n = Math.floor(y.length / h), z = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i * h, k = Math.floor(p), f = p - k; z[i] = y[k] + ((y[k + 1] || 0) - y[k]) * f; } y = z; } // plus grave ou plus aigu : le corps entier change de taille
  const f = 10 ** (Math.max(-7, Math.min(5, m.fort || 0)) / 20); let mx = .01; for (const v of y) mx = Math.max(mx, Math.abs(v)); const g = Math.min(f, .97 / mx), p = Int16Array.from(y, v => v * g * 32767); postMessage({ n: m.n, p, sr }, [p.buffer]);
}
/* une phrase plus pressée arrive : celle qu'on préparait est laissée entre deux pas, et reprise plus tard */
let laissee = 0; const pause = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
onmessage = e => { const m = e.data; if (m.laisse) { laissee = m.laisse; return; } file = file.then(async () => { try { if (m.preparer) { await preparer(); postMessage({ pret: true }); } else await dire(m); } catch (x) { postMessage(x === LAISSE ? { n: m.n, laisse: 1 } : { n: m.n, err: String(x?.message || x) }); } }); };
postMessage({ bonjour: 1 });
