// L'atelier de l'ouïe : il tourne à côté de celui qui écrit, pour que les deux avancent en même temps.
import './verrou.js';
import { Ouie } from './ouie.js';
import { empreinte } from './ecoute.js'; import { oreilleFine } from './fine.js'; import { isoleur } from './isoler.js';
import { Source } from './signal.js';
import { versionsDe } from './versions.js';
import { FILS, leger, moteur, session } from './moteur.js';
let ort, O = null; const pret = {}, attente = new Map(); let nSon = 0; const son = (a, b) => new Promise(r => { const k = ++nSon; attente.set(k, r); postMessage({ veut: k, a, b }); });
const reveil = async vite => ort ||= await moteur(FILS.ouie, { vite }), marque = () => pret.marque ||= session(ort, 'empreinte.onnx');
const FAIRE = {
  async commencer({ duree, bruits, mem, vite }) {
    await reveil(vite); const sur = p => postMessage({ evt: 'allege', p }), voix = await (pret.voix ||= leger(ort, 'voix8', sur)), m = await marque(), sons = await (pret.sons ||= session(ort, 'bruits.onnx'));
    O = new Ouie({ ort, voix, marque: m, sons, source: new Source(son, bruits, duree), T: Math.floor(duree / 160), mem });
  },
  allonger({ duree }) { O.T = Math.floor(duree / 160); O.source.n = duree; },
  bloc: ({ a, clair }) => O.bloc(a, clair),
  marquer: ({ a, b }) => O.marquer(a, b),
  versions: ({ x, peu }) => O.versions(x, peu),
  /** deux personnes parlent à la fois : la voix v seule, de a à b (en secondes). x : trois secondes où elle est seule, la première fois. Rien si le modèle n'est pas là. */
  async isoler({ v, x, a, b }) { try { const I = await (pret.duo ||= isoleur(ort)), L = O.connues ||= {}; if (x) L[v] = I.apprendre(x); return L[v] ? await I.garder(await O.source.extrait(a, b), await L[v]) : null; } catch (e) { console.warn('isoler', e.message); return null; } },
  /** l'oreille fine, sur quelques moments choisis */
  async fines({ L, fin }) { const F = await (pret.fine ||= oreilleFine(ort)), R = []; for (const [a, b] of L) R.push(await F.marquer(await O.source.extrait(a, b))); if (fin) { await F.s.release?.(); delete pret.fine; } return R; },
  async empreinte({ x, vite }) { await reveil(vite); return empreinte(ort, await marque(), x); },
  async inscrire({ x, peu, vite }) { await reveil(vite); return versionsDe(ort, await marque(), x, peu); },
};
onmessage = async e => { const m = e.data; if (m.son) { attente.get(m.son)?.(m.x); attente.delete(m.son); return; } try { postMessage({ n: m.n, r: await FAIRE[m.quoi](m) }); } catch (x) { console.error(x); postMessage({ n: m.n, err: String(x?.message || x) }); } };
postMessage({ bonjour: 1 });
