// L'ouïe : qui parle et quand, à qui est cette voix, quels bruits autour. Elle travaille en avance sur l'écriture, dans son propre atelier.
import { Oreille, PAS_BLOC, empreinte } from './ecoute.js';
import { sonder } from './bruits.js';
import { versionsDe } from './versions.js';
export class Ouie {
  /** o : { ort, voix, marque, sons, source, T (trames de 10 ms), mem } */
  constructor(o) { Object.assign(this, o); this.o = new Oreille(o.ort, o.voix, o.mem); this.file = Promise.resolve(); }
  /** une demande à la fois, dans l'ordre : la mémoire des voix en dépend */
  tour(f) { const r = this.file.then(f); this.file = r.catch(() => 0); return r; }
  /** Le morceau de 27 s qui commence à la trame a. Premier passage : son brut, et les bruits, une note par seconde.
      Second passage (clair) : on se souvient des voix, et on réécoute tout avec les voix lointaines remontées. */
  bloc(a, clair) {
    return this.tour(async () => {
      if (clair && !a) this.o.retenir(); const R = await this.o.bloc((i, j) => this.source.morceau(i, j, clair), a, this.T), O = { R, mem: this.o.etat() }; if (clair || !this.sons) return O;
      const n = Math.ceil(this.T * .01), i = a ? Math.min(n, Math.ceil(a * .01) + 1) : 0, j = Math.min(n, Math.ceil(Math.min(this.T, a + PAS_BLOC) * .01) + 1); if (j > i) O.B = { i, x: await sonder(this.ort, this.sons, (p, q) => this.source.son(p, q), i, j) }; return O;
    });
  }
  /** la même voix, entendue de plusieurs façons */
  versions(x, peu) { return this.tour(() => versionsDe(this.ort, this.marque, x, peu)); }
  /** l'empreinte de la voix entendue de a à b, en secondes */
  marquer(a, b) { return this.tour(async () => empreinte(this.ort, this.marque, await this.source.extrait(a, b))); }
}
