/* ── volets ─────────────────────────────────────────────── */
let choisi = null, aLaFermeture = null;
function volet(titre, corps, { cote = false, gauche = false, annul = false, sur = null, retour = null } = {}) {
  aLaFermeture?.(); aLaFermeture = sur; const v = $('#volet'); v.className = cote ? 'cote' + (gauche ? ' a-gauche' : '') : ''; v.setAttribute('aria-label', titre);
  v.replaceChildren(el('header', {}, retour ? el('button', { class: 'rond', 'aria-label': 'Retour', onclick: retour }, ic('prec')) : null, el('h2', {}, titre), annul ? el('button', { class: 'rond', 'aria-label': 'Annuler la dernière modification', onclick: annuler }, ic('annuler')) : null, el('button', { class: 'rond', 'aria-label': 'Fermer', onclick: fermer }, ic('fermer'))), ...corps.flat().filter(Boolean));
  v.hidden = false; $('#voile').hidden = cote; $('#mot').hidden = true; document.body.classList.toggle('au-travail', cote); v.scrollTop = 0; v.focus({ preventScroll: true });
}
function fermer() {
  const v = $('#volet'); if (v.hidden) return; finCorrection(); const f = aLaFermeture; aLaFermeture = null; f?.(); v.hidden = true; document.body.classList.remove('au-travail'); $('#voile').hidden = true; v.replaceChildren(); livre.style.translate = '';
  if (choisi) { const i = choisi; choisi = null; taire(); misenpage(i); sauver(); const r = R.reprise; R.reprise = null; if (r && R.edition && ligne(r)) lire(r); }
}
const puces = (nom, choix, val, sur, cl = 'puce petite') => {
  const g = el('div', { class: 'puces', role: 'radiogroup', 'aria-label': nom }, choix.map(([v, t]) => el('button', { class: cl, role: 'radio', 'aria-checked': String(v === val), onclick: e => { for (const b of g.children) b.setAttribute('aria-checked', String(b === e.currentTarget)); sur(v); } }, t))); return g;
};
const lien = (icone, t, sous, f) => el('button', { class: 'lien', onclick: f }, ic(icone), el('span', {}, t, sous ? el('small', {}, sous) : null));

/** une question simple, deux réponses */
function demander(titre, texte, oui, faire, { non = 'Non', grave = false } = {}) { volet(titre, [texte ? el('p', { class: 'dit' }, texte) : null, el('div', { class: 'pied' }, el('button', { class: 'puce', onclick: fermer }, non), el('button', { class: 'principal' + (grave ? ' grave' : ''), onclick: () => { fermer(); faire(); } }, oui))]); }
function telecharger(blob, nom) { const u = URL.createObjectURL(blob), a = el('a', { href: u, download: nom }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); mot('Fichier rangé dans tes téléchargements.'); }
const nomFichier = (t = P.titre) => (t || 'piece').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w -]+/g, ' ').replace(/\s+/g, ' ').trim() || 'piece';

function menu() {
  arreter(); const reste = P.l.filter(l => l.k === 'r' && !fr(l) && l.o && !l.f && !cache(l)).length, plein = !!P.l.length, prives = Object.entries(P.qui).filter(([k]) => P.livrets?.[k]);
  volet('Menu', [
    plein ? lien('table', 'Qui est qui', 'Les noms, les têtes, les voix', distribution) : null,
    REC.la && plein && !P.demo && aGagner(Bibli.fiche(P.id)) ? lien('micro', 'Réanalyser', aGagner(Bibli.fiche(P.id)), () => Tri.reanalyser()) : null,
    prives.length ? lien('cadenas', 'Mes tirades', 'Ce que tu as gardé pour toi', mesTirades) : null,
    reste ? lien('traduire', 'Traduire en français', reste + (reste > 1 ? ' répliques sans traduction' : ' réplique sans traduction'), () => { fermer(); traduireTout(); }) : null,
    plein ? lien('chercher', 'Chercher un mot', null, chercher) : null,
    plein ? lien('partager', 'Partager', 'Envoyer la pièce, l’imprimer', partage) : null,
    NAT.ok || NAT.la || P.demo ? null : lien('voix', 'Des voix plus naturelles', 'Dix voix de comédiens, 400 Mo une seule fois', voixNaturelles),
    REC.la && plein && gens().length ? lien('note', 'Les notes de chacun', 'Hauteurs et harmoniques, pour le jeu', () => troupeDesVoix(menu)) : null,
    plein ? el('p', { class: 'etq' }, 'Vitesse de lecture') : null, plein ? el('div', { class: 'puces egales' }, puces('Vitesse de lecture', VITESSES.map(v => [v, enFois(v)]), ALLURE.v, v => changerVitesse(v))) : null, plein ? el('p', { class: 'etq' }, 'Silences entre les répliques') : null, plein ? el('div', { class: 'puces egales' }, puces('Silences entre les répliques', [[0, 'Aucun'], [1, 'Les vrais'], [3, 'Longs']], ALLURE.s, v => { ALLURE.s = v; reglages.garder({ silences: v }); })) : null,
    plein ? el('p', { class: 'etq' }, 'Texte affiché') : null, plein ? el('div', { class: 'puces egales' }, puces('Texte affiché', [['piece', 'La pièce'], ['fidele', 'Mot à mot']], R.vue, v => { R.vue = v; misenpage(); })) : null, plein ? el('p', { class: 'dit' }, 'La pièce est mise en forme. Mot à mot montre tout ce qui a été dit.') : null,
    REC.la && plein ? el('p', { class: 'etq' }, 'Version originale, dite par') : null, REC.la && plein ? el('div', { class: 'puces egales' }, puces('Version originale, dite par', [['voix', 'Les personnages'], ['reel', 'L’enregistrement']], R.ecoute, v => { R.ecoute = v; })) : null,
    reglerTexte(),
    P.demo ? null : lien('gomme', 'Effacer cette pièce', 'Le texte, le son et les portraits', () => Bibli.effacer(P.id)),
  ]);
}
/** la taille change sous les yeux, à chaque appui ; le livre entier suit dès qu'on s'arrête */
function reglerTexte() {
  const MIN = -3, MAX = 8, B = {}, mot2 = el('span', { class: 'apercu-texte' }, 'Bonsoir !'), crans = el('span', { class: 'crans', 'aria-hidden': 'true' }, Array.from({ length: MAX - MIN + 1 }, () => el('i'))); let t0;
  const voir = () => { mot2.style.fontSize = 17 + R.t + 'px'; [...crans.children].forEach((p, i) => p.classList.toggle('on', i <= R.t - MIN)); B[-1].disabled = R.t <= MIN; B[1].disabled = R.t >= MAX; }, bouton = (t, d) => B[d] = el('button', { class: 'puce', 'aria-label': d < 0 ? 'Texte plus petit' : 'Texte plus grand', onclick: () => { R.t = clamp(R.t + d, MIN, MAX); voir(); clearTimeout(t0); t0 = setTimeout(() => { reglages.garder({ t: R.t }); if (vueActuelle === 'livre') misenpage(ou && Object.keys(ou).find(i => ou[i] === cur)); }, 260); } }, t);
  const n = el('div', { class: 'taille-texte' }, bouton('A−', -1), el('span', { class: 'milieu-texte' }, mot2, crans), bouton('A+', 1)); voir(); return el('div', {}, el('p', { class: 'etq' }, 'Taille du texte'), n);
}
/** la pièce en texte simple, comme un manuscrit */
function enTexte(seul) { let q = null; const V = aEnvoyer(seul).L, L = [P.titre || 'Sans titre', P.note, '', 'Personnages : ' + [...new Set(V.filter(l => l.k === 'r').map(l => l.p))].map(k => P.qui[k].n).join(', '), '']; for (const l of V) { if (l.k === 's') { L.push('', (l.x || '').toUpperCase(), ''); q = null; } else if (l.k === 'd') { L.push('(' + l.x + ')'); q = null; } else { const t = tx(l); if (l.p !== q) L.push('', P.qui[l.p].n.toUpperCase() + (l.j ? ', ' + l.j : '')); L.push(l.sec && !t.o ? '(garde ses mots)' : typo(t.o, t.l)); if (t.f) L.push('    ' + typo(t.f, 'fr')); q = l.p; } } return L.filter(x => x != null).join('\r\n'); }
function voixNaturelles() {
  const dit = el('p', { class: 'dit' }, 'Un comédien par personnage. Ce n’est jamais la vraie voix : juste une qui lui ressemble.'), av = el('div', { class: 'avance', hidden: true }, el('i')), b = el('button', { class: 'principal', onclick: async () => {
    b.disabled = true; av.hidden = false; try { if (!await NAT.presente()) await Oreille.installer(['troupe'], p => { av.firstChild.style.width = p * 100 + '%'; b.textContent = Math.round(p * 100) + ' %'; }); b.textContent = 'Je les réveille…'; await NAT.demarrer(); if (REC.la) { await Voute.pret(); await distribuer(); } fermer(); misenpage(); sauver(); mot('Les comédiens sont prêts.', 5000); } catch (x) { dit.textContent = ERREURS[x.message] || 'Elles n’ont pas pu démarrer : cet appareil manque de mémoire.'; b.textContent = 'Réessayer'; b.disabled = false; } } }, 'Installer les voix, 400 Mo');
  volet('Des voix plus naturelles', [dit, av, el('div', { class: 'pied' }, b)], { retour: menu }); NAT.presente().then(o => { if (o) b.textContent = 'Réveiller les voix'; });
}
function chercher() {
  const r = el('div', {}), c = el('input', { class: 'champ', id: 'mot-cherche', type: 'search', placeholder: 'Un mot, un bout de phrase', 'aria-label': 'Mot à chercher', oninput: () => {
    const m = net(c.value).join(' '), T = m.length < 2 ? [] : parlees().filter(l => net(tx(l).o + ' ' + tx(l).f).join(' ').includes(m));
    r.replaceChildren(...(m.length < 2 ? [] : T.length ? T.slice(0, 40).map(l => el('button', { class: 'autre', c: P.qui[l.p].c, style: `color:var(--c${P.qui[l.p].c})`, onclick: async () => { fermer(); await montrer(l.i); marquer(l.i); R.lu = l.i; } }, el('b', {}, P.qui[l.p].n + '. '), typo(tx(l).o, l.l))) : [el('p', { style: 'padding:12px 2px' }, 'Personne ne dit ça.')]));
  } }); volet('Chercher un mot', [c, r]); c.focus();
}

/* ── qui est qui ────────────────────────────────────────── */
/** une phrase typique de quelqu'un : assez longue, sûre, dite seule */
const typiques = k => P.l.filter(l => l.k === 'r' && l.p === k && l.b && l.o && !cache(l)).map(l => [(l.q?.length ? -2 : 0) + (l.e ? -1.5 : 0) + Math.min(4, l.b - l.a), l]).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]);
async function entendre(k) { const L = typiques(k), b = Ecoute.b; if (!REC.la || !L.length) return essai(k); for (const l of L) { await ecouterReel(l.a - .1, l.b + .15, { ecl: true }); if ($('#volet').hidden || Ecoute.b !== b) return; } }
function distribution() {
  arreter(); const K = gens().map(x => x[0]), H2 = Object.keys(P.qui).filter(k => P.qui[k].hors); volet('Qui est qui', [
    el('div', { class: 'compte' }, el('p', {}, el('b', {}, String(K.length)), K.length > 1 ? ' personnes entendues' : ' personne entendue')),
    P.demo || P.livrets ? null : el('p', { class: 'etq' }, 'Vous étiez combien ?'), P.demo || P.livrets ? null : nombres(K.length, n => n !== K.length && Tri.compter(n)),
    P.demo || !P.l.some(l => l.k === 'r') ? null : lien('voix', 'Trier les voix une par une', REC.la ? 'Écoute chacune, et rends-la à la bonne personne' : null, () => Tri.ouvrir(distribution)),
    ...(P.proches || []).filter(([a, b]) => P.qui[a] && P.qui[b]).map(([a, b]) => el('div', { class: 'proche' }, el('p', {}, `${P.qui[a].n} et ${P.qui[b].n} se ressemblent. La même personne ?`), el('div', { class: 'rang' }, el('button', { class: 'puce petite', onclick: () => { P.proches = P.proches.filter(x => x[0] !== a || x[1] !== b); sauver(); distribution(); } }, 'Non'), el('button', { class: 'puce petite', onclick: () => { reunir(b, a); distribution(); } }, 'Oui, réunir'), coffre.ouvert && !P.livrets ? el('button', { class: 'puce petite', onclick: () => { P.proches = P.proches.filter(x => x[0] !== a || x[1] !== b); sauver(); Troupe.quiJoue(a, distribution, b); } }, 'Oui, deux rôles') : null))),
    P.voix && !P.demo && coffre.ouvert && K.some(k => !P.qui[k].carte) && (Carnet.d?.gens.length || Bibli.L.some(f => f.id !== P.id && f.etat === 'pret' && !f.muet)) ? lien('table', 'Quelqu’un d’une autre pièce ?', 'Même voix, autre rôle ou autre tête', () => Troupe.chercher(distribution)) : null,
    P.apart?.length && P.apart.every(k => P.qui[k] && !P.qui[k].hors) && P.apart.length < K.length ? el('div', { class: 'proche' }, el('p', {}, typo(`${enumerer(P.apart.map(k => P.qui[k].n))} ${P.apart.length > 1 ? 'parlent' : 'parle'} en même temps que les autres, sans jamais leur répondre. Une télé, une autre table ?`)), el('div', { class: 'rang' }, REC.la ? el('button', { class: 'rond', 'aria-label': 'Écouter', onclick: e => Ecoute.lancer(e.currentTarget, () => entendre(P.apart[0])) }, ic('son')) : null, el('button', { class: 'puce petite', onclick: () => { P.apart = []; sauver(); distribution(); } }, 'Non'), el('button', { class: 'puce petite', onclick: () => Tri.ecarter(P.apart) }, 'Oui, mettre de côté'))) : null,
    el('ul', { class: 'troupe' }, K.map(k => { const q = P.qui[k], n = P.l.filter(l => l.k === 'r' && l.p === k && !l.z).length; return el('li', { c: q.c },
      el('button', { class: 'tetier', 'aria-label': 'Changer la tête de ' + q.n, onclick: () => choisirTete(q, t => { avant(); q.tete = t; misenpage(); sauver(); distribution(); }, { titre: 'La tête de ' + q.n, retour: distribution }) }, medaillon(q, 58)),
      el('span', { class: 'fiche' }, el('input', { class: 'champ', value: q.n === k ? '' : q.n, placeholder: 'Qui parle ?', maxlength: 24, autocapitalize: 'words', autocomplete: 'off', 'aria-label': 'Nom de la voix ' + k, oninput: e => { q.n = e.target.value.trim() || k; }, onchange: () => { misenpage(); sauver(); } }), el('small', {}, n + (n > 1 ? ' répliques' : ' réplique') + (Troupe.carte(q) && Troupe.carte(q).nom !== q.n ? ', joué par ' + Troupe.carte(q).nom : ''))),
      el('button', { class: 'rond', 'aria-label': 'Entendre ' + q.n, onclick: e => Ecoute.lancer(e.currentTarget, () => entendre(k)) }, ic('son')), el('button', { class: 'rond', 'aria-label': 'Régler ' + q.n, onclick: () => ouvrirPerso(k, true) }, ic('points'))); })),
    H2.length ? el('div', { class: 'etq' }, 'Mises de côté') : null, ...H2.map(k => el('div', { class: 'rang' + (k === FOND ? ' en-fond' : '') }, enFond(k) ? el('span', { class: 'note', 'aria-hidden': 'true' }, k === MUS ? '♪' : '…') : medaillon(P.qui[k], 34), el('span', { style: 'flex:1' }, P.qui[k].n === k ? 'Voix ' + k : P.qui[k].n, el('small', { class: 'gris' }, ' ' + (n => n + (n > 1 ? ' phrases' : ' phrase'))(P.l.filter(l => l.k === 'r' && l.p === k).length))), el('button', { class: 'rond', 'aria-label': 'Entendre', onclick: e => Ecoute.lancer(e.currentTarget, () => entendre(k)) }, ic('son')), k === FOND ? el('button', { class: 'puce petite', 'aria-label': 'C’était nous : échanger avec la pièce', onclick: () => demander('C’était vous ?', 'Ces voix reprennent la place des personnages.', 'Échanger', () => Tri.rendre(true)) }, 'C’était nous') : null, el('button', { class: 'puce petite', onclick: () => { if (k === FOND) return Tri.rendre(); avant(); delete P.qui[k].hors; misenpage(); sauver(); distribution(); } }, 'Remettre'))),
    el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: () => { fermer(); if (cur === 0 && pages.length > 2) aller(dbl ? 2 : pages[1]?.[0]?.t === 'pers' ? 2 : 1); } }, 'Ouvrir la pièce'))], { sur: () => taire() });
}
/** deux voix qui n'en font qu'une */
function reunir(de, vers) { avant(); const va = leMoins(P.qui[de].va, P.qui[vers].va); if (va) P.qui[vers].va = va; if (P.qui[de].vv) P.qui[vers].vv = 1; if (P.voix) P.voix = P.voix.map(q => q === de ? vers : q); for (const l of P.l) if (l.p === de) l.p = vers; if (!P.qui[vers].tete && P.qui[de].tete) P.qui[vers].tete = P.qui[de].tete; delete P.qui[de]; P.trie = 1; P.proches = (P.proches || []).filter(x => !x.includes(de)); misenpage(); sauver(); Timbres.bientot(); }

/* un personnage : nom, tête, couleur, voix */
function ouvrirPerso(k, depuisTroupe) {
  arreter(); const q = P.qui[k]; avant(); const nat = clipOK() || NAT.ok || NAT.la, maj = () => { misenpage(); sauver(); }, retour = depuisTroupe ? distribution : null, redire = () => Ecoute.lancer($('#b-essai'), () => essai(k), true);
  /* toute la troupe, de la voix la plus proche à la plus lointaine : on avance d'une voix à l'autre, elle se présente aussitôt */
  const autreVoix = () => { const dit = el('span', { role: 'status' }), L = () => Timbres.rangees(k), voir = () => { const n = L().indexOf(Timbres.nomme(q)); dit.textContent = q.tim && !q.main && !q.sexe ? 'Choisie d’après sa vraie voix' : n <= 0 ? 'Voix la plus proche' : `${n + 1}ᵉ plus proche`; const x = $('#reprendre'); if (x) x.hidden = !q.main && !q.sexe; }, vers = async d => { await Timbres.preparer(); const T = L(), n = T.indexOf(Timbres.nomme(q)); Timbres.donner(q, T[(Math.max(0, n) + d + T.length) % T.length]); q.main = 1; if (q.tim) Timbres.regler(k); maj(); voir(); redire(); }; Timbres.preparer().then(voir); voir(); return el('div', { class: 'autre-voix' }, el('button', { class: 'rond', 'aria-label': 'Voix précédente', onclick: () => vers(-1) }, ic('prec')), dit, el('button', { class: 'rond', 'aria-label': 'Voix suivante', onclick: () => vers(1) }, ic('suiv'))); };
  const corps = () => volet(q.n.length > 1 ? q.n : 'Personnage ' + q.n, [
    el('div', { class: 'entete-perso' }, el('button', { class: 'tetier', 'aria-label': 'Changer sa tête', onclick: () => choisirTete(q, t => { q.tete = t; maj(); corps(); }, { titre: 'Sa tête', retour: corps }) }, medaillon(q, 84), el('span', { class: 'crayon' }, ic('photo', 18))), el('div', {}, el('label', { class: 'etq', for: 'nom-perso' }, 'Nom'), el('input', { class: 'champ', id: 'nom-perso', maxlength: 24, value: q.n, oninput: e => { q.n = e.target.value.trim() || k; }, onchange: maj }))),
    el('div', { class: 'rang' }, el('div', { class: 'taches', role: 'radiogroup', 'aria-label': 'Couleur' }, Array.from({ length: 10 }, (_, c) => el('button', { c, role: 'radio', 'aria-checked': String(q.c === c), 'aria-label': 'Couleur ' + (c + 1), onclick: () => { q.c = c; maj(); corps(); } }, el('i'))))),
    P.livrets?.[k]?.voix ? lien('cadenas', OUVERTS[k] ? 'Ma vraie voix est ouverte' : 'C’est toi ? Ouvre ta vraie voix', OUVERTS[k] ? 'L’écouter, la refermer, l’effacer' : 'Avec ta réponse secrète, pour vérifier tes répliques', () => questionDe(k)) : null,
    q.va && !P.livrets?.[k] ? [el('p', { class: 'etq' }, 'Ce qui peut sortir de l’appli'), el('div', { class: 'puces egales' }, puces('Ce qui peut sortir de l’appli', SORTIES.slice(0, SORTIES.indexOf(q.va) + 1).map(v => [v, DEHORS[v]]), q.va, v => { q.va = v; if (v !== 'voix') q.vv = 1; maj(); }))] : null, /* on peut toujours se rétracter ; pour autoriser davantage, il faut le redire de sa voix, à une prochaine inscription */
    el('p', { class: 'etq' }, 'Sa voix'), el('div', { class: 'puces egales', role: 'radiogroup', 'aria-label': 'Voix de femme ou d’homme' }, [['F', 'Femme'], ['M', 'Homme']].map(([g, t]) => el('button', { class: 'puce', role: 'radio', 'aria-checked': String((q.v?.[0] || 'F') === g), onclick: async () => { if (q.v?.[0] === g) return redire(); delete q.s; delete q.main; q.sexe = g; await Timbres.preparer(); Timbres.choisir(k, g); maj(); corps(); redire(); } }, t))),
    nat ? autreVoix()
      : voixDe('fr').length > 1 ? el('select', { class: 'champ', id: 'voix-sys', 'aria-label': 'Voix de cet appareil', onchange: e => { q.s = e.target.value; maj(); redire(); } }, voixDe('fr').map(v => el('option', { value: v.name, selected: v.name === voixSys(k, 'fr').v.name }, v.name))) : null,
    REC.la && !P.livrets?.[k] ? Object.assign(lien('voix', 'Reprendre la plus proche', 'Le comédien que j’avais choisi', async () => { if (!await Voute.pret()) return; mot('J’écoute sa voix…', 60000); await Promise.all([Timbres.preparer(), Timbres.mesurer(k)]); $('#mot').hidden = true; if (!q.tim) return mot('Je ne l’entends pas assez longtemps toute seule.'); delete q.main; delete q.sexe; Timbres.choisir(k); maj(); corps(); redire(); }), { id: 'reprendre', hidden: !q.main && !q.sexe }) : null,
    REC.la && nat && !P.demo && !P.livrets?.[k] ? el('div', { class: 'puces egales' }, puces('Sa façon de dire', [[0, 'Naturelle'], [1, 'Suit sa mélodie']], q.suit ? 1 : 0, v => { if (v) q.suit = 1; else delete q.suit; maj(); redire(); })) : null,
    ...[['h', 'Grave', 'Aiguë', .7, 1.4], ['t', 'Douce', 'Vive', -1, 1], ['d', 'Lente', 'Rapide', .6, 1.7]].map(([c, a, b, mn, mx]) => el('label', { class: 'reglage' }, a, el('input', { type: 'range', min: mn, max: mx, step: .02, value: q[c] ?? 0, c: q.c, 'aria-label': a + ' ou ' + b.toLowerCase(), onchange: e => { q[c] = +e.target.value; q.main = 1; sauver(); redire(); } }), b)),
    REC.la && !P.livrets?.[k] ? lien('note', 'Ses notes, ses harmoniques', 'Et comment s’en servir pour jouer', () => portraitDeVoix(k, () => ouvrirPerso(k, depuisTroupe))) : null,
    el('label', { class: 'rang', style: 'min-height:44px' }, el('input', { type: 'checkbox', id: 'role-muet', style: 'width:22px;height:22px;accent-color:var(--accent)', checked: !!q.m, onchange: e => { q.m = e.target.checked; maj(); } }), el('span', {}, 'C’est moi qui joue : silence sur ce rôle')),
    REC.la && !P.demo && !P.livrets?.[k] ? lien('micro', 'M’aider à reconnaître cette voix', 'Quelques phrases de la pièce, à redire de la même façon', () => Tri.redire(k, () => ouvrirPerso(k, depuisTroupe))) : null,
    !P.demo && coffre.ouvert && !P.livrets?.[k] ? lien('table', Troupe.carte(q) ? 'Joué par ' + Troupe.carte(q).nom : 'Qui joue ce rôle ?', Troupe.carte(q) ? 'Changer' : 'Pour reconnaître sa voix d’une pièce à l’autre', () => Troupe.quiJoue(k, () => ouvrirPerso(k, depuisTroupe))) : null,
    gens().length > 1 ? lien('gomme', 'Ce n’est pas quelqu’un', 'La télé, la musique, un voisin : cette voix sort de la pièce', () => { q.hors = 1; maj(); distribution(); }) : null,
    gens().length > 1 && !P.livrets ? el('div', {}, el('p', { class: 'etq' }, 'C’est la même personne que'), el('div', { class: 'puces lettres' }, gens().filter(([x]) => x !== k).map(([x, z]) => el('button', { class: 'tetier', 'aria-label': 'La même personne que ' + z.n, onclick: () => demander(`Réunir ${q.n} et ${z.n} ?`, `Toutes les répliques de ${q.n} passent à ${z.n}.`, 'Réunir', () => { reunir(k, x); distribution(); }) }, medaillon(z, 44))))) : null,
    el('div', { class: 'pied' }, el('button', { class: 'principal', id: 'b-essai', onclick: e => Ecoute.lancer(e.currentTarget, () => essai(k)) }, el('span', { class: 'repos' }, ic('son'), 'Écouter cette voix'), el('span', { class: 'va' }, el('i'), 'Elle arrive…'), el('span', { class: 'en-voix' }, el('i'), el('i'), el('i'), el('i'), 'Arrêter'))),
  ], { retour, sur: () => Ecoute.b && arreter() }); corps(); preparerEssais(k, () => $('#b-essai'));
}
function ajouterPerso() { let k = 0; while (P.qui[LETTRES[k]]) k++; const c = LETTRES[k] || id(); P.qui[c] = nouveau(k); return c; }

/* ── retravailler ───────────────────────────────────────── */
const ECO = { vit: .75, ecl: true };
const RAISONS = {
  seul: 'Un seul passage du logiciel a entendu cette phrase.', diff: 'Le logiciel n’a pas entendu deux fois la même chose.', mus: 'La musique couvre la voix. Réécoute, version éclaircie.', langue: 'Dite en espagnol, ou en français ? Réécoute.',
  proche: 'Deux voix se ressemblent. C’est la bonne personne ?',
  flou: 'Trop brouillé. Voici ce que j’ai cru entendre.', passe: 'J’ai hésité. C’est la bonne personne ?',
  inv: 'Je l’ai peut-être inventée. Quelqu’un la dit ?', trou: 'On entend quelque chose ici, mais rien n’est écrit.', perdu: 'Des mots manquent. Réécoute pour les retrouver.', doute: 'Passage marqué à vérifier.',
};
function dessinerOnde(c, z, l, t) {
  const d = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight; if (!w || !REC.niv) return; c.width = w * d; c.height = h * d; const g = c.getContext('2d'); g.scale(d, d); const s = getComputedStyle(c), n = Math.floor(w / 4);
  for (let k = 0; k < n; k++) { const a = z.t0 + (z.t1 - z.t0) * k / n, i0 = Math.floor(a / REC.pas), i1 = Math.max(i0 + 1, Math.floor((z.t0 + (z.t1 - z.t0) * (k + 1) / n) / REC.pas)); let m = -120; for (let i = Math.max(0, i0); i < Math.min(REC.niv.length, i1); i++) m = Math.max(m, REC.niv[i]); const v = clamp((m - REC.bruit(a) + 2) / 38, .04, 1) * (h - 10); g.fillStyle = s.color; g.globalAlpha = a >= z.a && a <= z.b ? 1 : .28; g.fillRect(k * 4, (h - v) / 2, 2.6, v); }
  if (t != null) { g.globalAlpha = 1; g.fillStyle = s.getPropertyValue('--curseur') || '#000'; g.fillRect((t - z.t0) / (z.t1 - z.t0) * w - 1, 0, 2, h); }
}
function visible(i) {
  livre.style.translate = ''; livre.querySelectorAll('.choisi').forEach(x => x.classList.remove('choisi')); const n = livre.querySelector(`.phr[data-i="${i}"]`); if (!n) return; n.classList.add('choisi'); if (innerWidth >= 900) return;
  const r = n.getBoundingClientRect(), v = $('#volet').getBoundingClientRect(); const d = r.bottom - (v.top - 8); if (d > 0) livre.style.translate = `0 ${-Math.min(d, r.top - 6)}px`;
}
async function ouvrirPhrase(i, joue) {
  arreter(); const l = ligne(i); if (!l) return; if (l.sec && !l.o) return mot(P.qui[l.p].n + ' garde ces mots. Seul son code les ouvre.'); if (enCorrection?.l !== l) { finCorrection(); enCorrection = { l, o: l.o }; } choisi = i; if (ou[i] == null) misenpage(); await montrer(i); if (choisi !== i) return;
  let note = false; const noter = () => { if (!note) { avant(); note = true; } }, voir = () => { const n = livre.querySelector(`.page>.corps>.phr[data-i="${i}"]`); if (n) { const x = phrBloc(l); x.classList.add('choisi'); if (n.classList.contains('ens')) x.classList.add(...[...n.classList].filter(c => /^e/.test(c))); n.replaceWith(x); } sauver(); };
  const refaire = () => { misenpage(i); ouvrirPhrase(i); };
  const fermeeA = REC.la && l.b != null && gardeVoix(l.p), son2 = REC.la && l.b != null && !l.muet && !fermeeA, z = son2 ? { a: l.a - .12, b: l.b + .15, t0: Math.max(0, l.a - 1.6), t1: l.b + 1.6 } : null; let onde, bE, joueOn = false;
  const cesser = () => { joueOn = false; if (bE) { bE.replaceChildren(ic('lire', 28)); bE.setAttribute('aria-label', 'Réécouter l’enregistrement'); } if (onde) dessinerOnde(onde, z, l); };
  const reecouter = () => { if (joueOn) return taire(); joueOn = true; bE.replaceChildren(ic('pause', 28)); bE.setAttribute('aria-label', 'Arrêter'); ecouterReel(z.a, z.b, { vit: ECO.vit, ecl: ECO.ecl, boucle: true, sur: t => t == null ? cesser() : dessinerOnde(onde, z, l, t) }); };
  const relancer = () => { if (joueOn) { taire(); reecouter(); } };
  if (son2) {
    bE = el('button', { class: 'reecoute', c: P.qui[l.p].c, 'aria-label': 'Réécouter l’enregistrement', onclick: reecouter }, ic('lire', 28));
    onde = el('canvas', { id: 'onde', c: P.qui[l.p].c, style: 'color:var(--c);--curseur:#e0a100', role: 'img', 'aria-label': 'Glisse dessus pour choisir quoi réécouter.' });
    const ici = e => { const r = onde.getBoundingClientRect(); return z.t0 + clamp((e.clientX - r.left) / r.width, 0, 1) * (z.t1 - z.t0); }; let d0 = null;
    onde.onpointerdown = e => { d0 = ici(e); onde.setPointerCapture(e.pointerId); }; onde.onpointermove = e => { if (d0 == null) return; const t = ici(e); if (Math.abs(t - d0) < .08) return; z.a = Math.min(d0, t); z.b = Math.max(d0, t); dessinerOnde(onde, z, l); };
    onde.onpointerup = () => { if (d0 == null) return; if (z.b - z.a < .1) z.b = z.a + .4; d0 = null; joueOn ? relancer() : reecouter(); };
  }
  const cDit = el('textarea', { class: 'champ', id: 'champ-dit', lang: l.l, rows: 1, value: l.o || '', placeholder: cache(l) ? 'Écris ce que tu entends' : 'Rien : cette réplique n’existe que dans la pièce', oninput: e => { noter(); l.o = e.target.value; if (l.q) l.q = l.q.filter(q => q !== 'trou' && q !== 'inv'); voir(); } });
  /* des mots choisis dans la phrase, puis une tête : c'est cette personne qui les a dits */
  const choix = () => { const a = cDit.selectionStart, b = cDit.selectionEnd, x = cDit.value.slice(a, b).trim(); return x && x.length < cDit.value.trim().length ? [a, b, x] : null; }, aide = el('p', { class: 'raison', hidden: true, role: 'status' }), direChoix = () => { const c = choix(); aide.hidden = !c; if (c) aide.textContent = `Qui a dit « ${c[2].length > 40 ? c[2].slice(0, 38) + '…' : c[2]} » ? Touche sa tête.`; }; for (const e of ['select', 'pointerup', 'keyup', 'input']) cDit.addEventListener(e, () => setTimeout(direChoix));
  const donnerA = k => { noter(); Timbres.bientot(4000); const c = choix(); if (c) { enCorrection = null; const m = donner(l, c[0], c[1], k); misenpage(m.i); return ouvrirPhrase(m.i); } const de = l.p; l.p = k; l.fixe = 1; refaire(); memeVoix(l, de, k).catch(console.warn); };
  const brouiller = () => { noter(); const a = cDit.selectionStart, b = cDit.selectionEnd; l.o = (cDit.value.slice(0, a).trimEnd() + ` ${FLOU} ` + cDit.value.slice(b).trimStart()).replace(/\s+([.,?!…])/g, '$1').replace(/(\[~\]\s*){2,}/g, FLOU + ' ').trim(); if (l.q) l.q = l.q.filter(q => q !== 'trou' && q !== 'inv'); refaire(); };
  const curseur = () => { const p = cDit.selectionStart; return p > 0 && p < cDit.value.length ? p : -1; };
  const L = P.l, n = () => L.indexOf(l), voisine = d => { const V = visibles().filter(x => x.k === 'r'); return V[V.indexOf(l) + d]; };
  const raison = l.q && l.q.length ? RAISONS[l.q[0]] : null, j = R.vue === 'piece' && l.t && l.t.o;
  /* les mots dont l'appli doute : on touche, on l'entend, et il est choisi dans le texte */
  const verif = !!raison || !!douteux(l), motsDouteux = douteux(l) && l.dt.length === compterMots(l.o) ? (() => { const re = /\[[^\]]*\]|\S+/g, B = []; let m, k = 0; while (m = re.exec(l.o)) { if (m[0][0] === '[' || !/[\p{L}\p{N}]/u.test(m[0])) continue; const i = k++; if (l.dt[i] < exigence()) continue; const p = m.index, x = m[0]; B.push(el('button', { class: 'puce petite dt', onpointerdown: e => e.preventDefault(), onclick: () => { cDit.setSelectionRange(p, p + x.length); direChoix(); if (son2) { const a = instant(l, p), b = l.w?.length === l.dt.length && l.w[i + 1] != null ? l.w[i + 1] : Math.min(l.b, a + .25 + x.length * .07); z.a = Math.max(z.t0, a - .22); z.b = Math.min(z.t1, b + .22); if (joueOn) taire(); reecouter(); } } }, x.replace(/[.,;:!?…]+$/, ''))); } return B.length && B.length < 13 ? el('div', { class: 'rang doutes' }, el('span', {}, 'Pas sûr de'), B) : B.length ? el('p', { class: 'raison' }, 'J’ai du mal à suivre toute cette phrase.') : null; })() : null;
  const autre = x => el('button', { class: 'autre', onclick: () => { noter(); const z2 = l.o; l.o = x; delete l.dt; l.alt = [z2, ...l.alt.filter(y => y !== x)].filter(Boolean); const g = langue(x); if (g.sur) l.l = g.l; refaire(); } }, morceaux(x, langue(x).l));
  const traduc = !fr(l) ? [el('div', { class: 'etq' }, el('label', { for: 'champ-trad' }, 'En français'), el('button', { class: 'lien', style: 'width:auto;min-height:32px;margin:0;color:var(--accent)', onclick: async () => { noter(); mot('Je traduis…', 60000); try { const [x] = await TRAD.tout([{ l: l.l, x: aLire(j || l.o) }], (k, p) => p != null && mot(`J’installe le dictionnaire : ${Math.round(p * 100)} %`, 60000)); $('#mot').hidden = true; if (!x) return mot('Cette langue demande Chrome ou Edge à jour.'); if (j) l.t.f = x; else l.f = x; refaire(); } catch (e) { mot(ERREURS[e.message] || 'La traduction n’a pas pu se faire ici.'); } } }, 'Traduire')), el('textarea', { class: 'champ it', id: 'champ-trad', lang: 'fr', rows: 1, value: (j && l.t.f != null ? l.t.f : l.f) || '', oninput: e => { noter(); if (l.t && l.t.o) l.t.f = e.target.value; else l.f = e.target.value; voir(); } })] : [];
  volet(P.qui[l.p].n + (l.a != null ? ', à ' + mmss(l.a) : ''), [
    el('div', { class: 'rang qui-parle' }, el('div', { class: 'puces lettres', role: 'radiogroup', 'aria-label': 'Qui parle' }, gens().map(([k, q]) => el('button', { class: 'tetier', role: 'radio', c: q.c, 'aria-checked': String(k === l.p), 'aria-label': q.n, onpointerdown: e => e.preventDefault(), onclick: () => donnerA(k) }, medaillon(q, gens().length > 6 ? 36 : 40))), el('button', { class: 'tetier plus', 'aria-label': 'Nouveau personnage', onpointerdown: e => e.preventDefault(), onclick: () => donnerA(ajouterPerso()) }, '+'))), aide,
    fermeeA ? lien('cadenas', `${P.qui[l.p].n} garde sa vraie voix`, 'C’est toi ? Ouvre-la avec ta réponse', () => questionDe(l.p, () => ouvrirPhrase(i))) : null,
    son2 ? el('div', { class: 'vocal' }, bE, onde) : null, son2 ? el('div', { class: 'rang serre' }, puces('Vitesse', [[.5, 'lent'], [.75, 'posé'], [1, 'normal']], ECO.vit, v => { ECO.vit = v; relancer(); }), true ? puces('Version du son', [[false, 'Original'], [true, 'Éclairci']], ECO.ecl, v => { ECO.ecl = v; relancer(); }) : null) : null,
    verif && !Utiles.dansOrdre() ? Utiles.dire(l) : null, raison ? el('p', { class: 'raison' }, raison) : null, motsDouteux, (l.alt || []).map(autre),
    el('div', { class: 'etq' }, el('label', { for: 'champ-dit' }, 'Ce qui a été dit'), pucesLangue(l, noter, refaire)), el('div', { class: 'dit-et-flou' }, cDit, el('button', { class: 'puce', 'aria-label': 'Mettre [~] : ici, le son est trop brouillé', onpointerdown: e => e.preventDefault(), onclick: brouiller }, FLOU)), ...traduc,
    el('div', { class: 'etq' }, el('label', { for: 'champ-piece' }, 'Dans la pièce')), el('textarea', { class: 'champ', id: 'champ-piece', rows: 1, value: l.t?.o || '', placeholder: 'Identique. Réécris ici sans toucher à la transcription.', oninput: e => { noter(); const v = e.target.value; if (v.trim()) l.t = { ...l.t, o: v }; else delete l.t; voir(); } }),
    el('div', { class: 'etq' }, el('label', { for: 'champ-jeu' }, 'Indication de jeu')), el('div', { class: 'dit-et-flou' }, el('input', { class: 'champ it', id: 'champ-jeu', value: l.j || '', placeholder: 'tout bas, en riant, vers la porte…', oninput: e => { noter(); l.j = e.target.value; delete l.ja; sauver(); } }), el('button', { class: 'puce', onclick: () => choisirFacon(l.j, v => { noter(); l.j = v; delete l.ja; sauver(); misenpage(); ouvrirPhrase(i); }, () => ouvrirPhrase(i)) }, 'Choisir')),
    el('div', { class: 'rang', style: 'padding-top:12px' }, [
      ['Tout est brouillé', () => { noter(); if (l.o && l.o !== FLOU) l.alt = [l.o, ...(l.alt || [])]; enCorrection = null; l.o = FLOU; delete l.q; delete l.w; delete l.dt; refaire(); }],
      ['Couper ici', () => { const p = curseur(); if (p < 0) return mot('Place d’abord le curseur dans la phrase.'); noter(); couperLigne(l, p); enCorrection = null; refaire(); }],
      ['Coller à la suite', () => { const s = voisine(1); if (!s) return; noter(); l.o = [l.o, s.o].filter(Boolean).join(' '); if (s.f) l.f = [l.f, s.f].filter(Boolean).join(' '); if (s.b != null) l.b = s.b; if (l.w && s.w) l.w = [...l.w, ...s.w]; else delete l.w; delete l.dt; enCorrection = null; delete l.t; L.splice(L.indexOf(s), 1); refaire(); }],
      [l.e && L.some(x => x !== l && x.e === l.e) ? 'Plus en même temps' : 'En même temps que la précédente', () => { noter(); if (l.e && L.some(x => x !== l && x.e === l.e)) delete l.e; else { const p = voisine(-1); if (!p) return; p.e ||= 1 + Math.max(0, ...L.map(x => x.e || 0)); l.e = p.e; } refaire(); }],
      ['Monter', () => { const p = voisine(-1); if (!p) return; noter(); L.splice(n(), 1); L.splice(L.indexOf(p), 0, l); refaire(); }], ['Descendre', () => { const s = voisine(1); if (!s) return; noter(); L.splice(n(), 1); L.splice(L.indexOf(s) + 1, 0, l); refaire(); }],
      ['+ Réplique', () => { noter(); const x = { i: id(), k: 'r', p: l.p, o: '', l: 'fr', ...(l.b != null ? { a: l.b, b: +(l.b + 1.5).toFixed(2) } : {}) }; L.splice(n() + 1, 0, x); misenpage(x.i); ouvrirPhrase(x.i); }],
      ['+ Didascalie', () => { noter(); const x = { i: id(), k: 'd', x: '' }; L.splice(n() + 1, 0, x); choisi = null; misenpage(x.i); ouvrirTexte(x.i); }], ['+ Scène', () => { noter(); const x = { i: id(), k: 's', x: 'Scène ' + (1 + L.slice(0, n()).filter(y => y.k === 's').length) }; let q = n(); while (q > 0 && L[q - 1].k === 'd') q--; L.splice(q, 0, x); choisi = null; misenpage(x.i); ouvrirTexte(x.i); }],
      [l.z ? 'Remettre dans la pièce' : 'Ôter de la pièce', () => { noter(); if (l.z) delete l.z; else l.z = 1; refaire(); }],
      ['Personne n’a dit ça', () => { noter(); const s = suivante(l); L.splice(n(), 1); choisi = null; misenpage(); s ? ouvrirPhrase(s.i, true) : fermer(); }],
    ].map(([t, f]) => el('button', { class: 'puce petite', onclick: f }, t))),
    verif ? el('button', { class: 'lien ordre', onclick: () => { reglages.garder({ suite: Utiles.dansOrdre() ? 0 : 1 }); ouvrirPhrase(i); } }, Utiles.dansOrdre() ? 'Poser d’abord les questions les plus utiles' : 'Vérifier plutôt dans l’ordre de la pièce') : null,
    el('div', { class: 'pied' }, el('button', { class: 'puce', 'aria-label': 'Phrase précédente', onclick: () => { const p = voisine(-1); if (p) ouvrirPhrase(p.i); } }, ic('prec', 20)),
      el('button', { class: 'principal', id: 'b-bon', onclick: () => { let s = suivante(l), regle = 0; if (verif) { noter(); delete l.q; l.vu = 1; regle = Utiles.confirmer(l); if (!Utiles.dansOrdre()) s = Utiles.suivante(l) || s; if (!l.o && !l.t) L.splice(n(), 1); } const f = aVerifier().length; if (regle && f) mot(`Merci. ${regle} ${regle > 1 ? 'autres répliques n’ont' : 'autre réplique n’a'} plus besoin d’être ${regle > 1 ? 'vérifiées' : 'vérifiée'}.`, 5000); if (verif && !f) { fermer(); return plusLoin() ? mot('L’essentiel est vérifié.', 12000, ['Vérifier plus', verifierPlus]) : mot('Tout est vérifié.'); } misenpage(); s ? ouvrirPhrase(s.i, true) : fermer(); } }, verif ? 'C’est bon, au suivant' : 'Phrase suivante'),
      el('button', { class: 'puce', 'aria-label': verif && !Utiles.dansOrdre() ? 'Passer cette question' : 'Phrase suivante', onclick: () => { let s = voisine(1); if (verif && !Utiles.dansOrdre()) { Utiles.passees.add(l.i); s = Utiles.suivante(l) || s; return s && ouvrirPhrase(s.i, true); } if (s) ouvrirPhrase(s.i); } }, ic('suiv', 20))),
  ], { cote: true, gauche: dbl && ou[i] % 2 === 1, annul: true });
  visible(i); if (onde) { dessinerOnde(onde, z, l); }
  if (joue && son2) reecouter();
}
function pucesLangue(l, noter, refaire) { return el('div', { class: 'puces', style: 'flex:none', role: 'radiogroup', 'aria-label': 'Langue de cette phrase' }, [...new Set(['fr', ...(P.langues || ['es']), l.l || 'fr'])].map(v => [v, LANGUES[v] || v]).map(([v, t]) => el('button', { class: 'puce', style: 'height:32px;font-size:14px', role: 'radio', 'aria-checked': String((l.l || 'fr') === v), onclick: () => { noter(); l.l = v; refaire(); } }, t))); }
/** quand l'essentiel est vérifié, on peut demander à l'appli d'être plus méfiante */
const plusLoin = () => { const e = P.exige || 1; for (let k = e + 1; k < 4; k++) if (P.l.some(l => l.k === 'r' && l.dt && !l.vu && !l.ed && !dehors(l) && l.dt.some(d => d >= EXIGENCES[k]))) return k; return 0; };
function verifierPlus() { const k = plusLoin(); if (!k) return; P.exige = k; sauver(); misenpage(R0()); const l = Utiles.dansOrdre() ? aVerifier()[0] : Utiles.suivante(null) || aVerifier()[0]; if (l) ouvrirPhrase(l.i, true); }
function suivante(l) { const V = aVerifier().filter(x => x !== l); if ((l.q || douteux(l)) && V.length && !Utiles.dansOrdre()) { const s = Utiles.suivante(l); if (s) return s; } if ((l.q || douteux(l)) && V.length) return V.find(x => !!trou(x) === !!trou(l) && (x.a ?? 0) >= (l.a ?? 0)) || V[0]; const T = visibles().filter(x => x.k === 'r'); return T[T.indexOf(l) + 1]; }
function ouvrirTexte(i) {
  arreter(); const l = ligne(i), sc = l.k === 's'; avant(); const c = el('textarea', { class: 'champ it', id: 'champ-texte', rows: 2, value: l.x || '', placeholder: 'Un temps. La lumière baisse.', oninput: e => { l.x = e.target.value; sauver(); }, onchange: () => misenpage(i) });
  volet(sc ? 'Titre de la scène' : 'Didascalie', [c, el('div', { class: 'pied' }, el('button', { class: 'puce', onclick: () => { P.l.splice(P.l.indexOf(l), 1); fermer(); misenpage(); sauver(); } }, 'Supprimer'), el('button', { class: 'principal', onclick: () => { if (!l.x?.trim()) P.l.splice(P.l.indexOf(l), 1); fermer(); misenpage(i); sauver(); } }, 'C’est bon'))]); if (!l.x) c.focus();
}
function ouvrirTitre() {
  avant(); volet('Titre de la pièce', [el('textarea', { class: 'champ', id: 'champ-titre', rows: 1, 'aria-label': 'Titre', value: P.titre || '', oninput: e => { P.titre = e.target.value.replace(/\n/g, ' '); } }), el('div', { class: 'etq' }, el('label', { for: 'champ-note' }, 'Sous le titre')), el('input', { class: 'champ it', id: 'champ-note', value: P.note || '', oninput: e => { P.note = e.target.value; } }), el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: () => { fermer(); misenpage(); sauver(); } }, 'C’est bon'))]);
}
function editer(oui) { arreter(); R.edition = oui; const i = [...livre.querySelectorAll('.page>.corps>.phr')][0]?.dataset.i; if (!oui) fermer(); misenpage(i); if (oui) mot(REC.la ? 'Lance la lecture, et touche une phrase qui ne va pas.' : 'Touche une phrase pour la réécrire.', 5000); else R.reprise = null; }

/* ── traduire, sur l'appareil ───────────────────────────── */
const TRAD = {
  T: {}, la: null,
  /** le navigateur sait-il traduire tout seul, hors ligne ? Sinon un petit modèle libre s'en charge (espagnol). */
  navigateur(l, sur) {
    if (!('Translator' in self)) return Promise.resolve(null);
    return this.T[l] ||= (async () => {
      try {
        const o = { sourceLanguage: l, targetLanguage: 'fr' }; if (await Translator.availability(o) === 'unavailable') return null; let vu = Date.now(), h; const t = Translator.create({ ...o, monitor: m => m.addEventListener('downloadprogress', e => { vu = Date.now(); sur?.(e.loaded); }) });
        return await Promise.race([t, new Promise(r => { h = setInterval(() => { if (Date.now() - vu > 25000) r(null); }, 1000); })]).finally(() => clearInterval(h));   // un téléchargement qui n'avance pas ne bloque personne
      } catch { return null; }
    })();
  },
  async tout(L, sur) { // L : [{ l, x }] → textes français
    const R2 = [], reste = []; for (const [k, { l, x }] of L.entries()) { const t = await this.navigateur(l, p => sur(null, p)); if (t) { R2[k] = (await t.translate(x)).trim(); sur(k + 1); } else reste.push(k); }
    const es = reste.filter(k => L[k].l === 'es'); if (es.length) { if (!(await Oreille.presents()).dico) await Oreille.installer(['dico'], p => sur(null, p)); Oreille.sur.traduit = m => sur(L.length - es.length + m.k); const T2 = await Oreille.demander('traduire', { textes: es.map(k => L[k].x) }); es.forEach((k, i) => R2[k] = T2[i]); } return R2;
  },
};
/** traduit tout ce qui ne l'est pas ; silencieux si rien à faire */

async function traduireTout() {
  const p = P, L = p.l.filter(l => l.k === 'r' && !fr(l) && l.o && !l.f && !cache(l)); if (!L.length) return; mot('Je traduis…', 600000);
  try { const T = await TRAD.tout(L.map(l => ({ l: l.l, x: aLire(l.o) })), (k, q) => mot(k ? `Traduction ${k} sur ${L.length}` : `J’installe le dictionnaire : ${Math.round((q || 0) * 100)} %`, 600000)); let n = 0; L.forEach((l, i) => { if (T[i]) { l.f = T[i]; n++; } }); mot(n < L.length ? `${L.length - n} répliques restent à traduire. Il faut Chrome à jour.` : 'C’est traduit.'); } catch (x) { console.error(x); mot(ERREURS[x.message] || 'La traduction n’a pas pu se faire ici.'); }
  if (P === p) { misenpage(R.lu || null); sauver(); } else await coffre.garder('p/' + p.id, p).catch(() => 0);
}
function imprimer() { fermer(); const e = R.edition; R.edition = false; R.dehors = true; $('#papier').replaceChildren(titreBloc(), persBloc(), ...construire().map(b => b.n)); R.edition = e; R.dehors = false; print(); setTimeout(() => $('#papier').replaceChildren(), 1000); }

