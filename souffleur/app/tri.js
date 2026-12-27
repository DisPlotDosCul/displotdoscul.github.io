/* ── trier les voix ─────────────────────────────────────────
   L'appli propose, la personne décide, et peut revenir dessus quand elle veut. Chaque réplique garde la voix d'origine où on l'a entendue (l.s) :
   réunir deux voix, ou changer d'avis sur le nombre de personnes, n'efface donc jamais rien.
   P.src : la voix d'origine de chaque prise ; P.liens : à quel point deux voix d'origine semblent être la même personne ; P.combien : le nombre de personnes, dit par quelqu'un */
/** combien de personnes ? Tout tient sur une ligne. n : 0 quand on ne sait pas */
function nombres(n, sur, sansSavoir) {
  const N = [...(sansSavoir ? [0] : []), 1, 2, 3, 4, 5, 6, 7, 8], g = el('div', { class: 'nombres', role: 'radiogroup', 'aria-label': 'Nombre de personnes' }), voir = () => g.replaceChildren(...N.map(k => el('button', { role: 'radio', 'aria-checked': String(k === n), 'aria-label': k ? k + (k > 1 ? ' personnes' : ' personne') : 'Je ne sais pas', onclick: () => { n = k; voir(); sur(k); } }, k ? String(k) : '?')), el('button', { 'aria-label': 'Une personne de plus', 'aria-checked': String(n > 8), role: 'radio', onclick: () => { n = Math.max(9, Math.min(20, n + 1)); voir(); sur(n); } }, n > 8 ? String(n) : '+')); voir(); return g;
}
/** des morceaux du vrai enregistrement à la suite ; un second appui arrête */
function boutonVoix(bouts, c, nom, bob) {
  let on = false; const b = el('button', { class: 'ecouter-voix', c, 'aria-label': 'Entendre ' + nom, onclick: async () => { if (on) return taire(); on = true; dessin(); for (const [a, z] of bouts) { if (!on || !b.isConnected) break; let coupe = false; await new Promise(r => { ecouterReel(a, z, { bob, ecl: !bob, sur: t => { if (t == null && lecteur.ended === false) coupe = true; } }).then(r); }); if (coupe) break; } on = false; dessin(); } }), dessin = () => { b.replaceChildren(ic(on ? 'pause' : 'lire', 26)); }; dessin(); return b;
}
const enSecondes = t => t < 60 ? Math.max(1, Math.round(t)) + ' s' : mmss(t);
const Tri = {
  /** les pièces d'avant ne savaient pas d'où venait chaque réplique : la personne à qui elle était donnée en tient lieu */
  marquer() { if (!P.l.some(l => l.s != null)) for (const l of P.l) if (l.k === 'r' && !l.sec) l.s = l.p; },
  voix() { const M = new Map(); for (const l of P.l) { if (l.k !== 'r' || l.s == null || l.sec) continue; let v = M.get(l.s); if (!v) M.set(l.s, v = { s: l.s, L: [], t: 0, q: {} }); const t = l.b != null ? Math.max(.1, l.b - l.a) : 1; v.L.push(l); v.t += t; v.q[l.p] = (v.q[l.p] || 0) + t; } return [...M.values()].map(v => ({ ...v, p: Object.entries(v.q).sort((a, b) => b[1] - a[1])[0][0] })).sort((a, b) => b.t - a.t); },
  /** ce qu'il faut entendre pour reconnaître quelqu'un : trois moments nets, assez longs */
  moments: L => L.filter(l => l.b != null && l.b - l.a > .3 && !l.muet).map(l => [(l.e ? -3 : 0) + (l.q?.length ? -1 : 0) + Math.min(4, l.b - l.a), l]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(([, l]) => [Math.max(0, l.a - .08), Math.min(l.a + 4.5, l.b + .12)]),
  donner(s, k) { avant(); for (const l of P.l) if (l.k === 'r' && l.s === s && !l.fixe) l.p = k; if (P.voix) P.voix = P.voix.map((q, i) => q && (P.src ? P.src[i] === s : q === s) ? k : q); P.trie = 1; this.nettoyer(); misenpage(); sauver(); },
  /** quelqu'un sans nom et sans réplique n'est personne */
  nettoyer() { const la = new Set(P.l.filter(l => l.k === 'r').map(l => l.p)); for (const k of Object.keys(P.qui)) if (!la.has(k) && !P.livrets?.[k]) delete P.qui[k]; if (P.voix) P.voix = P.voix.map(q => P.qui[q] ? q : null); P.proches = (P.proches || []).filter(([a, b]) => P.qui[a] && P.qui[b]); },
  ouvrir(retour) {
    arreter(); this.marquer(); const V = this.voix(), K = gens(), nom = v => P.qui[v.p]?.hors ? 'cette voix' : P.qui[v.p].n, haut = $('#volet').scrollTop, encore = $('#volet').getAttribute('aria-label') === 'Trier les voix' && !$('#volet').hidden, donner = (v, k) => { this.donner(v.s, k); this.ouvrir(retour); };
    volet('Trier les voix', [
      el('ul', { class: 'tri' }, V.map(v => { const l = [...v.L].filter(l => tx(l).o && !cache(l)).sort((a, b) => Math.abs(tx(a).o.length - 60) - Math.abs(tx(b).o.length - 60))[0], q = P.qui[v.p]; return el('li', { c: q.hors ? 9 : q.c },
        el('div', { class: 'extrait' }, REC.la ? boutonVoix(this.moments(v.L), q.hors ? 9 : q.c, nom(v)) : null, el('p', {}, l ? '« ' + typo(tx(l).o.length > 88 ? tx(l).o.slice(0, 84).replace(/\s+\S*$/, '') + '…' : tx(l).o, l.l) + ' »' : 'Une voix sans texte', el('small', {}, `${v.L.length} ${v.L.length > 1 ? 'répliques' : 'réplique'}, ${enSecondes(v.t)}`))),
        el('div', { class: 'a-qui', role: 'radiogroup', 'aria-label': 'Qui est-ce ?' }, K.map(([k, z]) => el('button', { role: 'radio', 'aria-checked': String(k === v.p), 'aria-label': z.n, c: z.c, onclick: () => k !== v.p && donner(v, k) }, medaillon(z, K.length > 6 ? 36 : 44), z.n !== k && K.length < 6 ? el('span', {}, z.n) : null)),
          el('button', { class: 'autre-voix', 'aria-label': 'Quelqu’un d’autre', onclick: () => donner(v, ajouterPerso()) }, el('i', {}, '+'), K.length < 5 ? el('span', {}, 'autre') : null), el('button', { class: 'autre-voix', role: 'radio', 'aria-checked': String(!!q.hors), 'aria-label': 'La musique, la télé : personne', onclick: () => { P.qui[MUS] ||= { ...nouveau(9), n: 'La musique', hors: 1 }; donner(v, MUS); } }, el('i', {}, '♪'), K.length < 5 ? el('span', {}, 'personne') : null))); })),
      el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: () => retour ? retour() : fermer() }, 'C’est bon'))], { retour, annul: true, sur: () => taire() }); if (encore) $('#volet').scrollTop = haut;
  },
  /** on sait combien on était : tout est redistribué à partir des voix d'origine. Les noms, les têtes et ce qu'on a rendu à la main restent. */
  async compter(n) {
    const p = P; this.marquer(); const E = await Voute.sortir('v/' + P.id, P.id).catch(() => undefined); if (P !== p || E === null) return; if (!E || !P.voix) { P.combien = n; sauver(); if (n < gens().length) return this.ouvrir(distribution); return mot('Il me faut réécouter l’enregistrement pour trouver quelqu’un de plus.', 9000, REC.la ? ['Réanalyser', () => this.reanalyser()] : null); }
    const { ajuster } = await import('../ateliers/attribution.js'), la = P.voix.map((q, i) => q && P.qui[q] && !P.qui[q].hors ? P.src?.[i] ?? q : null); let neufs = 0; const W = ajuster(E, la, n, () => 'neuf' + neufs++, { source: P.src, liens: P.liens }), T = {}, vers = {}, pris = new Set(), dure = i => E[i].b - E[i].a; avant();
    W.forEach((w, i) => { const q = P.voix[i]; if (w != null && q && P.qui[q]) { const t = T[w] ||= {}; t[q] = (t[q] || 0) + dure(i) * (P.qui[q].n !== q ? 2 : 1); } }); for (const [t, w, q] of Object.entries(T).flatMap(([w, o]) => Object.entries(o).map(([q, t]) => [t, w, q])).sort((a, b) => b[0] - a[0])) if (!(w in vers) && !pris.has(q)) { vers[w] = q; pris.add(q); } for (const w of new Set(W)) if (w != null && !(w in vers)) vers[w] = ajouterPerso();
    const S = {}; W.forEach((w, i) => { if (w == null) return; const s = P.src?.[i] ?? P.voix[i], o = S[s] ||= {}; o[vers[w]] = (o[vers[w]] || 0) + dure(i); }); const majeur = s => S[s] && Object.entries(S[s]).sort((a, b) => b[1] - a[1])[0][0];
    for (const l of P.l) if (l.k === 'r' && !l.fixe && !l.sec && !P.qui[l.p]?.hors) l.p = l.n != null && W[l.n] != null ? vers[W[l.n]] : majeur(l.s) || l.p; P.voix = P.voix.map((q, i) => W[i] != null ? vers[W[i]] : q); P.combien = n; P.proches = []; this.nettoyer(); misenpage(); sauver(); distribution();
    const m = gens().length; if (m !== n) mot(n > m ? 'Je n’entends pas de voix plus différentes que ça.' : 'Une réplique rendue à la main garde quelqu’un de plus.', 6000); else mot(`Les répliques sont redistribuées entre ${n > 1 ? n + ' personnes' : 'une seule personne'}.`, 7000, ['Annuler', () => { annuler(); distribution(); }]);
  },

  /* ── réanalyser ── */
  /** ce qu'on sait déjà des voix : pour chaque personne, les moments où c'est bien elle, d'abord ceux qu'on a rendus à la main */
  modeles(p, n, E) {
    const K = Object.keys(p.qui).filter(k => !p.qui[k].hors && !p.livrets?.[k] && p.l.some(l => l.p === k)); if (!K.length || n && n !== K.length) return null; const O = []; for (const k of K) { const L = p.l.filter(l => l.k === 'r' && l.p === k && !l.sec && !l.muet && l.b - l.a > .5), f = L.filter(l => l.fixe && !l.e), t = f.reduce((s, l) => s + l.b - l.a, 0), sur = p.soiree || p.combien || p.trie; if (t < 2 && !sur && !E?.[k]) return null; const M = [...f.sort((a, b) => b.b - b.a - a.b + a.a), ...(t < 4 && sur ? L.filter(l => !f.includes(l)).sort((a, b) => !!a.e - !!b.e || !!a.q?.length - !!b.q?.length || b.b - b.a - a.b + a.a) : [])]; let s = 0; const R = []; for (const l of M) { if (s > 10) break; const z = Math.min(l.b, l.a + 5); R.push([l.a, z]); s += z - l.a; } if (s < 2 && !E?.[k]) return null; O.push(R); }
    const connu = p.soiree || p.combien || p.trie; return { K, L: O, avant: p.l.filter(l => l.k === 'r' && l.b > l.a && !l.sec && K.includes(l.p)).map(l => [l.a, l.b, K.indexOf(l.p), l.fixe ? 1 : connu ? .5 : .2]) };
  },
  async reanalyser(f = Bibli.fiche(P.id)) {
    if (!f) return; if (P.id === f.id) await ecrireMaintenant(); const p = await coffre.sortir('p/' + f.id); if (!p || !await coffre.lire('n/' + f.id)) return mot('L’enregistrement de cette pièce n’est plus là : il ne reste que le texte.'); const la = await Oreille.presents().catch(() => ({})), G = Object.keys(p.qui).filter(k => !p.qui[k].hors), mains = p.l.filter(l => l.k === 'r' && l.fixe).length, v = reglages.lire().allure; let n = p.combien || (p.soiree ? G.length : 0), mus = f.musique, grande = grandOrdi() && !!la.grande;
    volet('Réanalyser la pièce', [
      el('p', { class: 'etq' }, 'Vous étiez combien ?'), nombres(n, k => n = k, true), el('p', { class: 'etq' }, 'Il y avait de la musique ?'), el('div', { class: 'puces egales' }, puces('De la musique', [[0, 'Non'], [1, 'Oui'], [undefined, 'Je ne sais pas']], mus, x => mus = x)),
      grandOrdi() ? el('p', { class: 'etq' }, 'Écoute') : null, grandOrdi() ? el('div', { class: 'puces egales' }, puces('Écoute', [[false, 'Normale'], [true, 'Approfondie']], grande, x => grande = x)) : null,
      el('p', { class: 'dit' }, (mains ? `Tes corrections restent. Les ${mains > 1 ? mains + ' répliques que tu as rendues' : 'mots que tu as rendus'} à quelqu’un m’apprennent sa voix.` : 'Tes corrections restent. Rends d’abord quelques répliques à la bonne personne : elles m’apprendront sa voix.') + (v && f.duree ? ` Environ ${dureeEnMots(v * f.duree)}, et tu peux lire la pièce pendant ce temps.` : '')),
      el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: async () => { if (!await Voute.preter(f.id)) return; f.combien = n || undefined; f.musique = mus; const m = this.modeles(p, n, await Voute.sortir('m/' + f.id, f.id, true).catch(() => null)); if (m) f.ancres = m; else delete f.ancres; if (n && P.id === f.id) { P.combien = n; sauver(); await ecrireMaintenant(); } reecrire(f, grande); } }, 'Réanalyser'))], { retour: vueActuelle === 'livre' ? menu : () => Bibli.options(f) });
  },
};
