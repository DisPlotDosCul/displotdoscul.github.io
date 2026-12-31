// Les voix de comédiens : modèle libre Supertonic 3 (OpenRAIL-M). Tout se fabrique sur l'appareil.
import './verrou.js';
import * as reserve from './reserve.js';
import { leger, moteur } from './moteur.js';
import { accord, dansSonAllure, relever, vers16 } from './allure.js';
import { desserrer } from './ton.js';
import { bienDire } from './diction.js';
const S = {}, styles = {}, NATUREL = .78; /* m.pas, de 4 à 8 : plus il y en a, plus la voix est naturelle ; la page choisit d'après l'avance qu'elle a (NAT.pas) */
/* à la vitesse d'origine, elles parlent deux fois trop vite et laissent une demi-seconde de vide de chaque côté */
let ort, cfg, ix, file = Promise.resolve(); const T = (a, d) => new ort.Tensor('float32', a, d);
async function preparer() {
  const a = await reserve.json('accord.json').catch(() => null); ort = await moteur(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 1)), { vite: !!a?.vite });
  const dit = (d, n) => p => postMessage({ allege: d + n * p }); /* les deux gros modèles sont relus en 8 bits, une seule fois : trois fois moins de place, et bien plus vite */
  S.son = await leger(ort, 'tts-son8', dit(0, .7)); S.voix = await leger(ort, 'tts-voix8', dit(.7, .3)); for (const [k, n] of [['duree', 'tts-duree.onnx'], ['texte', 'tts-texte.onnx']]) S[k] = await ort.InferenceSession.create(await reserve.octets(n), { executionProviders: ['wasm'] }); cfg = await reserve.json('tts.json'); ix = await reserve.json('tts-lettres.json');
}
/** le style d'un comédien ; « F1+F3:0.4 » : une voix à lui, entre deux ou trois autres ; « F1+F3:-0.3 » : F1, en s'éloignant de F3 */
async function style(nom) {
  if (styles[nom]) return styles[nom]; const [v, ...W] = nom.split('+'), L = [[v, 1]]; for (const w of W) { const [u, k] = w.split(':'); L[0][1] -= +k; L.push([u, +k]); } let r = null;
  for (const [u, k] of L) { const s = await reserve.json(`tts-${u}.json`), d = s.style_dp.data.flat(9), t = s.style_ttl.data.flat(9); r ||= { d: new Float32Array(d.length), t: new Float32Array(t.length), dd: s.style_dp.dims, dt: s.style_ttl.dims }; d.forEach((x, i) => r.d[i] += k * x); t.forEach((x, i) => r.t[i] += k * x); } return styles[nom] = { dp: T(r.d, r.dd), ttl: T(r.t, r.dt) };
}
/** ôte le vide avant et après la voix. fin : le vide qu'il y avait après ; s'il n'y en a pas, le dernier mot a été coupé */
function rogner(p, sr) { const m = Math.round(sr * .01), n = Math.floor(p.length / m), e = new Float32Array(n); let mx = 0; for (let i = 0; i < n; i++) { let s = 0; for (let j = 0; j < m; j++) s += p[i * m + j] ** 2; e[i] = Math.sqrt(s / m); mx = Math.max(mx, e[i]); } let a = 0, b = n - 1; while (a < b && e[a] < mx * .02) a++; while (b > a && e[b] < mx * .006) b--; const fin = (n - 1 - b) * .01; a = Math.max(0, a - 2) * m; b = Math.min(n, b + 6) * m; const r = p.slice(a, b), f = Math.min(m, r.length >> 1); for (let i = 0; i < f; i++) { r[i] *= i / f; r[r.length - 1 - i] *= i / f; } return { r, fin }; }
const ecrit = (txt, lang, suite) => { let s = (lang === 'fr' ? bienDire(txt) : txt).normalize('NFKD').replace(/[’‘]/g, "'").replace(/[“”«»]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/\s+([.!?;:,])/g, '$1').trim(); if (!/[.!?;:,'"]$/.test(s)) s += suite ? ',' : '.'; return s; };
/** une longue tirade se dit phrase par phrase : d'un seul souffle, le comédien en avale la fin */
function souffles(s) { if (s.length <= 170) return [s]; const O = []; let t = ''; for (const m of s.match(/[^.!?;,]+[.!?;,"]*\s*|[.!?;,]+/g) || [s]) { if (t && (t + m).length > 150) { O.push(t.trim()); t = ''; } t += m; } if (t.trim()) O.push(t.trim()); return O; }
const LAISSE = {};
async function fabriquer(s, lang, voix, v, n0, PAS) {
  const c = [...('<' + lang + '>' + s + '</' + lang + '>')], L = c.length, ids = new ort.Tensor('int64', BigInt64Array.from(c, x => BigInt(ix[x.codePointAt(0)] ?? -1)), [1, L]), tm = T(new Float32Array(L).fill(1), [1, 1, L]), { dp, ttl } = await style(voix);
  const prevu = (await S.duree.run({ text_ids: ids, style_dp: dp, text_mask: tm })).duration.data[0], te = (await S.texte.run({ text_ids: ids, style_ttl: ttl, text_mask: tm })).text_emb; let mieux = null;
  for (let essai = 0; essai < 3; essai++) { // le dernier mot doit être suivi d'un silence : sinon il est coupé, et on laisse plus de temps
    const d = prevu / (v * NATUREL) * (1 + .22 * essai) + .12 * essai, sr = cfg.ae.sample_rate, cs = cfg.ae.base_chunk_size * cfg.ttl.chunk_compress_factor, D = cfg.ttl.latent_dim * cfg.ttl.chunk_compress_factor, N = Math.ceil(Math.floor(d * sr) / cs), lm = T(new Float32Array(N).fill(1), [1, 1, N]);
    let x = Float32Array.from({ length: D * N }, () => Math.sqrt(-2 * Math.log(Math.max(1e-4, Math.random()))) * Math.cos(2 * Math.PI * Math.random()));
    for (let k = 0; k < PAS; k++) { await pause(); if (laissee === n0) throw LAISSE; x = (await S.son.run({ noisy_latent: T(x, [1, D, N]), text_emb: te, style_ttl: ttl, latent_mask: lm, text_mask: tm, current_step: T(new Float32Array([k]), [1]), total_step: T(new Float32Array([PAS]), [1]) })).denoised_latent.data; }
    const w = (await S.voix.run({ latent: T(x, [1, D, N]) })).wav_tts.data, { r, fin } = rogner(w.slice(0, Math.min(w.length, Math.floor(d * sr))), sr); if (!mieux || fin > mieux.fin) mieux = { r, fin }; if (fin > .12) break;
  } return mieux.r;
}
/** toutes les voix au même niveau, et rien qui fasse sursauter : ce qui dépasse la voix posée est retenu, des deux tiers */
function egal(r, sr) {
  const m = Math.round(sr * .01), n = Math.ceil(r.length / m), e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0, k = 0; for (let j = i * m; j < Math.min(r.length, i * m + m); j++, k++) s += r[j] * r[j]; e[i] = Math.sqrt(s / Math.max(1, k)); } const T = Array.from(e).sort((a, b) => a - b), mx = T.at(-1) || 0, V = T.filter(v => v > mx * .1), pose = V.length ? V[V.length >> 1] : .05; if (!(pose > 1e-4)) return r;
  const G = new Float32Array(n + 1); let g = 1; for (let i = 0; i < n; i++) { const h = Math.max(e[i], e[i + 1] || 0) / pose / 1.15, c = h > 1 ? h ** -.66 : 1; g = c < g ? c : g + (c - g) * .12; G[i] = g; } G[n] = g; const f = .075 / pose; let av = G[0]; for (let i = 0; i < n; i++) for (let j = 0; j < m && i * m + j < r.length; j++) { const k = i * m + j, v = r[k] * f * (av + (G[i] - av) * j / m); r[k] = Math.abs(v) < .4 ? v : Math.sign(v) * (.4 + .2 * Math.tanh((Math.abs(v) - .4) / .2)); if (j === m - 1) av = G[i]; } return r;
}
/* la voix telle que le comédien la dit, avant l'allure : gardée un moment, pour changer de vitesse sans tout refaire */
const brutes = new Map();
async function brute(m, v) {
  const L = m.morceaux || [{ t: m.txt, p: 0 }], pas = m.pas || 8, cle = [m.voix, m.lang, v, pas, m.prise || 0, ...L.map(x => x.t + '~' + x.p)].join('|'); if (brutes.has(cle)) return brutes.get(cle); const sr = cfg.ae.sample_rate, M = [];
  for (const [i, x] of L.entries()) { for (const [j, s] of souffles(ecrit(x.t, m.lang, i < L.length - 1)).entries()) { if (j) M.push(new Float32Array(sr * .14 | 0)); M.push(await fabriquer(s, m.lang, m.voix, v, m.n, pas)); } if (x.p && i < L.length - 1) M.push(new Float32Array(sr * x.p | 0)); }
  const r = new Float32Array(M.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of M) { r.set(x, o); o += x.length; } egal(r, sr);
  brutes.set(cle, r); if (brutes.size > 40) brutes.delete(brutes.keys().next().value); return r;
}
/** La voix du comédien telle quelle, au rythme de la vraie phrase : sa vitesse et ses silences, rien d'autre. Déformer le son pour suivre la mélodie le rendait robotique, et moins ressemblant :
    note de naturel 1,7 sur 5 au lieu de 3,4, ressemblance 0,17 au lieu de 0,29 (21 personnes, 42 phrases publiques ; docs/souffleur/VOIX.md). */
async function naturelle(m, h) { const v = Math.min(1.45, Math.max(.8, (m.allant || m.debit || 13.5) / 11.8)) * (m.vite || 1) / h; return brute({ ...m, morceaux: m.morceaux?.map(x => ({ t: x.t, p: +(x.p / (m.vite || 1)).toFixed(2) })) }, Math.round(Math.min(2, Math.max(.55, v)) * 20) / 20); }
/** m : { morceaux : [{ t : texte, p : silence après }], allant : lettres par seconde de la vraie phrase, calque : suivre aussi sa mélodie, pas : le soin qu'on y met,
          txt, lang, voix, h : hauteur, vite, vrai : la vraie phrase à 16 kHz, ou ton : ce qu'on en a retenu (ou rien), note, fort, debit } */
async function dire(m) {
  const t0 = performance.now();
  const sr = cfg.ae.sample_rate, h = m.h || 1; let y = await naturelle(m, h), prises = 1;
  if (m.calque) { /* suivre sa mélodie : quand on a le temps, le comédien la dit plusieurs fois et on garde la prise la plus proche ; puis la note est pliée, un peu, sans toucher au reste. Plus loin que 3 demi-tons, la voix sonnerait faux. */
    const lettres = (m.txt.match(/[\p{L}\p{N}]/gu) || []).length, R = m.ton ? desserrer(m.ton, m.ton.de, m.ton.a) : m.vrai?.length > 3200 ? relever(m.vrai) : null, note = z => accord(vers16(z, sr), R, m.note)?.note ?? -2;
    if (R && lettres > 5) { if (m.prises > 1) for (let a = note(y); prises < m.prises; prises++) { const z = await naturelle({ ...m, prise: prises }, h), b = note(z); if (b > a) { a = b; y = z; } } y = dansSonAllure(y, sr, R, { note: m.note, suivre: .6, max: 3 }).y; }
  }
  if (Math.abs(h - 1) > .01) { const n = Math.floor(y.length / h), z = new Float32Array(n); for (let i = 0; i < n; i++) { const p = i * h, k = Math.floor(p), f = p - k; z[i] = y[k] + ((y[k + 1] || 0) - y[k]) * f; } y = z; } // plus grave ou plus aigu : le corps entier change de taille
  const f = 10 ** (Math.max(-6, Math.min(2.5, (m.fort || 0) * .7)) / 20); let mx = .01; for (const v of y) mx = Math.max(mx, Math.abs(v)); const g = Math.min(f, .97 / mx), p = Int16Array.from(y, v => v * g * 32767); postMessage({ n: m.n, p, sr, ms: performance.now() - t0, pas: m.pas || 8, prises }, [p.buffer]);
}
/* une phrase plus pressée arrive : celle qu'on préparait est laissée entre deux pas, et reprise plus tard */
let laissee = 0; const pause = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
onmessage = e => { const m = e.data; if (m.laisse) { laissee = m.laisse; return; } file = file.then(async () => { try { if (m.preparer) { await preparer(); postMessage({ pret: true }); } else await dire(m); } catch (x) { postMessage(x === LAISSE ? { n: m.n, laisse: 1 } : { n: m.n, err: String(x?.message || x) }); } }); };
postMessage({ bonjour: 1 });
