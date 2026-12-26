/* ── s'inscrire ─────────────────────────────────────────────
   Deux façons de se retrouver. L'impro : tout le monde s'inscrit, puis on commence ensemble ; la pièce est à tous.
   La soirée : chacun arrive quand il veut, même pendant l'enregistrement, et choisit s'il partage sa voix ou la garde pour lui.
   Seules les voix inscrites sont écrites, à partir de leur inscription. Ce qu'une personne garde (ses mots et sa voix) est fermé avec sa question secrète. */
const PRESENTATION = {
  fr: { n: 'Français', p: ['Je m’appelle {n}, et je suis d’accord pour qu’on m’enregistre.', 'Un, deux, trois, quatre, cinq, six, sept.', 'Demain, un bon vent blond pousse huit chats joyeux vers la montagne.', 'Qui reprend du gâteau ?!'], j: ['', '', '', 'Celle-là plus fort, comme à l’autre bout de la table.'] },
  es: { n: 'Español', p: ['Me llamo {n}, y acepto que me graben.', 'Uno, dos, tres, cuatro, cinco, seis, siete.', 'Mañana, un buen viento empuja ocho gatos alegres hacia la montaña.', '¡¿Quién quiere más pastel?!'], j: ['', '', '', 'Esta más fuerte, como desde el otro lado de la mesa.'] },
  en: { n: 'English', p: ['My name is {n}, and I’m happy to be recorded.', 'One, two, three, four, five, six, seven.', 'Tomorrow a good warm wind will blow eight happy cats up the mountain.', 'Who wants more cake?!'], j: ['', '', '', 'Louder this time, as if across the table.'] },
};
/** une voix prise trop bas est remontée, sans rien changer d'autre */
const monter = x => { let p = 1e-6; for (const v of x) if (Math.abs(v) > p) p = Math.abs(v); const k = Math.min(200, .6 / p); return k > 1.2 ? x.map(v => v * k) : x; };
const QUESTIONS = ['Le nom de mon premier animal', 'L’année de naissance de ma mère', 'La rue où j’ai grandi', 'Le prénom de mon premier amour', 'Mon plat préféré quand j’étais petit·e'];
const Soiree = {
  f: null, gens: [],
  sauver() { return coffre.garder('i/' + this.f.id, { gens: this.gens }); },
  async nouvelle(mode) { if (Micro.actif) return allerVue('micro'); if (!await coffreOuvert()) return; this.gens = []; this.f = await Bibli.creer({ titre: (mode === 'impro' ? 'Impro' : 'Soirée') + ' du ' + dateCourte(new Date()).replaceAll(' ', '\u00a0'), etat: 'table', mode }); this.table(); },
  async ouvrir(f) { this.f = f; this.gens = (await coffre.sortir('i/' + f.id))?.gens || []; this.table(); },
  get impro() { return inscrits(this.f) === 'impro'; },
  table() {
    allerVue('table'); const T = $('#table'), n = this.gens.length, N = Math.max(6, n + 1); T.dataset.mode = this.impro ? 'impro' : 'soiree'; T.querySelector('h2').textContent = this.f.titre;
    T.querySelector('.convives').replaceChildren(...this.gens.map((g, i) => { const a = Math.PI * (.5 + 2 * i / N); return el('button', { class: 'convive', style: `left:${50 + 41 * Math.cos(a)}%;top:${50 + 41 * Math.sin(a)}%`, 'aria-label': g.nom, onclick: () => this.options(g) }, medaillon({ n: g.nom, c: g.c, tete: g.tete }, 64), el('span', {}, g.acces === 'moi' ? ic('cadenas', 14) : null, g.nom)); }));
    T.querySelector('.arriver').replaceChildren(ic('plus', 30), el('span', {}, this.impro ? n ? 'Moi aussi !' : 'Je joue !' : n ? 'Quelqu’un arrive' : 'J’arrive !')); $('#b-rideau').disabled = !n; $('#b-sans').hidden = !this.impro || !!n;
    T.querySelector('.combien').textContent = this.impro ? n > 1 ? `${n} comédiens. Tout le monde est là ?` : n ? 'Un comédien. Qui d’autre ?' : 'Chacun s’inscrit, puis on commence ensemble' : n > 1 ? `${n} personnes. On peut s’ajouter plus tard.` : n ? 'Les autres peuvent s’ajouter plus tard' : 'Chacun s’ajoute en arrivant, ou ne fait rien';
  },
  options(g) { volet(g.nom, [lien('photo', 'Changer sa tête', null, () => choisirTete({ n: g.nom, c: g.c, tete: g.tete }, async t => { g.tete = t; await this.sauver(); fermer(); this.table(); }, { titre: 'La tête de ' + g.nom })), lien('micro', 'Refaire sa voix', null, () => this.voix(g, async () => { await this.sauver(); fermer(); this.table(); })), lien('gomme', this.impro ? 'Ne joue plus' : 'Retirer de la table', 'Sa voix et son portrait sont effacés', async () => { this.gens = this.gens.filter(x => x !== g); await this.sauver(); fermer(); this.table(); })]); },
  /** jouer sans s'inscrire : une seule case, pour tout le monde ; les voix s'appelleront A, B, C… */
  sansInscription() { const c = el('input', { type: 'checkbox', id: 'accord-tous', onchange: () => b.disabled = !c.checked }), b = el('button', { class: 'principal', disabled: true, onclick: async () => { fermer(); delete this.f.mode; this.f.accord = 1; await Bibli.garder(); Micro.preparer(this.f); } }, 'Continuer'); volet('Sans s’inscrire', [el('label', { class: 'accord' }, c, el('span', {}, 'Toutes les personnes présentes acceptent que leur voix soit enregistrée')), el('p', { class: 'dit' }, 'Les voix s’appelleront A, B, C… Tu leur donneras un nom après.'), el('div', { class: 'pied' }, b)]); },
  /** l'inscription, une chose à la fois. apres() est appelé quand c'est fini, ou abandonné. */
  arriver(apres = () => this.table()) {
    const impro = this.impro, pris = this.gens.map(g => g.c), g = { id: id(), nom: '', c: [0, 1, 4, 3, 2, 5, 6, 8, 9, 7].find(c => !pris.includes(c)) ?? this.gens.length % 10, tete: null, acces: 'tous' }; let fini = false, accepte = !impro; const abandon = () => { setTimeout(() => { if (!fini && $('#volet').hidden) { fini = true; if (!Micro.actif) Micro.fermer(); apres(); } }); };
    const nom = () => {
      const b = el('button', { class: 'principal', onclick: () => suite() }, 'Suivant'), voir = () => { b.disabled = !c.value.trim() || !accepte; }, c = el('input', { class: 'champ grand', value: g.nom, maxlength: 20, placeholder: 'Ton prénom', autocomplete: 'off', autocapitalize: 'words', 'aria-label': 'Ton prénom', oninput: voir, onkeydown: e => { if (e.key === 'Enter' && !b.disabled) suite(); } }), suite = () => { g.nom = c.value.trim(); tete(); };
      volet(impro ? 'Tu joues ?' : 'Bienvenue', [c, impro ? el('label', { class: 'accord' }, el('input', { type: 'checkbox', id: 'accord', checked: accepte, onchange: e => { accepte = e.target.checked; voir(); } }), el('span', {}, 'J’accepte que ma voix soit enregistrée')) : null, el('div', { class: 'pied' }, b)], { sur: abandon }); voir(); c.focus();
    };
    const tete = () => choisirTete({ n: g.nom, c: g.c, tete: g.tete }, t => { g.tete = t; voix(); }, { titre: g.nom + ', ta tête', retour: nom, sans: voix }), voix = () => this.voix(g, impro ? fin : acces, tete, abandon);
    const fin = async () => { fini = true; if (Micro.actif) g.depuis = Micro.rang.n / SR; this.gens.push(g); await this.sauver(); fermer(); if (!Micro.actif) Micro.fermer(); apres(); };
    const acces = () => volet('Et ta voix, dans la pièce ?', [
      el('button', { class: 'carte', onclick: () => { g.acces = 'tous'; fin(); } }, ic('table', 34), el('span', {}, el('b', {}, 'Je la partage'), 'Mes répliques sont dans la pièce, et les autres peuvent la recevoir.')),
      el('button', { class: 'carte', onclick: question }, ic('cadenas', 34), el('span', {}, el('b', {}, 'Je la garde pour moi'), 'Mes mots et ma voix restent dans ce téléphone, derrière ma question secrète. Moi seul·e peux les ouvrir et les envoyer.')),
    ], { sur: abandon });
    const question = () => {
      const libre = el('input', { class: 'champ', maxlength: 90, placeholder: 'Écris ta question', 'aria-label': 'Ta question', hidden: true, oninput: () => voir() }), choix = el('select', { class: 'champ', id: 'question', 'aria-label': 'Question secrète', onchange: () => { libre.hidden = choix.value !== '+'; if (!libre.hidden) libre.focus(); voir(); } }, QUESTIONS.map(q => el('option', { value: q }, q)), el('option', { value: '+' }, 'Ma propre question…')), z = champSecret('Ta réponse', () => fait()), d = el('p', { class: 'dit', role: 'status' }, 'Choisis une réponse que personne ici ne connaît, et que tu n’oublieras pas : sans elle, tes mots sont perdus, même pour toi.');
      const b = el('button', { class: 'principal', onclick: () => fait() }, 'C’est ma réponse'), voir = () => { b.disabled = reponseNue(z.champ.value).length < 3 || choix.value === '+' && !libre.value.trim(); }, fait = async () => { if (b.disabled) return; b.disabled = true; b.textContent = 'Je ferme à clé…'; g.acces = 'moi'; g.cles = await secret.creer(z.champ.value, choix.value === '+' ? libre.value.trim() : choix.value); fin(); };
      z.champ.oninput = voir; volet('Ta question secrète', [choix, libre, z, d, el('div', { class: 'pied' }, b)], { retour: acces, sur: abandon }); voir();
    }; nom();
  },
  /** la mise au point de la voix : quatre phrases. Les mots se colorent à mesure qu'ils sont entendus ; phrase entière entendue : « OK ! », et la suivante arrive toute seule. */
  async voix(g, suite, retour, abandon) {
    if (!await Micro.ouvrir()) return; const V = new Veilleur(), M = [], C = ['fr', 'es', 'en']; let lg = 'fr', k = 0, S = [], dit = 0, pause = 0, ferme = false, part = 0, avant = [], simple = 0, muet = 0;
    const o = onde(`var(--c${g.c})`), place = el('div', { class: 'place-phrase' }), jeu = el('p', { class: 'dit milieu', role: 'status' }), pts = el('div', { class: 'points', 'aria-hidden': 'true' }), langues = el('div', { class: 'puces' }), secours = el('div', { class: 'pied', hidden: true }); let ph = null;
    const montrer = () => { V.phrase(); part = 0; avant = []; place.replaceChildren(ph = phraseAJauge(PRESENTATION[lg].p[k].replace('{n}', g.nom), lg)); place.classList.remove('ok'); jeu.textContent = PRESENTATION[lg].j[k] || (k ? '' : 'Lis à voix haute, normalement'); pts.replaceChildren(...[0, 1, 2, 3].map(i => el('i', { class: i < k ? 'fait' : i === k ? 'ici' : '' }))); langues.replaceChildren(...C.map(v => el('button', { class: 'puce petite', 'aria-pressed': String(v === lg), onclick: () => { lg = v; recommencer(); } }, PRESENTATION[v].n))); langues.hidden = k > 0; };
    const recommencer = () => { k = 0; S = []; dit = 0; pause = 0; montrer(); }, passer = () => { S[k] = M.splice(0); if (++k < 4) return montrer(); Micro.preneur = null; finir(); };
    /** la phrase entière est passée : on le montre, on souffle, on continue */
    const entendue = () => { pause = 1; ph.avancer(1); place.classList.add('ok'); place.append(el('span', { class: 'ok-voix' }, ic('bon', 34), 'OK !')); navigator.vibrate?.(30); setTimeout(() => { if (ferme || !pause) return; pause = 0; passer(); }, calme ? 500 : 950); };
    const finir = async () => { const L = S.flat(); if (dit < 3) { recommencer(); jeu.textContent = 'Je n’ai pas assez entendu ta voix. On recommence, plus près du téléphone ?'; Micro.preneur = prendre; return; } const x = new Float32Array(L.reduce((s, m) => s + m.length, 0)); let i = 0; for (const m of L) { x.set(m, i); i += m.length; } await signalPret; g.voix = Signal.enEntiers(monter(x)); g.lg = lg; ferme = true; suite(); };
    const prendre = async x => {
      const on = V.bloc(x); o.niveau(on ? .25 + .75 * V.force : 0); if (pause) return; const c = Float32Array.from(x); if (on) { if (avant.length) M.push(...avant.splice(0)); M.push(c); dit += .1; if (muet || !secours.hidden) { muet = 0; secours.hidden = true; if (/^(Je |Aucun)/.test(jeu.textContent)) jeu.textContent = PRESENTATION[lg].j[k]; } } else if (V.parle && V.tait < .35) M.push(c); else { avant.push(c); if (avant.length > 2) avant.shift(); }
      if (V.mort > 1.2 && !simple) { simple = 1; V.mort = 0; if (await Micro.changer()) return; } if (V.mort > 1.5) { if (secours.hidden) { jeu.textContent = 'Aucun son n’arrive du micro. Une autre appli l’utilise peut-être.'; aider(); } return; }
      const p = clamp((V.syl + V.parle * 5.2) / 2 / ph.total, 0, 1); if (p > part) ph.avancer(part = p); if (V.parle > .35 && (V.tait > .55 && part > .75 || V.tait > 1.1 && part > .42)) return entendue();
      if (V.parle > .2 && V.tait > 2.2) { jeu.textContent = part > .2 ? 'Je n’ai pas tout entendu. Redis la phrase ?' : PRESENTATION[lg].j[k] || 'Lis la phrase en entier'; V.phrase(); part = 0; ph.avancer(0); } if (!V.parle && (muet += .1) > 7) { muet = 0; jeu.textContent = V.marge > 4 ? 'Je t’entends à peine. Parle plus près du téléphone.' : 'Je n’entends que le bruit de la pièce. Parle plus près du téléphone.'; }
    };
    const aider = () => { secours.replaceChildren(el('button', { class: 'puce', onclick: async () => { Micro.fermer(); this.voix(g, suite, retour, abandon); } }, 'Réessayer le micro'), ...(Maison.ailleurs ? [el('button', { class: 'principal', onclick: () => Maison.chrome() }, 'Ouvrir dans Chrome')] : [])); secours.hidden = false; };
    volet(g.nom + ', ta voix', [el('div', { class: 'tete-voix' }, medaillon({ n: g.nom, c: g.c, tete: g.tete }, 84)), o, place, jeu, secours, pts, langues, el('div', { class: 'pied' }, el('button', { class: 'puce', onclick: recommencer }, 'Recommencer'), el('button', { class: 'puce', onclick: () => { pause = 0; passer(); } }, 'Phrase suivante'))], { retour, sur: () => { Micro.preneur = null; if (!ferme) { ferme = true; abandon?.(); } } }); montrer(); setTimeout(() => { if (!ferme) Micro.preneur = prendre; }, 300);
  },
  async commencer() { await Micro.preparer(this.f); },
  /** quelqu'un arrive pendant l'enregistrement : il continue, sauf le temps de prendre sa voix */
  retardataire() { this.arriver(() => Micro.boutons()); },
  /** une voix que personne n'a présentée : effacée, sauf si c'était quelqu'un d'inscrit */
  inconnue(gens, n) { return new Promise(r => { let rep = -1; volet('Une voix n’est pas inscrite', [el('p', { class: 'dit' }, `Je l’ai entendue ${n > 1 ? n + ' fois' : 'une fois'}. Si c’est quelqu’un d’inscrit, touche sa tête. Sinon, ses mots s’effacent.`), el('div', { class: 'choix-tetes' }, gens.map((g, i) => el('button', { class: 'convive', onclick: () => { rep = i; fermer(); } }, medaillon({ n: g.nom, c: g.c, tete: g.tete }, 58), el('span', {}, g.nom)))), el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: fermer }, 'Quelqu’un d’autre : effacer'))], { sur: () => r(rep) }); }); },
  /** à qui appartient chaque prise de parole ? sans : les voix à présenter à quelqu'un */
  async identifier(f, r) {
    const G = (await coffre.sortir('i/' + f.id))?.gens || [], E = []; for (const g of G) E.push(await Oreille.demander('empreinte', { x: Signal.enReels(g.voix) }) || new Float32Array(512));
    const qui = await Oreille.demander('reconnaitre', { prises: r.prises, inscrits: E }), S = {}; qui.forEach((x, i) => { if (x.g >= 0 && r.prises[i].a < (G[x.g].depuis || 0)) return qui[i] = { g: -1, sur: true, second: -1 }; /* dit avant de s'inscrire : ça ne compte pas */ if (x.g < 0 && r.lignes.some(l => l.k === i && l.x && !l.m)) (S[r.prises[i].v] ||= []).push(i); });
    return { qui, sans: Object.values(S).filter(L => L.length > 1 || L.some(i => r.prises[i].b - r.prises[i].a >= 1.5)) };
  },
  async assembler(f, r, q) {
    const G = (await coffre.sortir('i/' + f.id))?.gens || [], R2 = q.qui; for (const L of q.sans) { const g = await this.inconnue(G, L.length); if (g >= 0) for (const i of L) if (r.prises[i].a >= (G[g].depuis || 0)) R2[i] = { g, sur: true, second: -1 }; }
    // un doute entre deux personnes profite toujours à celle qui garde ses mots
    const a = x => !x || x.g < 0 ? -1 : !x.sur && x.second >= 0 && G[x.second].acces === 'moi' ? x.second : x.g, c = composer(r.lignes.filter(l => !l.m && (l.x || l.q.includes('trou'))), s => a(R2[s.k]), g => ({ n: G[g].nom, c: G[g].c, tete: G[g].tete }), r.bruits); if (!c.l.some(l => l.k === 'r')) { mot('Je n’ai reconnu aucune des voix inscrites.', 7000); return null; }
    const p = { v: 1, titre: f.titre, note: '', soiree: 1, accord: 1, qui: c.qui, l: c.l, livrets: {} }, n = (await coffre.sortir('n/' + f.id)).n, B = new Bobine(f.id, n), ote = r.prises.map((x, i) => [x.a - .12, x.b + .12, a(R2[i])]).filter(x => x[2] < 0 || G[x[2]].acces === 'moi');
    for (const [g, k] of Object.entries(c.noms)) {
      if (G[g].acces !== 'moi') continue; const L = p.l.filter(l => l.k === 'r' && l.p === k), es = L.filter(l => l.o && !fr(l)); try { const T2 = await TRAD.tout(es.map(l => ({ l: l.l, x: l.o })), () => 0); es.forEach((l, i) => l.f = T2[i]); } catch { /* sans traduction */ }
      const M = {}, s = [], X = []; let pos = 0, fin = 0; for (const l of L) { if (!l.o) continue; M[l.i] = { o: l.o, l: l.l, ...(l.f ? { f: l.f } : {}), ...(l.alt ? { alt: l.alt } : {}), ...(l.q ? { q: l.q } : {}) }; if (l.b != null) { const de = Math.max(fin, Math.round((l.a - .1) * SR)), x = Signal.enEntiers(await B.lire(de, Math.min(n, Math.round((l.b + .15) * SR)))); fin = de + x.length; for (const [u, v, h] of ote) if (h !== +g) { const i = Math.max(0, Math.round(u * SR) - de), j = Math.min(x.length, Math.round(v * SR) - de); if (j > i) x.fill(0, i, j); } s.push([l.i, de, x.length]); X.push(x); pos += x.length; } for (const x of ['alt', 'q', 'f', 'w']) delete l[x]; l.o = ''; l.l = 'fr'; l.sec = 1; }
      p.l = p.l.filter(l => l.k !== 'r' || l.p !== k || l.sec); const brute = hasard(32), cle = await crypto.subtle.importKey('raw', brute, 'AES-GCM', false, ['encrypt']), tout = new Int16Array(pos); pos = 0; for (const x of X) { tout.set(x, pos); pos += x.length; } for (let j = 0; j * MORCEAU < tout.length; j++) await coffre.garder(`l/${f.id}/${k}/${j}`, await sceller(cle, new Uint8Array(tout.slice(j * MORCEAU, (j + 1) * MORCEAU).buffer), 'voix' + j));
      p.livrets[k] = { cles: G[g].cles, boite: await secret.fermer(G[g].cles, { m: M, k: b64(brute), s }) }; brute.fill(0);
    }
    // ce que l'oreille a cru entendre pendant qu'une personne discrète parlait peut contenir ses mots : on ne le propose pas aux autres
    if (Object.keys(p.livrets).length) for (const l of p.l) if (l.alt && !l.sec && ote.some(([u, v]) => u < l.b + .3 && v > l.a - .3)) delete l.alt;
    // le son de la pièce : on ne garde que les moments où parlent des personnes d'accord pour le partager
    const garde = []; for (const l of p.l) if (l.k === 'r' && !l.sec && l.b != null) garde.push([l.a - .1, l.b + .15]); await this.purger(f.id, garde, ote, coffre.cle); await coffre.oter('i/' + f.id); if (!Object.keys(p.livrets).length) delete p.livrets; return p;
  },
  /** remplace par du silence tout ce qui n'a pas à rester */
  async purger(i, garde, ote, cle) {
    const s = await coffre.sortir('n/' + i, cle), dans = (L, t) => L.some(([a, b]) => t >= a && t < b); garde.sort((a, b) => a[0] - b[0]);
    for (let k = 0; k * MORCEAU < s.n; k++) { const m = await coffre.sortir(`s/${i}/${k}`, cle); if (!m) continue; const t0 = k * 10, G2 = garde.filter(([a, b]) => b > t0 && a < t0 + 10), O2 = ote.filter(([a, b]) => b > t0 && a < t0 + 10); let touche = false; for (let j = 0; j < m.length; j += 160) { const t = t0 + j / SR; if (!dans(G2, t) || dans(O2, t)) { m.fill(0, j, j + 160); touche = true; } } if (touche) await coffre.garder(`s/${i}/${k}`, m, cle); }
    const niv = s.niv; for (let j = 0; j < niv.length; j++) { const t = j * .02; if (!dans(garde, t) || dans(ote, t)) niv[j] = -120; } await coffre.garder('n/' + i, { n: s.n, niv }, cle);
  },
};
/** un champ pour une réponse secrète : cachée, avec un œil pour vérifier ce qu'on tape */
function champSecret(lib, bon) { const c = el('input', { class: 'champ code', type: 'password', autocomplete: 'off', 'aria-label': lib, placeholder: lib, enterkeyhint: 'done', onkeydown: e => { if (e.key === 'Enter') bon(); } }), b = el('button', { type: 'button', class: 'lettres-code', 'aria-label': 'Voir ou cacher ce que je tape', onclick: () => { c.type = c.type === 'text' ? 'password' : 'text'; b.textContent = c.type === 'text' ? 'cacher' : 'voir'; c.focus(); } }, 'voir'); return Object.assign(el('div', { class: 'ligne-code' }, c, b), { champ: c }); }

/* ── mes tirades : relire, réécouter et envoyer ce qu'on a gardé pour soi ── */
const SCELLES = {};                                  // { personnage: { k, s } } la clé de sa voix, le temps de la lecture
function mesTirades() {
  const K = Object.keys(P.livrets || {}); if (K.length === 1) return questionDe(K[0]);
  volet('Mes tirades', [el('p', { class: 'dit' }, 'Qui es-tu ?'), el('div', { class: 'choix-tetes' }, K.map(k => el('button', { class: 'convive', onclick: () => questionDe(k) }, medaillon(P.qui[k], 58), el('span', {}, P.qui[k].n))))]);
}
/** la question secrète ; après trois erreurs, il faut patienter de plus en plus, même si on referme l'appli */
async function questionDe(k) {
  if (OUVERTS[k]) return tirades(k); const q = P.qui[k], cles = P.livrets[k].cles, ou2 = `x/${P.id}/${k}`, E = await coffre.sortir(ou2).catch(() => null) || { n: 0, t: 0 }, attente = () => E.n < 3 ? 0 : Math.ceil((E.t + Math.min(3600, 15 * 2 ** (E.n - 3)) * 1000 - Date.now()) / 1000);
  const d = el('p', { class: 'dit', role: 'status' }), b = el('button', { class: 'principal', onclick: () => essayer() }, 'Ouvrir'), z = champSecret(cles.q ? 'Ta réponse' : 'Ton code à toi', () => essayer()), patienter = () => { const s = attente(); if (!z.isConnected && d.textContent) return; b.disabled = s > 0; if (s > 0) { d.textContent = `Encore ${s < 90 ? s + ' s' : dureeEnMots(s)} avant de réessayer.`; setTimeout(patienter, 1000); } else if (/^Encore/.test(d.textContent)) d.textContent = ''; };
  const essayer = async () => { if (b.disabled || !z.champ.value) return; b.disabled = true; d.textContent = 'J’ouvre…'; const p = P, priv = await secret.clePrivee(cles, z.champ.value); if (!priv) { E.n++; E.t = Date.now(); await coffre.garder(ou2, E).catch(() => 0); d.textContent = cles.q ? 'Ce n’est pas cette réponse.' : 'Ce n’est pas ce code.'; z.champ.value = ''; b.disabled = false; if (attente() > 0) patienter(); return z.champ.focus(); }
    await coffre.oter(ou2); const o = await secret.ouvrir(priv, P.livrets[k].boite); if (P !== p) return; OUVERTS[k] = o.m || o; if (o.k) { SCELLES[k] = { k: o.k, s: o.s }; await sortirVoix(k).catch(console.error); } remettreSecrets(); fermer(); misenpage(); tirades(k); };
  volet('Les tirades de ' + q.n, [cles.q ? el('p', { class: 'question' }, cles.q + ' ?') : null, z, d, el('div', { class: 'pied' }, b)], Object.keys(P.livrets).length > 1 ? { retour: mesTirades } : {}); patienter(); z.champ.focus();
}
/** sa voix revient à sa place dans l'enregistrement, en mémoire seulement */
async function sortirVoix(k) { const { k: c, s } = SCELLES[k], cle = await crypto.subtle.importKey('raw', deB64(c), 'AES-GCM', false, ['decrypt']), n = s.reduce((t, x) => t + x[2], 0), T = new Int16Array(n); for (let j = 0; j * MORCEAU < n; j++) { const m = await coffre.sortir(`l/${P.id}/${k}/${j}`); if (m) T.set(new Int16Array((await desceller(cle, m, 'voix' + j)).buffer), j * MORCEAU); } if (!REC.bobine) return; let o = 0; REC.bobine.dessus[k] = s.map(([, de, l]) => ({ de, x: T.subarray(o, o += l) })); }
function tirades(k) {
  const q = P.qui[k], L = P.l.filter(l => l.sec && l.p === k && l.o), voix = !!REC.bobine?.dessus[k]; volet('Les tirades de ' + q.n, [
    el('ul', { class: 'tirades', c: q.c }, L.map(l => el('li', {}, voix && l.b != null ? el('button', { class: 'rond', 'aria-label': 'Réécouter', onclick: () => { taire(); ecouterReel(l.a - .08, l.b + .12, { ecl: true }); } }, ic('son')) : null, el('span', {}, typo(l.o, l.l), l.f ? el('i', {}, typo(l.f, 'fr')) : null)))),
    lien('gomme', 'Effacer mes mots et ma voix', 'Pour toujours, même pour moi', () => demander('Effacer tes mots ?', 'Tes répliques et ta voix disparaissent de la pièce. Personne ne pourra les retrouver, toi non plus.', 'Effacer', async () => { P.l = P.l.filter(l => !l.sec || l.p !== k); for (const o of [P.livrets, OUVERTS, SCELLES, P.qui, REC.bobine?.dessus || {}]) delete o[k]; if (!Object.keys(P.livrets).length) delete P.livrets; await coffre.oterTout(`l/${P.id}/${k}/`); passe.length = 0; misenpage(); sauver(); mot('Tes mots sont effacés.'); }, { grave: true })),
    el('div', { class: 'pied' }, el('button', { class: 'puce', onclick: async () => { fermer(); await refermerLivrets(); misenpage(); mot('Refermé.'); } }, ic('cadenas', 20), 'Refermer'), el('button', { class: 'principal', onclick: () => partagerLaPiece(k) }, ic('partager', 22), 'Partager')),
  ], { sur: () => taire() });
}
async function refermerLivrets() {
  const p = P; for (const k of Object.keys(OUVERTS)) { const M = {}; for (const l of p.l) if (l.sec && l.p === k) { if (l.o) M[l.i] = { o: l.o, l: l.l, ...(l.f ? { f: l.f } : {}), ...(l.t ? { t: l.t } : {}), ...(l.j ? { j: l.j } : {}) }; for (const x of ['alt', 'q', 'f', 't', 'j']) delete l[x]; l.o = ''; l.l = 'fr'; } delete OUVERTS[k]; const s = SCELLES[k]; delete SCELLES[k]; if (REC.bobine) delete REC.bobine.dessus[k]; if (p.livrets?.[k] && Object.keys(M).length) p.livrets[k].boite = await secret.fermer(p.livrets[k].cles, s ? { m: M, ...s } : M); } if (P === p) sauver();
}
/* un livret oublié ouvert se referme seul quand on quitte l'appli plus d'une minute */
let quitteA = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) quitteA = Date.now(); else if (quitteA && Date.now() - quitteA > 60000 && Object.keys(OUVERTS).length) refermerLivrets().then(() => { fermer(); if (vueActuelle === 'livre') misenpage(); }); });
