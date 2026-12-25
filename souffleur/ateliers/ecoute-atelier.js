// L'atelier d'écoute tourne à part de la page. Il ne parle à internet que pour installer les modèles.
import '../app/mots.js';
import { Oreille, Plume, empreinte, tours } from './ecoute.js';
import { Ecriture } from './ecriture.js';
import { reconnaitre, verifier } from './attribution.js';
import { eclaircir } from './signal.js';
import { convertir } from './entiers.js';
import * as reserve from './reserve.js';
const pret = {}; let arret = false, coupe = null, ort = null, accord = { gpu: false, voix: false };
/* deux moteurs : l'un pour tous les appareils, l'autre qui sait aussi se servir de la carte graphique */
async function moteur(gpu) { const m = await import(gpu ? '../moteur/ort.jspi.min.mjs' : '../moteur/ort.wasm.min.mjs'), c = navigator.hardwareConcurrency || 2; m.env.wasm.wasmPaths = new URL('../moteur/', import.meta.url).href; m.env.wasm.numThreads = self.crossOriginIsolated ? (c > 6 ? 4 : Math.max(1, c > 2 ? c - 1 : c)) : 1; m.env.logLevel = 'error'; return m; }
const session = async (n, d, gpu) => ort.InferenceSession.create(await reserve.octets(n), { executionProviders: [gpu ? 'webgpu' : 'wasm'], graphOptimizationLevel: 'all', logSeverityLevel: 3, ...(d ? { externalData: [{ path: d, data: await reserve.octets(d) }] } : {}) });
const noter = o => reserve.ecrire('accord.json', new TextEncoder().encode(JSON.stringify({ v: 1, ...o }))).catch(() => 0);
/** Une fois par appareil : la carte graphique donne-t-elle exactement le bon résultat, et va-t-elle plus vite ? Sinon, le processeur fait tout. */
async function accorder(x) {
  if (ort) return; const a = await reserve.json('accord.json').catch(() => null); if (a?.v === 1) { accord = a; ort = await moteur(a.gpu); return; }
  if (!navigator.gpu || !('Suspending' in WebAssembly) || !x) { ort = await moteur(false); return noter(accord); }
  postMessage({ evt: 'accord' }); await noter({ gpu: false, voix: false, essai: 'interrompu' });   // si l'appareil cale pendant l'essai, on n'insistera pas
  try {
    const c = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); if (!c || c.info?.isFallbackAdapter) throw Error('pas de carte'); ort = await moteur(true); const P = await plume(true); let t = 0;
    for (let k = 0; k < 2; k++) { const y = x.subarray(33 * 16000, 45 * 16000), d = performance.now(), E = await P.entendre(y); t = performance.now() - d; const r = await P.ecrire(E, null); E.fin(); if (!/derrière vous.*mur.*nom d'une ville.*train est parti/i.test(r.x)) throw Error('texte faux : ' + r.x); }
    if (t > 2600) throw Error('trop lente : ' + Math.round(t)); accord = { gpu: true, voix: false, ms: Math.round(t) };
    try { const s = await session('voix.onnx', 'model_q4.onnx_data', true), O = new Oreille(ort, s), son = async (a, b) => { const r = new Float32Array(b - a), m = x.subarray(Math.max(0, a), Math.min(x.length, b)); r.set(m, Math.max(0, -a)); return r; }, d = performance.now(), L = tours(await O.bloc(son, 0, Math.floor(x.length / 160))); const juste = [[0, 2.52, 3.8], [1, 4.19, 6.15], [0, 11.48, 13.12], [3, 15.4, 20.49]].every(([v, a, b]) => L.some(t => t.v === v && Math.abs(t.a - a) < .15 && Math.abs(t.b - b) < .15)); if (juste && performance.now() - d < 9000) { accord.voix = true; pret.voix = Promise.resolve(s); } else await s.release(); } catch (e) { console.warn('voix sur processeur', e.message); }
  } catch (e) { console.warn('processeur seul :', e.message); accord = { gpu: false, voix: false, raison: String(e.message).slice(0, 80) }; await FAIRE.liberer().catch(() => 0); for (const k in pret) delete pret[k]; ort = await moteur(false); }
  await noter(accord);
}
const marque = () => pret.marque ||= session('empreinte.onnx'), sons = () => pret.sons ||= session('bruits.onnx'), voix = () => pret.voix ||= session('voix.onnx', 'model_q4.onnx_data', accord.voix);
/* sans carte graphique, des poids en 8 bits se calculent six fois plus vite : on les convertit une fois, puis on les garde */
const decodeur = async () => {
  const ici = f => fetch(new URL('../oreille/' + f, import.meta.url)), plan = await (await ici('plume-d8.json')).json(), q = await reserve.octets(plan.source); let w = await reserve.octets(plan.nom).catch(() => null);
  if (w?.length !== plan.octets) { w = convertir(plan, q); await reserve.ecrire(plan.nom, w).catch(() => 0); }
  return ort.InferenceSession.create(new Uint8Array(await (await ici('plume-d8.onnx')).arrayBuffer()), { executionProviders: ['wasm'], graphOptimizationLevel: 'all', externalData: [{ path: plan.source, data: q }, { path: plan.nom, data: w }] });
};
const plume = (gpu = accord.gpu) => pret.plume ||= (async () => {
  const v = await reserve.json('plume-mots.json'), t = await reserve.json('plume-reperes.json'), V = { ...v.model.vocab }, T = { ...t.model.vocab }; for (const a of v.added_tokens) V[a.content] = a.id; for (const a of t.added_tokens) T[a.content] = a.id;
  return new Plume(ort, await session('plume-e.onnx', 'encoder_model_q4.onnx_data', gpu), await decodeur(), V, T, t.model.merges);
})();
const attente = new Map(); let nSon = 0; const son = (a, b) => new Promise(r => { const k = ++nSon; attente.set(k, r); postMessage({ veut: k, a, b }); });
const FAIRE = {
  etat: () => reserve.presents(),
  async installer({ groupes }) { coupe = new AbortController(); let av = 0; await reserve.installer(groupes, p => { const t = Date.now(); if (t - av > 120 || p === 1) { av = t; postMessage({ evt: 'installe', p }); } }, coupe.signal); },
  arreterInstallation() { coupe?.abort(); },
  oublier: ({ groupe }) => reserve.oublier(groupe),
  accorder: async ({ x }) => { await accorder(x); return accord; },
  empreinte: async ({ x }) => { await accorder(); return empreinte(ort, await marque(), x); },
  arreter() { arret = true; },
  /** écrit toute la soirée ; rend les phrases et l'empreinte de chaque prise de parole */
  async ecrire({ duree, bruits, langues, reprise, phrases, temoin }) {
    arret = false; postMessage({ evt: 'reveil' }); await accorder(temoin); const o = { plume: await plume(), voix: await voix(), marque: await marque(), sons: await sons(), ort, son, /* le plus lourd d'abord : la mémoire monte moins haut */ duree, langues, bruit: t => bruits[Math.max(0, Math.min(bruits.length - 1, Math.floor(t / 10)))] }, E = new Ecriture(o, reprise);
    const S = [...(phrases || [])]; for (;;) { if (arret) return { arret: true }; const L = await E.avancer((l, p) => postMessage({ evt: 'phrases', l })); if (!L) break; S.push(...L); postMessage({ evt: 'etape', part: E.part, phase: E.phase, fait: E.w, l: L, etat: E.etat() }); }
    const murmures = E.murmures(S), { qui, proches, voix: V } = verifier(E.prises); return { prises: E.prises, murmures, qui, voix: V, proches, bruits: E.didascalies() };
  },
  reconnaitre: ({ prises, inscrits }) => reconnaitre(prises, inscrits),
  /** relire un court extrait, dans une langue imposée ou non : sert quand on corrige à l'oreille */
  async relire({ x, bruit, langue }) { await accorder(); const P = await plume(), R = []; for (const y of [x, eclaircir(x, bruit)]) { const E = await P.entendre(y); if (!E) continue; const r = await P.ecrire(E, langue || null); E.fin(); if (r.x && !R.includes(r.x)) R.push(r.x); } return R; },
  async traduire({ textes }) { await accorder(); const { Dictionnaire } = await import('./traduction.js'); const D = await (pret.dico ||= (async () => new Dictionnaire(ort, await session('dico-e.onnx'), await session('dico-d.onnx'), await reserve.json('dico-mots.json')))()); const R = []; for (const [k, t] of textes.entries()) { R.push(await D.traduire(t)); postMessage({ evt: 'traduit', k: k + 1, n: textes.length }); } return R; },
  /** la carte graphique a lâché en route : on reprendra sur le processeur */
  async sansCarte() { await noter({ gpu: false, voix: false, raison: 'perdue' }); },
  async liberer() { for (const k of ['plume', 'voix', 'dico']) { const p = await pret[k]?.catch?.(() => null); delete pret[k]; if (!p) continue; for (const s of [p, p.enc, p.dec]) await s?.release?.(); } },
};
onmessage = async e => {
  const m = e.data; if (m.son) { attente.get(m.son)?.(m.x); attente.delete(m.son); return; }
  try { postMessage({ n: m.n, r: await FAIRE[m.quoi](m) }); } catch (x) { console.error(x); postMessage({ n: m.n, err: String(x?.message || x) }); }
};
