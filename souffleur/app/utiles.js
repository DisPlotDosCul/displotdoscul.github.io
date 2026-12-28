/* ── les questions les plus utiles d'abord ──────────────────
   Chaque mot a sa probabilité d'être faux (l.dt). Une réplique vaut donc les erreurs qu'on y attend, et celles que sa réponse réglera ailleurs.
   Mesuré sur seize dialogues dont on connaît le texte : cinq réponses corrigent 15 % des erreurs, contre 9 % dans l'ordre de la pièce. */
const Utiles = {
  passees: new Set(), n: 0,
  nus: s => s.split(/\s+/).filter(m => m[0] !== '[' && /[\p{L}\p{N}]/u.test(m)).map(m => net(m).join(' ')),
  /** les mots de chaque réplique avec leur doute, ou null si le texte a bougé depuis */
  mots(l) { if (!l.dt || !l.o) return null; const M = this.nus(l.o); return M.length === l.dt.length ? M : null; },
  /** les répliques à vérifier, de la plus utile à la moins utile ; ailleurs : combien d'autres passages sa réponse peut régler */
  liste() {
    const V = aVerifier().filter(l => !trou(l)), ou = new Map(), G = []; for (const l of V) { const M = this.mots(l); if (M) M.forEach((m, k) => { if (m.length > 3 && l.dt[k] >= 15) { if (!ou.has(m)) ou.set(m, new Map()); ou.get(m).set(l.i, l.dt[k]); } }); }
    for (const l of V) { const M = this.mots(l), autres = new Set(); let g = l.dt ? l.dt.reduce((s, d) => s + d, 0) / 100 : .8; if (M) for (const [k, m] of M.entries()) if (l.dt[k] >= 15 && ou.has(m)) for (const [i, d] of ou.get(m)) if (i !== l.i && !autres.has(i)) { autres.add(i); g += d / 200; } if (l.q?.includes('proche') || l.q?.includes('passe')) g += .5; G.push({ l, g, autres: autres.size, passee: this.passees.has(l.i) }); }
    return G.sort((a, b) => a.passee - b.passee || b.g - a.g);
  },
  dansOrdre: () => reglages.lire().suite === 1,
  /** la prochaine question ; rien quand il n'y en a plus */
  suivante(l) { const V = this.liste().filter(x => x.l !== l); return V[0]?.passee ? null : V[0]?.l; },
  /** Un mot vérifié ici est bien plus souvent juste ailleurs (84 fois sur 100 au lieu de 38) : les autres passages où il était douteux n'ont plus à être montrés. Rend combien de répliques n'ont plus besoin de personne. */
  confirmer(l) {
    const S = new Set(this.nus(l.o || '').filter(m => m.length > 3)), av = new Set(aVerifier()); if (!S.size) return 0;
    for (const x of P.l) { if (x === l || x.k !== 'r' || !x.dt) continue; const M = this.mots(x); if (M) M.forEach((m, k) => { if (S.has(m) && x.dt[k] >= 15) x.dt[k] = Math.round(x.dt[k] * .35); }); } const ap = new Set(aVerifier()); return [...av].filter(x => x !== l && !ap.has(x)).length;
  },
  /** l'en-tête d'une question : pourquoi celle-ci, et combien il en reste */
  dire(l) { const V = this.liste(), x = V.find(y => y.l === l); if (!x) return null; const n = V.length; return el('p', { class: 'utile', role: 'status' }, el('b', {}, n > 1 ? `Encore ${n} à vérifier` : 'La dernière à vérifier'), x.autres ? ` Ta réponse aide aussi ${x.autres} ${x.autres > 1 ? 'autres répliques' : 'autre réplique'}.` : ''); },
};
