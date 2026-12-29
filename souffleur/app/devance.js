/* ── prendre de l'avance ────────────────────────────────────
   Pendant qu'on enregistre, téléphone branché, l'appli fait déjà son premier passage : reconnaître les voix, et lire de longs morceaux. C'est environ un tiers du travail,
   au même mot près que si elle l'avait fait après. L'enregistrement passe avant tout : au moindre signe de fatigue, elle s'arrête. */
const Devance = {
  f: null, stop: false, fin: null,
  /** branché, assez de mémoire, déjà une pièce écrite sur cet appareil, et jamais d'arrêt brutal pendant une avance */
  async peut() {
    const r = reglages.lire(); if (r.devance === 'non' || !r.allure || Plumes.f || Arrivages.f || !crossOriginIsolated || (navigator.deviceMemory ?? 0) < (grandOrdi() ? 4 : 8)) return false;
    const b = await navigator.getBattery?.().catch(() => null); if (!b?.charging) return false; const { json } = await import('../ateliers/reserve.js'), a = await json('accord.json').catch(() => null); return a?.v === 3 && !(a.n < 3) && !!(await Oreille.presents().catch(() => ({}))).oreille;
  },
  /** appelée toutes les deux secondes par la garde du micro ; ne fait rien tant qu'il n'y a pas une minute de plus à lire */
  veiller(f, rang) { if (this.f || this.stop === f.id || rang.k < 8 || rang.k - (this.vu || 0) < 6) return; this.vu = rang.k; this.fin = this.avancer(f, rang).catch(x => { if (x.message !== 'arrêt') console.warn('avance', x); this.stop = f.id; }).finally(() => { this.f = null; const r = reglages.lire(); if (r.devance === 1) reglages.garder({ devance: 0 }); }); },
  async avancer(f, rang) {
    if (!await this.peut()) return; this.f = f; reglages.garder({ devance: 1 }); /* si l'appli tombe maintenant, on ne recommencera pas sur cet appareil */ await signalPret; const L = reglages.lire().langues || ['fr', 'es'], cle = coffre.cle;
    while (this.f === f && Micro.rang === rang && this.stop !== f.id) {
      await rang.file; const n = rang.k * MORCEAU; if (!(n - (this.lu || 0) > 40 * SR)) { await dodo(3000); continue; } const t = performance.now(), n0 = rang.n; if (!Oreille.bobine) Oreille.bobine = new Bobine(f.id, n, null, true); Oreille.bobine.n = n;
      const e = await Oreille.demander('devancer', { duree: n, langues: L, neuf: !this.lu }); this.lu = n; if (this.f !== f || this.stop === f.id) return; if (e) { await coffre.garder('e/' + f.id, { v: 2, devance: 1, langues: L, lignes: [], part: 0, etat: e }, cle); this.fait = e.a * .01; }
      const ecoule = (performance.now() - t) / 1000, recu = (rang.n - n0) / SR; if (Micro.etat === 'enregistre' && ecoule > 8 && recu < .9 * ecoule - 1) { console.warn('avance : le micro prend du retard'); this.stop = f.id; } /* il manque du son : on lui laisse toute la place */
    } Oreille.tuer('arrêt');
  },
  /** l'écriture, une importation ou la fin de l'enregistrement reprennent l'atelier */
  async arreter() { const f = this.f; if (f) { this.stop = f.id; Oreille.tuer('arrêt'); await this.fin; } this.lu = this.vu = 0; this.stop = false; },
};
{ const r = reglages.lire(); if (r.devance === 1) reglages.garder({ devance: 'non' }); }
