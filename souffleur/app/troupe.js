'use strict';
/* ── la même personne, d'une pièce à l'autre ────────────────
   Un personnage n'est pas une personne : Ana peut jouer trois rôles, avec trois noms et trois têtes. Chaque rôle peut donc dire qui le joue (q.carte : une carte du carnet).
   Le nom et la tête du rôle ne changent jamais tout seuls. Rien n'est cherché sans qu'on le demande, et rien ne quitte l'appareil. */
const Troupe = {
  carte(q) { return q?.carte ? Carnet.d?.gens.find(g => g.id === q.carte) || null : null; },
  /** l'empreinte moyenne de chaque rôle d'une pièce ; null si son enregistrement est verrouillé */
  async empreintes(p, id2) {
    const E = p.voix ? await Voute.sortir('v/' + id2, id2, true).catch(() => null) : null; if (!E) return null; const { moyenne } = await import('../ateliers/ecoute.js'), S = {}; E.forEach((x, i) => { const k = p.voix[i]; if (k && x.e && x.d >= .7 && !x.m && !p.livrets?.[k]) (S[k] ||= []).push([x.e, Math.min(6, x.d)]); });
    const O = {}; for (const k in S) if (p.qui[k] && !p.qui[k].hors && S[k].reduce((s, x) => s + x[1], 0) > 2) O[k] = moyenne(S[k]); return O;
  },
  /** la carte apprend cette façon de parler */
  async nourrir(g, e) { if (!e) return; const { pareil } = await import('../ateliers/ecoute.js'), E = g.E ||= g.e ? [g.e] : []; g.e ||= e; if (!E.some(v => pareil(v, e) > .95)) E.push(e); if (E.length > 72) E.splice(17, E.length - 72); },
  async lier(k, g, e) {
    const q = P.qui[k]; if (q.carte && q.carte !== g.id) await this.delier(k, e); const M = (await Voute.sortir('m/' + P.id, P.id, true).catch(() => null))?.[k]; q.carte = g.id; if (q.n.length === 1) q.n = g.nom; if (!q.tete && g.tete) q.tete = g.tete; await this.nourrir(g, e ?? (await this.empreintes(P, P.id).catch(() => null))?.[k]); for (const m of M || []) await this.nourrir(g, m); await Carnet.garder(); misenpage(); sauver();
  },
  /** on s'était trompé : la carte oublie ce que ce rôle lui avait appris */
  async delier(k, e) { const q = P.qui[k], g = this.carte(q), v = e ?? (await this.empreintes(P, P.id).catch(() => null))?.[k]; delete q.carte; if (g?.E?.length > 1 && v) { const { pareil } = await import('../ateliers/ecoute.js'), M = [v, ...((await Voute.sortir('m/' + P.id, P.id, true).catch(() => null))?.[k] || [])], E = g.E.filter(x => !M.some(m => pareil(x, m) > .985)); if (E.length) { g.E = E; if (!E.includes(g.e)) g.e = E[0]; await Carnet.garder(); } } misenpage(); sauver(); },
  /** une nouvelle personne : son vrai prénom, et son accord */
  nouvelle(nom, retour, faire) {
    let oui = false; const c = el('input', { class: 'champ grand', value: nom || '', maxlength: 20, placeholder: 'Son vrai prénom', autocomplete: 'off', autocapitalize: 'words', 'aria-label': 'Son vrai prénom', oninput: () => voir() }), b = el('button', { class: 'principal', onclick: async () => { const d = await Carnet.lire(), n = c.value.trim(), vu = d.gens.find(g => g.nom.toLowerCase() === n.toLowerCase()), g = vu || { id: id(), nom: n, c: d.gens.length % 10, tete: null }; if (!vu) d.gens.push(g); await faire(g); } }, 'Retenir'), voir = () => { b.disabled = !c.value.trim() || !oui; };
    volet('Qui est-ce ?', [c, el('label', { class: 'accord' }, el('input', { type: 'checkbox', id: 'accord-carte', onchange: e => { oui = e.target.checked; voir(); } }), el('span', {}, 'Cette personne accepte que je garde l’empreinte de sa voix, ici')), el('div', { class: 'pied' }, b)], { retour }); voir(); c.focus();
  },
  /** qui joue ce rôle ? aussi : un autre rôle de la même personne, dans cette pièce */
  async quiJoue(k, retour, aussi) {
    const q = P.qui[k], d = await Carnet.lire(), moi = (await this.empreintes(P, P.id).catch(() => null)) || {}, { pareil } = await import('../ateliers/ecoute.js'), e = moi[k], S = new Map(d.gens.map(g => [g, e && (g.E || g.e) ? Math.max(...(g.E || [g.e]).map(v => pareil(v, e))) : 0])), L = [...d.gens].sort((a, b) => S.get(b) - S.get(a));
    const choisir = async g => { await this.lier(k, g, e); if (aussi) await this.lier(aussi, g, moi[aussi]); mot(`${q.n === g.nom ? g.nom : `${q.n}, joué par ${g.nom}`} : c’est retenu.`); retour(); };
    volet(`Qui joue ${q.n} ?`, [el('div', { class: 'choix-tetes' }, L.map((g, i) => el('button', { class: 'convive', 'aria-pressed': q.carte ? String(q.carte === g.id) : null, onclick: () => choisir(g) }, medaillon({ n: g.nom, c: g.c, tete: g.tete }, 58), el('span', {}, g.nom, !i && S.get(g) > .45 ? el('small', { class: 'gris' }, 'voix proche') : null))), el('button', { class: 'convive ajout', onclick: () => this.nouvelle(q.n.length > 1 ? q.n : '', () => this.quiJoue(k, retour, aussi), choisir) }, el('i', {}, ic('plus', 26)), el('span', {}, 'Quelqu’un d’autre'))),
      q.carte ? lien('fermer', 'Oublier ce lien', 'Le rôle reste, la personne aussi', async () => { await this.delier(k, e); retour(); }) : null], { retour });
  },
  /** les mêmes voix dans les autres pièces, sur demande. On propose ; c'est toi qui dis oui. */
  async chercher(retour) {
    if (!await Voute.pret()) return; mot('Je compare les voix…', 60000); const p = P, d = await Carnet.lire(), { pareil } = await import('../ateliers/ecoute.js'), moi = await this.empreintes(P, P.id) || {}, C = [], pris = new Set(); let closes = 0;
    for (const k in moi) if (!P.qui[k].carte) for (const g of d.gens) { const s = Math.max(0, ...(g.E || [g.e]).filter(Boolean).map(v => pareil(v, moi[k]))); if (s > .45) C.push({ s: s + .03, k, g }); }
    for (const f of Bibli.L.filter(f => f.id !== p.id && f.etat === 'pret' && !f.muet).slice(0, 15)) { const x = await coffre.sortir('p/' + f.id).catch(() => null), E = x && await this.empreintes(x, f.id); if (P !== p) return; if (x?.voix && !E) closes++; for (const j in E || {}) if (!x.qui[j].carte) for (const k in moi) if (!P.qui[k].carte) { const s = pareil(E[j], moi[k]); if (s > .5) C.push({ s, k, f, j, q: x.qui[j], e: E[j] }); } }
    $('#mot').hidden = true; const L = C.sort((a, b) => b.s - a.s).filter(c => !pris.has(c.k) && pris.add(c.k)), suite = i => {
      const c = L[i]; if (!c) return retour(); const q = P.qui[c.k], autre = c.g ? { n: c.g.nom, c: c.g.c, tete: c.g.tete } : c.q, oui = async g => { await this.lier(c.k, g, moi[c.k]); if (c.f) { await this.nourrir(g, c.e); await Carnet.garder(); const x = await coffre.sortir('p/' + c.f.id); if (x?.qui[c.j]) { x.qui[c.j].carte = g.id; if (x.qui[c.j].n.length === 1) x.qui[c.j].n = g.nom; await coffre.garder('p/' + c.f.id, x); const e = c.f.etat; await Bibli.noter(Object.assign(x, { id: c.f.id })); c.f.etat = e; } } suite(i + 1); };
      volet('La même personne ?', [el('div', { class: 'duo-voix' }, el('div', {}, medaillon(q, 76), el('b', {}, q.n.length > 1 ? q.n : 'Voix ' + q.n), el('small', { class: 'gris' }, 'dans cette pièce'), REC.la ? el('button', { class: 'rond', 'aria-label': 'Entendre ' + q.n, onclick: e => Ecoute.lancer(e.currentTarget, () => entendre(c.k)) }, ic('son')) : null), el('div', {}, medaillon(autre, 76), el('b', {}, autre.n), el('small', { class: 'gris' }, c.f ? `dans « ${typo(c.f.titre)} »` : 'que tu connais déjà'))),
        el('p', { class: 'dit' }, c.s > .65 ? 'Les voix se ressemblent beaucoup.' : 'Les voix se ressemblent un peu.'), el('div', { class: 'pied' }, el('button', { class: 'puce', onclick: () => suite(i + 1) }, 'Non'), el('button', { class: 'principal', onclick: () => c.g ? oui(c.g) : this.nouvelle([q.n, autre.n].find(n => n.length > 1) || '', () => suite(i), oui) }, 'Oui'))], { retour, sur: () => taire() });
    };
    if (!L.length) { retour(); return mot(closes ? 'Rien trouvé. Des pièces sont verrouillées : ouvre-les d’abord.' : 'Aucune voix d’une autre pièce ici.', 7000); } suite(0);
  },
  /** une personne et tous ses rôles */
  async personne(g) {
    const d = await Carnet.lire(), R2 = Bibli.L.flatMap(f => (f.joue || []).filter(x => x[0] === g.id).map(x => [f, x[1]]));
    volet(g.nom, [el('div', { class: 'entete-perso' }, el('button', { class: 'tetier', 'aria-label': 'Changer sa tête', onclick: () => choisirTete({ n: g.nom, c: g.c, tete: g.tete }, async t => { g.tete = t; await Carnet.garder(); this.personne(g); }, { titre: 'Sa tête', retour: () => this.personne(g) }) }, medaillon({ n: g.nom, c: g.c, tete: g.tete }, 84), el('span', { class: 'crayon' }, ic('photo', 18))), el('div', {}, el('label', { class: 'etq', for: 'nom-carte' }, 'Prénom'), el('input', { class: 'champ', id: 'nom-carte', maxlength: 20, value: g.nom, onchange: async e => { g.nom = e.target.value.trim() || g.nom; await Carnet.garder(); } }))),
      el('p', { class: 'etq' }, R2.length > 1 ? `Ses ${R2.length} rôles` : R2.length ? 'Son rôle' : 'Aucun rôle pour l’instant'), ...R2.map(([f, n]) => lien('livre', n === g.nom ? 'En personne' : n, f.titre, () => { fermer(); ouvrirPiece(f.id); })),
      lien('partager', 'Emporter sa carte', 'Pour un autre appareil', () => Carnet.emporter(g)), lien('gomme', 'Oublier sa voix', 'Ses rôles restent dans les pièces', () => demander(`Oublier la voix ${deNom(g.nom)} ?`, 'Je ne la reconnaîtrai plus. Ses pièces ne changent pas.', 'Oublier', async () => { d.gens.splice(d.gens.indexOf(g), 1); await Carnet.garder(); Carnet.cartes(); }))], { retour: () => Carnet.cartes() });
  },
};
