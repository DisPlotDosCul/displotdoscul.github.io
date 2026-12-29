'use strict';
/* ── des pièces à jouer ─────────────────────────────────────
   De fausses soirées, toujours avec le même texte. L'appli sait donc exactement ce qu'elle aurait dû entendre : elle se donne une note, et on voit ce qui la trompe.
   Un rôle va de 1 à 4 ; à deux ou trois, les répliques sont redistribuées pour que personne ne se réponde à lui-même. La première réplique est l'accord, dit à voix haute. */
const Jeux = {
  /* rôle, texte, façon. ensemble : on commence avec la réplique d'avant ; coupe : on lui coupe la parole */
  TEXTE: [
    [1, 'Bon, qui a mangé la tarte aux prunes ?'], [2, 'Pas moi. J’étais sur le balcon, je regardais la lune.'], [3, 'Moi, je suis là depuis vingt heures quinze, et il n’en restait déjà plus.'],
    [1, 'Attends, vingt heures quinze ? Margot dit que la tarte est sortie du four à vingt heures trente.'], [4, 'Ouais.'], [2, 'Hein ?'], [4, 'Ben ouais. C’est moi qui l’ai mise sur la table.'],
    [3, 'Et le chat de la voisine, il était où, à ce moment-là ?'], [1, 'Laisse ce chat tranquille, il est végétarien !', 'coupe'], [2, 'Justement. C’est végétarien, une tarte aux prunes.'], [4, 'Bien vu.'],
    [3, 'Ne le dis à personne, mais j’ai trouvé des miettes sous le canapé.', 'en chuchotant'], [1, 'Chut. Parle moins fort, Karim va nous entendre.', 'en chuchotant'], [2, 'Karim ! Rapporte la tarte tout de suite !', 'en criant'], [4, 'Il ne viendra pas, il est parti acheter du pain rue des Lilas, à Montreuil.'],
    [1, 'Non mais c’est toujours pareil ici, personne ne range jamais rien dans cette cuisine.'], [2, 'Écoute-moi deux secondes, je l’ai vue passer, la tarte, avec un chapeau et des lunettes.', 'ensemble'], [3, 'Vous parlez tous en même temps, je ne comprends rien.'],
    [4, 'Donne-moi le code du frigo, on va vérifier.'], [1, 'Le code, c’est quatre, sept, neuf, deux.'], [2, '¡Qué hambre tengo! ¿Dónde está la tarta de mi abuela?', 'en espagnol'], [3, 'Ça veut dire : où est la tarte de ma grand-mère ?'], [4, 'Ah non, ça ne va pas recommencer.'],
    [1, 'Tu crois qu’on devrait appeler la police des desserts ?'], [2, 'Mmh, pas un dimanche. Ils sont tous à la piscine.'], [3, 'Moi, je propose qu’on mange le fromage en attendant.'], [4, 'Quelqu’un veut encore un verre de jus de pomme ?', 'ensemble'], [1, 'Oui. Non. Enfin si, un petit.'],
    [2, 'Et toi, pourquoi tu ris depuis tout à l’heure ?'], [3, 'Pour rien.'], [2, 'Si, si, tu ris. Regardez, il y a de la prune sur ton nez !'], [3, 'C’est du maquillage de théâtre.'], [4, 'Quel mensonge !'],
    [1, 'Que la personne qui a volé cette tarte avance d’un pas, ou qu’elle se taise à jamais !', 'grosse voix de théâtre'], [4, 'Personne n’a rien volé. Elle est juste là.', 'toute petite voix'], [2, 'Où ça, là ?'], [4, 'Sous le téléphone. Il est posé dessus depuis le début.'],
    [1, 'Depuis le début ?'], [2, 'Toute écrasée, la pauvre.', 'ensemble'], [3, 'Mais on est en train d’enregistrer !', 'ensemble'], [4, 'Alors bon appétit, et merci à tous d’être venus ce soir.'],
  ],
  ACCORD: ['Je suis d’accord pour qu’on m’enregistre, et pour que cette scène serve à améliorer Le Souffleur.', 'Moi aussi, je suis d’accord.', 'Pareil pour moi, je suis d’accord.', 'Et moi aussi, d’accord.'],
  /* tel : le téléphone ; vous : les gens ; son : la source ; fort : à quel volume, sans appareil de mesure. m, tv, a : ce que l'appli doit savoir (musique, télé, gens autour) */
  SOIREES: [
    { t: 'Le salon calme', tel: 'Au milieu, à 1 m de chacun', vous: 'À 1 m l’un de l’autre', son: 'Aucun', fort: 'Pas un bruit. C’est le repère.' },
    { t: 'La chanson en fond', tel: 'Au milieu, à 1 m de chacun', vous: 'À 1 m l’un de l’autre', son: 'Petite enceinte à 2 m, chanson en français', fort: 'On parle sans forcer', m: 1 },
    { t: 'L’enceinte à fond', u: 1, tel: 'Au milieu, à 1 m de chacun', vous: 'À 1 m l’un de l’autre', son: 'Petite enceinte à 1,50 m, chanson en français', fort: 'Il faut hausser la voix', m: 1 },
    { t: 'Les grosses basses', u: 1, tel: 'Au milieu, à 1 m de chacun', vous: 'À 1 m l’un de l’autre', son: 'Grosses enceintes à 3 m, électro ou hip-hop', fort: 'On sent les basses. Il faut parler fort.', m: 1 },
    { t: 'La télé allumée', tel: 'Au milieu, à 1 m de chacun', vous: 'À 1 m l’un de l’autre', son: 'Télé ou radio à 3 m, des gens y parlent', fort: 'Comme d’habitude', tv: 1 },
    { t: 'Tous en même temps', u: 1, tel: 'Au milieu, à 1 m de chacun', vous: 'À 1 m l’un de l’autre', son: 'Aucun', fort: 'Commence toujours avant que l’autre ait fini', b: 1 },
    { t: 'Tous, et en musique', u: 1, tel: 'Au milieu, à 1 m de chacun', vous: 'À 1 m l’un de l’autre', son: 'Petite enceinte à 1,50 m, chanson en français', fort: 'Il faut hausser la voix, et se couper la parole', m: 1, b: 1 },
    { t: 'Le téléphone oublié', loin: 1, tel: 'Sur un meuble, à 3 ou 4 m', vous: 'À 1 m l’un de l’autre', son: 'De la vaisselle, de l’eau qui coule', fort: 'Parlez normalement' },
    { t: 'Les vrais musiciens', tel: 'Au milieu, à 1 m de chacun', vous: 'À 1 m l’un de l’autre', son: 'Guitare, tambour ou guimbarde, à 2 m', fort: 'Ils jouent sans s’arrêter', m: 1, a: 1 },
    { t: 'Au bar, au concert', u: 1, tel: 'Tenu à 50 cm de vos bouches', vous: 'À 50 cm l’un de l’autre', son: 'Le lieu : sono, foule', fort: 'Il faut presque crier. Attention aux oreilles.', m: 1, a: 9 },
    { t: 'Dans la poche', loin: 1, tel: 'Dans une veste, à 1 m', vous: 'À 1 m l’un de l’autre', son: 'Aucun', fort: 'Parlez normalement' },
    { t: 'Deux téléphones', u: 1, tel: 'Un à 30 cm, l’autre à 2 m. Les deux enregistrent.', vous: 'À 50 cm l’un de l’autre', son: 'Enceinte à 1,50 m, chanson en français', fort: 'Il faut hausser la voix', m: 1 },
  ],
  SILENCE: 10, defile: 0, k: 0, allure: 2.3,
  /** le texte pour n personnes : [qui, texte, façon] */
  TROIS: 'ABCABCBCABCBACBABCBABCACBCABACBCABCACABCA',
  pour(n) { const qui = (r, i) => n === 2 ? i % 2 : n === 3 ? 'ABC'.indexOf(this.TROIS[i]) : r - 1, L = this.TEXTE.map(([r, t, f], i) => [qui(r, i), t, f]); return [...this.ACCORD.slice(0, n).map((t, i) => [i, t]), ...L.map(([q, t, f], i) => f === 'ensemble' && (L[i - 1][0] === q || L[i - 1][2] === 'ensemble' && L[i - 2][0] === q) ? [q, t] : [q, t, f])]; },
  /* ── choisir ── */
  async ouvrir() {
    if (!await coffreOuvert()) return; const S = await coffre.sortir('jeux').catch(() => null) || {}, n = Object.keys(S).length;
    volet('Des pièces à jouer', [el('p', { class: 'dit' }, 'Rejoue la même petite scène dans douze décors. J’apprends ce qui me trompe.' + (n ? ` ${n} sur 12.` : '')), el('ul', { class: 'jeux' }, this.SOIREES.map((s, i) => el('li', {}, el('button', { class: 'lien', onclick: () => this.fiche(i) }, el('b', { class: 'no' }, String(i + 1)), el('span', {}, s.t, el('small', {}, s.son === 'Aucun' ? s.fort : s.son)), S[i] ? el('span', { class: 'note-jeu' }, S[i].mots + ' %') : s.u ? el('span', { class: 'utile' }, 'très utile') : null)))),
    ], { retour: vueActuelle === 'accueil' ? null : fermer });
  },
  fiche(i) {
    const s = this.SOIREES[i]; let n = reglages.lire().joueurs || 2, oui = false; const b = el('button', { class: 'principal', disabled: true, onclick: () => this.jouer(i, n) }, 'On joue');
    volet(`${i + 1}. ${s.t}`, [el('dl', { class: 'decor-jeu' }, [['Le téléphone', s.tel], ['Vous', s.vous], ['Le son', s.son], ['Comment', s.fort]].flatMap(([a, c]) => [el('dt', {}, a), el('dd', {}, c)])), el('p', { class: 'etq' }, 'Vous êtes'), el('div', { class: 'puces egales' }, puces('Vous êtes', [[2, 'Deux'], [3, 'Trois'], [4, 'Quatre']], Math.max(2, n), v => { n = v; reglages.garder({ joueurs: v }); })),
      el('p', { class: 'dit' }, s.loin ? 'Lisez le texte sur un autre téléphone.' : `Le texte défile ici. ${this.SILENCE} secondes sans parler, puis à vous.`),
      el('label', { class: 'accord' }, el('input', { type: 'checkbox', id: 'accord-jeu', onchange: e => { b.disabled = !e.target.checked; } }), el('span', {}, 'Tout le monde accepte d’être enregistré, et que la scène soit envoyée')), el('div', { class: 'pied' }, el('button', { class: 'puce', onclick: () => this.texte(i, n) }, 'Le texte'), b)], { retour: () => this.ouvrir() });
  },
  enClair(n) { return `La tarte aux prunes\nPour ${n} personnes. Compte ${this.SILENCE} secondes sans parler avant de commencer.\n\n` + this.pour(n).map(([q, t, f]) => `${q + 1}${f ? ` (${this.facon(f)})` : ''} : ${t}`).join('\n'); },
  facon: f => f === 'ensemble' ? 'en même temps que la réplique d’avant' : f === 'coupe' ? 'en lui coupant la parole' : f,
  texte(i, n) {
    const envoyerTexte = async () => { const x = this.enClair(n); if (navigator.share) { try { await navigator.share({ title: 'La tarte aux prunes', text: x }); } catch { /* annulé */ } } else { try { await navigator.clipboard.writeText(x); mot('Copié.'); } catch { telecharger(new File([x], 'la tarte aux prunes.txt', { type: 'text/plain' }), 'la tarte aux prunes.txt'); } } };
    volet('Le texte', [this.lignes(n), el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: envoyerTexte }, ic('partager', 22), 'L’envoyer'))], { retour: () => this.fiche(i) });
  },
  lignes(n) { return el('div', { class: 'texte-jeu' }, this.pour(n).map(([q, t, f], k) => el('p', { c: [0, 1, 4, 3][q], 'data-k': k, class: f === 'ensemble' ? 'ensemble' : '' }, el('b', {}, String(q + 1)), el('span', {}, f ? el('small', {}, this.facon(f)) : null, t)))); },
  /* ── jouer : le texte défile sur le téléphone qui enregistre ── */
  async jouer(i, n) {
    const s = this.SOIREES[i]; fermer(); const f = await Bibli.creer({ titre: `${i + 1}. ${s.t}`, langues: ['fr', 'es'], combien: n, accord: 1, jeu: { s: i, n }, ...(s.m != null || s.tv != null || !s.loin ? { musique: s.m || 0, tele: s.tv || 0 } : {}), autres: s.a || 0 }); await Micro.preparer(f); if (Micro.fiche !== f) return Bibli.retirer(f); this.souffler(n);
  },
  souffler(n) {
    const L = this.pour(n), z = $('#prompteur'), T = this.lignes(n), dit = el('p', { class: 'consigne-jeu', role: 'status' }), regler = d => { this.allure = clamp(this.allure + d, 1.4, 3.6); }; z.replaceChildren(dit, T, el('div', { class: 'vitesse-jeu' }, el('span', { class: 'marche' }, el('i'), 'Ça enregistre'), el('button', { class: 'puce petite claire', 'aria-label': 'Plus lentement', onclick: () => regler(-.3) }, 'Moins vite'), el('button', { class: 'puce petite claire', 'aria-label': 'Plus vite', onclick: () => regler(.3) }, 'Plus vite'))); z.hidden = false; $('#micro').classList.add('jeu'); this.k = -1; let reste = this.SILENCE * 10, t = 0;
    const aller2 = k => { this.k = k; for (const p of T.children) p.classList.toggle('ici', +p.dataset.k === k || L[+p.dataset.k][2] === 'ensemble' && (+p.dataset.k === k + 1 || +p.dataset.k === k + 2 && L[k + 1]?.[2] === 'ensemble')); T.children[k]?.scrollIntoView({ block: 'center', behavior: calme ? 'auto' : 'smooth' }); const m = L[k]; t = m ? compterMots(m[1]) * 10 / this.allure + 6 : 0; }; T.onclick = e => { const p = e.target.closest('[data-k]'); if (p && this.k >= 0) aller2(+p.dataset.k); };
    clearInterval(this.defile); this.defile = setInterval(() => {
      if (!Micro.actif) return this.ranger(); if (Micro.etat === 'pause') return; if (reste > 0) { reste--; dit.textContent = `Ne parlez pas. ${Math.ceil(reste / 10)}`; if (!reste) { dit.textContent = 'À vous !'; navigator.vibrate?.([80, 60, 80]); aller2(0); setTimeout(() => { dit.textContent = ''; }, 1500); } return; }
      if (--t > 0) return; let k = this.k + 1; while (L[k]?.[2] === 'ensemble') k++; if (k < L.length) return aller2(k); clearInterval(this.defile); dit.textContent = 'Bravo !'; setTimeout(() => Micro.actif && Micro.terminer(), 2500);
    }, 100);
  },
  ranger() { clearInterval(this.defile); $('#micro').classList.remove('jeu'); const z = $('#prompteur'); z.hidden = true; z.replaceChildren(); },
  /** l'enregistrement est là : on dit si le décor était le bon, puis on écrit ou on envoie */
  async fini(f) {
    this.ranger(); const s = this.SOIREES[f.jeu.s], N = await coffre.sortir('n/' + f.id), med = (a, b, q) => { const T = Array.from(N.niv.subarray(Math.round(a / .02), Math.round(b / .02))).sort((x, y) => x - y); return T.length ? T[Math.floor(T.length * q)] : -90; }, e = Math.round(med(this.SILENCE + 1, f.duree, .85) - med(1, this.SILENCE - 1, .5)); f.jeu.ecart = e; await Bibli.garder();
    const avis = !s.m ? null : s.u ? e > 14 ? 'La musique était faible. Monte-la la prochaine fois.' : 'La musique couvrait bien les voix. C’est ce qu’il me faut.' : null;
    volet('C’est dans la boîte', [avis ? el('p', { class: 'dit' }, avis) : null, el('p', { class: 'dit' }, 'Je l’écris, puis je me donne une note.'), el('div', { class: 'pied' }, el('button', { class: 'puce', onclick: () => this.envoyer(f) }, 'Envoyer le son'), el('button', { class: 'principal', onclick: () => { fermer(); Plumes.confier(f); } }, 'Écrire'))]);
  },
  async envoyer(f) {
    if (!await Voute.pret(f.id)) return; const N = await coffre.sortir('n/' + f.id), B = new Bobine(f.id, N.n), nom = `soiree ${String(f.jeu.s + 1).padStart(2, '0')} a ${f.jeu.n} voix`, sur = p => mot(`Je prépare… ${Math.round(p * 100)} %`, 60000); let x;
    if (await saitEncoder()) x = new File([await enOpus((i, j) => B.lire(i, j), [[0, N.n]], sur, 64000)], nom + '.ogg', { type: 'audio/ogg' }); else { const M = []; for (let i = 0; i < N.n; i += 30 * SR) { M.push(Signal.enEntiers(await B.lire(i, Math.min(N.n, i + 30 * SR)))); sur(i / N.n); } x = new File([Signal.wav(M)], nom + '.wav', { type: 'audio/wav' }); }
    $('#mot').hidden = true; await envoyer(x);
  },
  /* ── la note ── */
  /** « 20 h 15 » et « vingt heures quinze » sont la même réponse */
  nombres: s => s.replace(/\b20 ?h(?:eures)? ?15\b/gi, 'vingt heures quinze').replace(/\b20 ?h(?:eures)? ?30\b/gi, 'vingt heures trente').replace(/\b4[ ,.-]*7[ ,.-]*9[ ,.-]*2\b/g, 'quatre sept neuf deux'),
  /** combien de mots justes, et combien rendus à la bonne personne. Les répliques dites ensemble comptent dans l'ordre où l'appli les a rangées. */
  juger(p, n) {
    const L = this.pour(n), H = p.l.filter(l => l.k === 'r' && l.o && !p.qui[l.p]?.hors).sort((a, b) => (a.a ?? 0) - (b.a ?? 0)).flatMap(l => net(this.nombres(aLire(l.o))).map(m => [m, l.p])), mots = O => O.flatMap(k => net(L[k][1]).map(m => [m, L[k][0]]));
    const aligner = R2 => { const a = R2.length, b = H.length, D = new Uint16Array((a + 1) * (b + 1)), w = b + 1; for (let i = 0; i <= a; i++) D[i * w] = i; for (let j = 0; j <= b; j++) D[j] = j; for (let i = 1; i <= a; i++) for (let j = 1; j <= b; j++) D[i * w + j] = Math.min(D[(i - 1) * w + j - 1] + (R2[i - 1][0] !== H[j - 1][0]), D[(i - 1) * w + j] + 1, D[i * w + j - 1] + 1); const P2 = []; let i = a, j = b; while (i && j) { const v = D[i * w + j]; if (v === D[(i - 1) * w + j - 1] + (R2[i - 1][0] !== H[j - 1][0])) { if (R2[i - 1][0] === H[j - 1][0]) P2.push([R2[i - 1][1], H[j - 1][1]]); i--; j--; } else if (v === D[(i - 1) * w + j] + 1) i--; else j--; } return { e: D[a * w + b], P2 }; };
    let O = L.map((_, k) => k), m = aligner(mots(O)); for (let k = 1; k < L.length; k++) if (L[k][2] === 'ensemble') { const Q = O.slice(), i = Q.indexOf(k); [Q[i - 1], Q[i]] = [Q[i], Q[i - 1]]; const x = aligner(mots(Q)); if (x.e < m.e) { m = x; O = Q; } }
    const N = mots(O).length, C = {}; for (const [q, k] of m.P2) C[q + '|' + k] = (C[q + '|' + k] || 0) + 1; const pris = new Set(), lui = {}; let bon = 0; for (const [c, v] of Object.entries(C).sort((a, b) => b[1] - a[1])) { const [q, k] = c.split('|'); if (q in lui || pris.has(k)) continue; lui[q] = k; pris.add(k); bon += v; } return { mots: Math.max(0, Math.round(100 * (1 - m.e / N))), qui: m.P2.length ? Math.round(100 * bon / m.P2.length) : 0 };
  },
  async noter(f, p) { const j = this.juger(p, f.jeu.n), S = await coffre.sortir('jeux').catch(() => null) || {}; S[f.jeu.s] = { ...j, n: f.jeu.n, date: Date.now() }; Object.assign(f.jeu, j); await coffre.garder('jeux', S); },
  bilan(f) { const j = f.jeu; volet(this.SOIREES[j.s].t, [el('div', { class: 'bilan-jeu' }, el('p', {}, el('b', {}, j.mots + ' %'), 'des mots justes'), el('p', {}, el('b', {}, j.qui + ' %'), 'à la bonne personne')), el('p', { class: 'dit' }, 'Le son aide à me corriger. Il ne part que si tu l’envoies.'), el('div', { class: 'pied' }, el('button', { class: 'puce', onclick: () => this.envoyer(f) }, 'Envoyer le son'), el('button', { class: 'principal', onclick: () => this.ouvrir() }, 'Une autre'))]); },
};
