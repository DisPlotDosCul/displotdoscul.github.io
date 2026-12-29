/* ── une correction vaut pour toute la pièce ────────────────
   « porte choisi » corrigé une fois en « Porte de Choisy » : la même erreur est cherchée partout, telle quelle ou à peu près (portes choisies, porte de choisie).
   Ce qui est sûr est corrigé tout de suite ; ce qui l'est moins est réécouté dans l'enregistrement. Tout se voit, et tout s'annule. */
const Lexique = {
  d: {}, p: {},
  charger(l = 'fr') { return this.p[l] ||= fetch(`oreille/mots-${l}.txt`).then(r => r.ok ? r.text() : '').then(t => { const m = new Map(); for (const w of t.split(/\s+/)) if (w) m.set(w, m.size); return this.d[l] = m; }).catch(() => this.d[l] = new Map()); },
  /** du plus courant (0) au plus rare ; un mot inconnu est très loin */
  rang(m, l = 'fr') { const d = this.d[l]; return !d?.size ? 5000 : d.get(m) ?? 1e6; },
};
const FILETS = new Set('euh heu hum hein bah ben ah oh eh bon hm'.split(' '));
const Partout = {
  /** les mots d'une phrase, avec leur place ; « d'accord » en fait deux */
  mots(s) { const R = []; for (const m of (s || '').matchAll(/[\p{L}\p{N}]+['’](?=\p{L})|[\p{L}\p{N}]+/gu)) { const n = net(m[0]).join(''); if (n) R.push({ m: m[0], n, a: m.index, b: m.index + m[0].length, s: Mots.son(n) || n }); } return R; },
  propre(M, i) { return /^\p{Lu}/u.test(M[i].m) && M[i].n.length > 1; },
  /** les fautes de cette correction, avec assez de mots autour pour être reconnues ailleurs. nom : on peut aussi chercher ce qui y ressemble */
  fautes(avant, apres, communs, lg = 'fr') {
    const A = this.mots(avant), B = this.mots(apres), jb = [], ia = communs(A.map(x => x.n), B.map(x => x.n), undefined, jb), F = []; if (A.length > 2 && ia.length < .3 * Math.min(A.length, B.length)) return F; ia.push(A.length); jb.push(B.length); let i0 = 0, j0 = 0;
    for (let k = 0; k < ia.length; k++) {
      let a = i0, b = ia[k], c = j0, d = jb[k]; i0 = ia[k] + 1; j0 = jb[k] + 1; if (b - a > 5 || d - c > 6 || a === b && c === d || c === d) continue; if (a === b && d - c > 2) continue; /* des mots ajoutés seuls : un oubli, pas une faute qui revient */
      const nom = () => { for (let j = c; j < d; j++) if (this.propre(B, j) && (j || Lexique.rang(B[j].n, lg) > 9000) || Lexique.rang(B[j].n, lg) > 1e5 && B[j].n.length > 4) return true; return false; }, rare = () => A.slice(a, b).some(x => x.n.length > 3 && Lexique.rang(x.n, lg) > 15000), sons = () => A.slice(a, b).reduce((s, x) => s + x.s.length, 0), assez = () => rare() || b - a > 1 && sons() > 5 && A.slice(a, b).some(x => x.n.length > 3 && Lexique.rang(x.n, lg) > 120);
      for (let n = 0; n < 2 && !assez(); n++) { const g = a > 0 && c > 0 && A[a - 1].n === B[c - 1].n, dr = b < A.length && d < B.length && A[b].n === B[d].n; if (!g && !dr) break; const val = (x, y, j) => (this.propre(B, j) && j ? 3 : 0) + (x.n.length > 3 ? 1 : 0) + Math.min(1, Lexique.rang(x.n, lg) / 3000); const vg = g ? val(A[a - 1], 0, c - 1) + .1 : -1, vd = dr ? val(A[b], 0, d) : -1; if (vg >= vd) { a--; c--; } else { b++; d++; } }
      while (nom() && c > 0 && a > 0 && A[a - 1].n === B[c - 1].n && this.propre(B, c - 1) && !this.propre(A, a - 1)) { a--; c--; } /* « porte » est devenu « Porte » : il fait partie du nom */
      if (a === b || !assez()) continue; const X = A.slice(a, b), Y = B.slice(c, d), de = X.map(x => x.n).join(' '), vers = apres.slice(B[c].a, B[d - 1].b); if (de === B.slice(c, d).map(x => x.n).join(' ')) { if (avant.slice(A[a].a, A[b - 1].b) === vers || !nom()) continue; } if (Y.some(x => FILETS.has(x.n) && !X.some(y => y.n === x.n)) || Y.some((x, i) => i && x.n === Y[i - 1].n)) continue; /* une hésitation ajoutée ne vaut que pour cette phrase */
      const seuls = X.filter(x => !Y.some(y => y.n === x.n)), nm = nom(); if (de !== Y.map(x => x.n).join(' ') && !seuls.length && !Y.some((y, k) => this.propre(Y, k) && (c + k))) continue; if (this.loin(X.map(x => x.s).join(''), Y.map(x => x.s).join('')) > .6) continue; /* ça ne sonne pas pareil : ce n'est pas un mot mal entendu */
      F.push({ de, vers, nom: nm, net: X.length > 1 && nm || seuls.some(x => x.n.length > 3 && Lexique.rang(x.n, lg) > 1e5) });
    } return F;
  },
  loin(a, b) { if (a === b) return 0; let l = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c.push(Math.min(c[j - 1] + 1, l[j] + 1, l[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))); l = c; } return l[b.length] / Math.max(1, a.length, b.length); },
  /** les autres endroits. Un nom, ou un mot qui n'existe pas : on corrige sans demander. Des mots ordinaires : ils ont pu être bien entendus ailleurs, on réécoute d'abord. sur : on corrige sans demander ; sinon on réécoute d'abord */
  chercher(F, L, lg = 'fr') {
    const R = [], loin = this.loin;
    for (const f of F) {
      const V = this.mots(f.vers), nv = V.map(x => x.n).join(' '), sv = V.map(x => x.s).join(''), D = f.de.split(' '), sd = D.map(x => Mots.son(x) || x).join(''), zs = [...new Set([D.length, V.length, ...(f.nom ? [V.length - 1, V.length + 1, D.length + 1] : [])])].filter(z => z > 0).sort((a, b) => a - b);
      for (const l of L) { const M = this.mots(l.o), O = []; for (const z of zs) for (let i = 0; i + z <= M.length; i++) {
        const T = M.slice(i, i + z), n = T.map(x => x.n).join(' '), brut = l.o.slice(T[0].a, T[z - 1].b); if (/[.?!…]\s/.test(brut)) continue; if (n === nv) { O.push({ i, z, d: -1, sur: brut !== f.vers && f.nom && V.length > 1 && !this.propre(M, i + z - 1) }); continue; } if (n === f.de) { O.push({ i, z, d: 0, sur: f.net }); continue; }
        const doute = !f.nom && l.dt && f.vers.length > 4 && (() => { const k = compterMots(l.o.slice(0, T[0].a)); return l.dt.length === compterMots(l.o) && l.dt.slice(k, k + Math.max(1, compterMots(brut))).some(d => d >= 15); })(); if (!f.nom && !doute || sv.length < 4) continue; const s = T.map(x => x.s).join(''); if (Math.abs(s.length - sv.length) > 3) continue; const d = Math.min(loin(s, sv), loin(s, sd) + .02); if (d > .3 || sv.length < 6 && d > .2) continue; const drole = T.some(x => x.n.length > 3 && Lexique.rang(x.n, lg) > 15000), autreNom = T.some((x, k) => (i + k) && this.propre(M, i + k) && !V.some(y => y.n === x.n)); if (T[0].n.length < 3 && !V[0].n.startsWith(T[0].n) && D[0] !== T[0].n) continue; if (T[z - 1].n.length < 3 && V.at(-1).n !== T[z - 1].n && D.at(-1) !== T[z - 1].n) continue;
        O.push({ i, z, d: d + (autreNom ? .1 : 0), sur: f.nom && d <= (drole ? .17 : z > 1 ? .12 : -1) && sv.length > 5 && !autreNom });
      }
      O.sort((a, b) => a.d - b.d || b.z - a.z); const pris = []; for (const o of O) { if (pris.some(p => o.i < p.i + p.z && p.i < o.i + o.z)) continue; pris.push(o); if (o.d < 0 && !o.sur) continue; const a = M[o.i].a, b = M[o.i + o.z - 1].b, tete = /^\p{Lu}/u.test(l.o[a]) && !/(?<![.?!…])\s$/.test(l.o.slice(0, a)); R.push({ l, a, b, avant: l.o.slice(a, b), vers: tete ? f.vers[0].toUpperCase() + f.vers.slice(1) : f.vers, d: Math.max(0, o.d), sur: o.sur, marge: f.nom ? 8 * (1 - Math.max(0, o.d)) : 5, f }); } }
    } const vus = []; return R.sort((x, y) => x.d - y.d).filter(r => !vus.some(v => v.l === r.l && r.a < v.b && v.a < r.b) && vus.push(r));
  },
  poser(r) { const l = r.l; if (l.o.slice(r.a, r.b) !== r.avant) return false; const k = r.vers.length - r.avant.length, n = compterMots(l.o); r.o = l.o; r.w = l.w; l.o = l.o.slice(0, r.a) + r.vers + l.o.slice(r.b); if (l.w && compterMots(l.o) !== n) delete l.w; delete l.dt; if (l.t?.o && r.f && l.t.o.includes(r.avant)) l.t.o = l.t.o.replace(r.avant, r.vers); for (const x of this.faits) if (x !== r && x.l === l && x.a > r.a) { x.a += k; x.b += k; } r.fait = true; return true; },
  faits: [],
  /** après une correction : le reste de la pièce suit */
  async suivre(c, F) {
    const p = P, L = P.l.filter(l => l !== c.l && l.k === 'r' && l.o && !l.sec && !l.ed && !dehors(l)), R = this.chercher(F, L, c.l.l || 'fr'); if (!R.length) return false; const sur = R.filter(r => r.sur), peut = R.filter(r => !r.sur).slice(0, 24); this.faits = R;
    if (sur.length) { avant(); for (const l of new Set(sur.map(r => r.l))) for (const r of sur.filter(r => r.l === l).sort((a, b) => b.a - a.a)) this.poser(r); misenpage(R0()); sauver(); }
    const dire = () => { const n = R.filter(r => r.fait).length, q = R.filter(r => !r.fait && !r.non).length; mot(n ? `Corrigé aussi à ${n} ${n > 1 ? 'autres endroits' : 'autre endroit'}.` : q ? `${q} ${q > 1 ? 'autres endroits ressemblent' : 'autre endroit ressemble'} à cette erreur.` : 'Je n’ai pas retrouvé cette erreur ailleurs.', 10000, n || q ? ['Voir', () => this.montrer()] : null); };
    dire(); if (!peut.length || !REC.la || Plumes.f || !await Voute.libre(P.id) || !(await Oreille.presents().catch(() => ({}))).oreille) return true;
    let n = 0; for (const r of peut) { if (P !== p || Plumes.f) return true; const l = r.l; if (l.b == null || l.muet || l.o.slice(r.a, r.b) !== r.avant) continue; const nv = l.o.slice(0, r.a) + r.vers + l.o.slice(r.b), g = await Oreille.demander('trancher', { x: Float32Array.from(await extrait(Math.max(0, l.a - .1), Math.min(l.a + 29, l.b + .15), false)), langue: l.l || 'fr', textes: [l.o, nv] }).catch(() => null); if (P !== p) return true; if (!g) break; if (g[1] > g[0] - r.marge) { if (!n) avant(); if (this.poser(r)) n++; } else r.non = true; }
    if (n) { misenpage(R0()); sauver(); dire(); } return true;
  },
  /** chaque endroit, avec son bouton pour l'entendre, l'annuler ou le corriger */
  montrer() {
    const bout = (r, x) => { const o = r.fait ? r.l.o : r.l.o, a = r.a, b = a + x.length; return [typo((a > 34 ? '…' : '') + o.slice(Math.max(0, a - 34), a), 'fr'), el('b', {}, x), typo(o.slice(b, b + 34) + (o.length > b + 34 ? '…' : ''), 'fr')]; };
    const rang = r => el('div', { class: 'ailleurs' }, REC.la && r.l.b != null ? el('button', { class: 'rond', 'aria-label': 'Entendre', onclick: e => Ecoute.lancer(e.currentTarget, () => ecouterReel(r.l.a - .1, r.l.b + .15, {})) }, ic('son')) : null, el('p', {}, ...bout(r, r.fait ? r.vers : r.avant), r.fait ? null : el('small', {}, 'deviendrait « ' + r.vers + ' »')), el('button', { class: 'puce petite', onclick: () => { avant(); if (r.fait) { if (r.o != null) { r.l.o = r.l.o.slice(0, r.a) + r.avant + r.l.o.slice(r.a + r.vers.length); if (r.w && compterMots(r.l.o) === r.w.length) r.l.w = r.w; } r.fait = false; r.non = true; } else this.poser(r); misenpage(R0()); sauver(); this.montrer(); } }, r.fait ? 'Remettre' : 'Corriger')), O = this.faits.filter(r => P.l.includes(r.l)), F = O.filter(r => r.fait), Q = O.filter(r => !r.fait);
    volet('La même erreur, ailleurs', [...F.map(rang), Q.length ? el('p', { class: 'etq' }, 'Peut-être ici aussi') : null, ...Q.map(rang), el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: fermer }, 'C’est bon'))], { sur: () => taire(), annul: true });
  },
};
const R0 = () => [...livre.querySelectorAll('.page>.corps>.phr')][0]?.dataset.i;
/** on vient de rendre une réplique à la bonne personne : d'autres ont-elles été mal données de la même façon ? */
async function memeVoix(l, de, vers) {
  if (de === vers || !P.voix || P.demo || l.a == null) return; const p = P, E = await Voute.sortir('v/' + P.id, P.id, true).catch(() => null); if (!E || P !== p) return; const dot = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return s; }, norme1 = a => { const n = Math.sqrt(dot(a, a)) || 1; return Float32Array.from(a, x => x / n); }, prise = x => E.map((e, i) => [Math.min(e.b, x.b) - Math.max(e.a, x.a), i]).sort((a, b) => b[0] - a[0])[0];
  const G = { [de]: [], [vers]: [] }, la = prise(l); if (!la || la[0] <= 0 || !E[la[1]].e) return; for (const x of P.l) if (x.k === 'r' && G[x.p] && x.b != null) { const q = prise(x); if (q?.[0] > .3 && E[q[1]].e && E[q[1]].d >= .7) G[x.p].push([x, norme1(E[q[1]].e)]); }
  const centre = L => { if (!L.length) return null; const m = new Float32Array(L[0][1].length); for (const [, e] of L) for (let i = 0; i < m.length; i++) m[i] += e[i]; return norme1(m); }, moi = norme1(E[la[1]].e), cv = centre([...G[vers], [l, moi], [l, moi]]), surs = new Set(), M = G[de].filter(([x]) => !x.fixe && x !== l).filter(([x, e], i, T) => { const c = centre(T.filter(y => y[0] !== x)); const m = c ? dot(e, cv) - dot(e, c) : 0; if (m > .2 && dot(e, cv) > .4) surs.add(x); return m > .1; }).map(x => x[0]); if (!M.length || M.length > G[de].length * .6) return;
  const donner = L => { avant(); for (const x of L) x.p = vers; misenpage(R0()); sauver(); }, S = M.filter(x => surs.has(x)); if (S.length) { donner(S); return mot(`Compris : ${S.length} ${S.length > 1 ? 'autres répliques passent' : 'autre réplique passe'} aussi à ${P.qui[vers].n}, c’est la même voix.`, 12000, ['Annuler', annuler]); }
  mot(`${M.length} ${M.length > 1 ? 'autres répliques ont' : 'autre réplique a'} plutôt la voix de ${P.qui[vers].n}.`, 10000, ['Lui donner', () => { donner(M); mot('C’est fait.', 6000, ['Annuler', annuler]); }]);
}
/** les lieux que l'appli sait reconnaître au son : stations, villes, quartiers */
let lieuxP; const lieux = async L => L.includes('fr') ? lieuxP ||= fetch('oreille/lieux.txt').then(r => r.ok ? r.text() : '').then(t => [...new Set(t.split(/[|\n]/).map(x => x.trim()).filter(Boolean))].map(w => [w, Mots.son(w), net(w).length, net(w).join(' ')]).filter(x => x[1].length > 4)).catch(() => []) : [];
