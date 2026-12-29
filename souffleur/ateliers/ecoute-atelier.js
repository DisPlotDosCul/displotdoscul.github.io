// L'atelier d'écriture tourne à part de la page. Il lit les sons : il n'a donc aucun accès à internet (voir verrou.js).
import './verrou.js';
import '../app/mots.js';
import { Plume } from './ecoute.js';
import { Ecriture } from './ecriture.js';
import { marge, reconnaitre } from './attribution.js';
import { douter, recouper } from './relecture.js';
import { temoins } from './versions.js';
import { Source, eclaircir } from './signal.js';
import { FILS, leger, moitie, moteur, ouvrirAtelier, saitVite, session } from './moteur.js';
import * as reserve from './reserve.js';
const pret = {}; let ort = null, accord = { gpu: false };
/* ── l'ouïe, dans son atelier à elle ── */
let ouieW = null, nOuie = 0; const attOuie = new Map(), avance = { plume: 1, ouie: 0 };
const allege = (qui, p) => { avance[qui] = p; if (qui === 'plume' && p === 1) return; postMessage({ evt: 'allege', p: .85 * avance.plume + .15 * avance.ouie }); };
function ouir(quoi, o = {}, dons = []) {
  ouieW ||= ouvrirAtelier(new URL('./ouie-atelier.js', import.meta.url)).then(w => { w.onerror = e => { for (const [, j] of attOuie.values()) j(Error(e.message || 'atelier')); attOuie.clear(); }; w.onmessage = async e => { const m = e.data; if (m.veut) { const x = await son(m.a, m.b); return w.postMessage({ son: m.veut, x }, [x.buffer]); } if (m.evt) return allege('ouie', m.p); const a = attOuie.get(m.n); attOuie.delete(m.n); if (a) m.err ? a[1](Error(m.err)) : a[0](m.r); }; return w; });
  return new Promise((r, j) => { const n = ++nOuie; attOuie.set(n, [r, j]); ouieW.then(w => w.postMessage({ n, quoi, ...o }, dons), j); });
}
/** ce que cet appareil fait le mieux, mesuré une fois par la page (voir Copiste.accorder) */
async function regler(fils = FILS.plume) { if (ort) return; const a = await reserve.json('accord.json').catch(() => null); if (a?.v === 3) accord = a; ort = await moteur(fils, accord); }
let encPret; const encLa = new Promise(r => encPret = r);
/* le processeur calcule sur des poids en 8 bits, relus une fois puis gardés ; la carte graphique, sur les originaux */
const plume = (gpu = accord.gpu, garder = false) => pret.plume ||= (async () => {
  const v = await reserve.json('plume-mots.json'), t = await reserve.json('plume-reperes.json'), V = { ...v.model.vocab }, T = { ...t.model.vocab }; for (const a of v.added_tokens) V[a.content] = a.id; for (const a of t.added_tokens) T[a.content] = a.id;
  const enc = gpu ? await session(ort, 'plume-e.onnx', 'encoder_model_q4.onnx_data', true) : await leger(ort, 'plume-e8', p => allege('plume', p * .8), garder); encPret(); const dec = await leger(ort, 'plume-d8', p => allege('plume', .8 + p * .2)); avance.plume = 1; return new Plume(ort, enc, dec, V, T, t.model.merges, v.model.merges);
})();
/** La grande oreille, sur ordinateur : un modèle trois fois plus gros fait la seconde écoute. La petite rend d'abord sa mémoire, puis les deux moitiés se chargent l'une après l'autre. */
const grande = () => pret.grande ||= (async () => {
  const p = await pret.plume?.catch(() => null); if (p) for (const s of [p.enc, p.dec]) await s?.release?.(); const plan = async n => (await fetch(new URL(`../oreille/${n}.json`, import.meta.url))).json(), [a, b] = [await plan('grande-a8'), await plan('grande-b8')]; avance.ouie = 1; await reserve.allegerEnsemble([a, b], x => allege('plume', x * .9)); allege('plume', .92);
  const o = accord.gpu ? await moteur(FILS.plume, { vite: saitVite() }) : ort, un = await moitie(o, a, 'grande-a8'), deux = await moitie(o, b, 'grande-b8'), dec = await leger(o, 'grande-d8', x => allege('plume', .92 + x * .07));
  const v = await reserve.json('plume-mots.json'), t = await reserve.json('plume-reperes.json'), V = { ...v.model.vocab }, T = { ...t.model.vocab }; for (const x of v.added_tokens) V[x.content] = x.id; for (const x of t.added_tokens) T[x.content] = x.id;
  return new Plume(o, { inputNames: un.inputNames, async run(x) { const r = await un.run(x), u = {}; for (const n of deux.inputNames) u[n] = r[n]; return { ...r, ...await deux.run(u) }; } }, dec, V, T, t.model.merges, v.model.merges);
})();
const attente = new Map(); let nSon = 0; const son = (a, b) => new Promise(r => { const k = ++nSon; attente.set(k, r); postMessage({ veut: k, a, b }); });
/** la place de chaque mot dans sa langue, du plus courant au plus rare */
const lexiques = {}, rangsDe = l => lexiques[l] ||= fetch(new URL(`../oreille/mots-${l}.txt`, import.meta.url)).then(r => r.ok ? r.text() : '').catch(() => '').then(t => { const m = new Map(); for (const w of t.split(/\s+/)) if (w) m.set(w, m.size); return w => m.size ? m.get(w) ?? 1e6 : 5000; });
const FAIRE = {
  sortie: () => self.sortieRefusee(),
  oublier: ({ groupe }) => reserve.oublier(groupe),
  /** combien de millisecondes pour lire douze secondes, avec ce moteur ? Le texte doit être exactement le bon : la page connaît déjà la réponse. */
  async essayer({ x, mode }) {
    ort = await moteur(FILS.plume, mode); if (mode.gpu) { const c = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }); if (!c || c.info?.isFallbackAdapter) throw Error('pas de carte'); }
    const P = await plume(mode.gpu, true); let t = 0; for (let k = 0; k < 3; k++) { const d = performance.now(), E = await P.entendre(x), u = performance.now() - d; t = k > 1 ? Math.min(t, u) : u; const r = await P.ecrire(E, null); E.fin(); if (!/derrière vous.*mur.*nom d'une ville.*train est parti/i.test(r.x)) throw Error('texte faux : ' + r.x); } return Math.round(t);
  },
  noter: ({ accord: a }) => reserve.ecrire('accord.json', new TextEncoder().encode(JSON.stringify(a))),
  async empreinte({ x }) { await regler(); return ouir('empreinte', { x, vite: accord.vite }); },
  /** une voix qu'on présente : on l'entend tout de suite de loin, étouffée, plus grave, plus aiguë, pour la reconnaître partout ensuite */
  async inscrire({ x, peu }) { await regler(); return ouir('inscrire', { x, peu, vite: accord.vite }); },
  /** quelles personnes inscrites ont presque la même voix ? */
  async semblables({ inscrits: E }) { const T = await temoins(), O = []; for (let a = 0; a < E.length; a++) for (let b = a + 1; b < E.length; b++) { const m = (x, y) => marge([{ e: x[0], d: 6 }], y, T).d; if ((m(E[a], E[b]) + m(E[b], E[a])) / 2 > .05) O.push([a, b]); } return O; },
  /** écrit toute la soirée ; rend les phrases et l'empreinte de chaque prise de parole */
  async ecrire({ duree, bruits, langues, reprise, phrases, lexique, grande: grandeOreille, musique, combien, ancres, seuls, sobre, autour, voix }) {
    postMessage({ evt: 'reveil' }); /* le plus lourd d'abord, seul : la mémoire monte moins haut */ await regler(); const lui = plume(); await Promise.race([encLa, lui]); const deux = ouir('commencer', { duree, bruits, mem: reprise?.mem, vite: accord.vite }); deux.catch(() => 0); const P = await lui; await deux; await (accord.gpu ? reserve.oter('plume-e8.bin') : reserve.jeter('encoder_model_q4.onnx_data'));
    const vues = new Set(), ouie = { bloc: (a, clair) => ouir('bloc', { a, clair }), marquer: (a, b) => ouir('marquer', { a, b }), versions: (x, peu) => ouir('versions', { x, peu }, [x.buffer]), isoler: sobre ? null : (v, x, a, b) => ouir('isoler', { v, a, b, ...(vues.has(v) ? {} : (vues.add(v), { x })) }), fines: (L, fin) => ouir('fines', { L, fin }) }, E = new Ecriture({ ouie, plume: P, source: new Source(son, bruits, duree), duree, langues, lexique, musique }, reprise), S = [...(phrases || [])]; postMessage({ evt: 'pret', part: E.part });
    if (voix?.length && !sobre) { E.nets = []; for (const v of voix) { const x = Float32Array.from(v, q => q / 32768), e = await ouir('inscrire', { x, peu: 1 }).catch(() => null); if (e?.length && x.length > 40000) E.nets.push({ x, E: e }); } }
    for (;;) { if (grandeOreille && E.plume === P && (E.phase === 2 || E.a >= E.T)) { postMessage({ evt: 'reveil' }); E.plume = await grande(); postMessage({ evt: 'pret', part: E.part }); } const L = await E.avancer(o => postMessage({ evt: 'avance', phase: E.phase, ...o })); if (!L) break; S.push(...L); postMessage({ evt: 'etape', part: E.part, l: L, etat: E.etat() }); } await E.rassembler(); postMessage({ evt: 'demeler' }); E.rendre(S);
    const murmures = E.murmures(S), modeles = ancres && await E.modeles(ancres).catch(x => (console.warn(x), null)), verdict = modeles?.length ? await E.retrouver(modeles, ancres.avant, autour) : await E.demeler({ temoins: await temoins(), combien, seuls, sobre, autour, sur: part => postMessage({ evt: 'demeler', part }) }), { qui, proches, voix: V, liens, source, groupes, apart } = verdict; const lignes = E.propre(S, verdict); for (const l of lignes) if (l.x) l.dt = douter(l, await rangsDe(l.l || 'fr')); recouper(lignes); return { lignes, prises: E.prises, murmures, qui, voix: V, proches, liens, source, groupes, apart, bruits: E.didascalies(), ...(modeles?.length ? { modeles: modeles.map(m => m.slice(0, 51)) } : {}) };
  },
  /** pendant l'enregistrement : le premier passage, sur ce qui est déjà là. Rend l'état, ou rien s'il n'y a pas encore un morceau entier de plus */
  async devancer({ duree, langues, neuf }) {
    if (neuf || !pret.avance) { await regler(2); const P = await plume(); await ouir('commencer', { duree, bruits: [-60], vite: accord.vite }); pret.avance = new Ecriture({ ouie: { bloc: a => ouir('bloc', { a, clair: false }) }, plume: P, source: new Source(son, [-60], duree), duree, langues }); } else await ouir('allonger', { duree });
    const E = pret.avance; E.allonger(duree); let n = 0; while (await E.avancer()) n++; return n ? E.etat() : null;
  },
  reconnaitre: async ({ prises, inscrits }) => reconnaitre(prises, inscrits, await temoins()),
  /** relire un court extrait, dans une langue imposée ou non : sert quand on corrige à l'oreille */
  async relire({ x, bruit, langue }) { await regler(); const P = await plume(), R = []; for (const y of [x, eclaircir(x, bruit)]) { const E = await P.entendre(y); if (!E) continue; const r = await P.ecrire(E, langue || null); E.fin(); if (r.x && !R.includes(r.x)) R.push(r.x); } return R; },
  /** lequel de ces textes colle le mieux au son ? */
  async trancher({ x, langue, textes }) { await regler(); const P = await plume(), E = await P.entendre(x); if (!E) return null; const R = []; for (const t of textes) R.push(await P.peser(E, langue, P.jetons(t))); E.fin(); return R; },
  async traduire({ textes }) { await regler(); const { Dictionnaire } = await import('./traduction.js'); const D = await (pret.dico ||= (async () => new Dictionnaire(ort, await session(ort, 'dico-e.onnx'), await session(ort, 'dico-d.onnx'), await reserve.json('dico-mots.json')))()); const R = []; for (const [k, t] of textes.entries()) { R.push(await D.traduire(t)); postMessage({ evt: 'traduit', k: k + 1, n: textes.length }); } return R; },
  async liberer() { for (const k of ['plume', 'dico']) { const p = await pret[k]?.catch?.(() => null); delete pret[k]; if (!p) continue; for (const s of [p.enc, p.dec]) await s?.release?.(); } },
};
onmessage = async e => {
  const m = e.data; if (m.son) { attente.get(m.son)?.(m.x); attente.delete(m.son); return; }
  try { postMessage({ n: m.n, r: await FAIRE[m.quoi](m) }); } catch (x) { console.error(x); postMessage({ n: m.n, err: String(x?.message || x) }); }
};
postMessage({ bonjour: 1 });
