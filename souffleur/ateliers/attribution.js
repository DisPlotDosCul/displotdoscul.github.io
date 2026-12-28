// Vérifier qui a parlé, en comparant les empreintes des voix. Une prise : { v: voix trouvée, e: empreinte, d: secondes où la personne parle seule }
import { moyenne, pareil } from './ecoute.js';
const total = L => L.reduce((s, p) => s + p.d, 0), solides = L => L.filter(p => p.e && p.d >= .7);
const centre = L => L.length ? moyenne(L.map(p => [p.e, Math.min(6, p.d)])) : null;
/** ressemblance moyenne des prises d'un groupe avec celles d'un autre : dans le bruit, deux moitiés d'une même voix paraissent différentes sans se ressembler elles-mêmes */
function entre(P, A, B) { let s = 0, n = 0; const L = A.slice(0, 40), M = B.slice(0, 40); for (const i of L) for (const j of M) if (i !== j) { s += pareil(P[i].e, P[j].e); n++; } return n ? s / n : 0; }
/** partage un groupe de prises en deux voix, au plus loin l'une de l'autre */
function couperEnDeux(P, J, min) {
  const I = J.filter(i => P[i].e && P[i].d >= min); if (I.length < 2) return null; const w = i => Math.min(6, P[i].d), C0 = centre(I.map(i => P[i])), j1 = I.reduce((s, i) => s + w(i) * pareil(P[i].e, C0), 0); let best = null;
  // plusieurs départs : à chaque fois, une prise et celle qui lui ressemble le moins ; on garde le partage qui explique le mieux les voix
  const D = [...I].sort((a, b) => P[b].d - P[a].d).slice(0, 28), E = I.length > 260 ? I.filter((_, k) => k % Math.ceil(I.length / 260) === 0) : I;
  for (const a0 of D) {
    let b0 = -1, s = 2; for (const j of D) if (j !== a0) { const x = pareil(P[a0].e, P[j].e); if (x < s) { s = x; b0 = j; } } let A = P[a0].e, B = P[b0].e, La, Lb; for (let k = 0; k < 8; k++) { La = []; Lb = []; for (const i of E) (pareil(P[i].e, A) >= pareil(P[i].e, B) ? La : Lb).push(i); if (!La.length || !Lb.length) break; A = centre(La.map(i => P[i])); B = centre(Lb.map(i => P[i])); } if (!La.length || !Lb.length) continue;
    const g = I.reduce((s, i) => s + w(i) * Math.max(pareil(P[i].e, A), pareil(P[i].e, B)), 0) - j1; if (!best || g > best.g) best = { g, A, B }; }
  if (!best) return null; const a = [], b = []; for (const i of I) (pareil(P[i].e, best.A) >= pareil(P[i].e, best.B) ? a : b).push(i); return { a, b, A: best.A, B: best.B, gain: best.g };
}
/** Le nombre de personnes est connu : réunit les voix les plus proches, ou sépare la moins homogène, jusqu'à tomber juste.
    qui : le nom de la voix de chaque prise ; nouveau() donne un nom de plus ; o : { source, liens } ce qu'on a mesuré en écrivant (voir verifier) */
export function ajuster(P, qui, N, nouveau, { source, liens } = {}) {
  qui = [...qui]; const G = () => { const g = new Map(); qui.forEach((q, i) => { if (q != null) g.has(q) ? g.get(q).push(i) : g.set(q, [i]); }); return g; }, milieu = I => centre(solides(I.map(i => P[i]))) || centre(I.map(i => P[i]).filter(p => p.e)), D = {}; for (const [a, b, d] of liens || []) D[a + '|' + b] = D[b + '|' + a] = d;
  /* deux groupes se ressemblent par leurs empreintes, et par ce que donne chaque voix entendue de loin, plus grave ou plus aiguë */
  const part = I => { const s = {}; if (source) for (const i of I) if (source[i] >= 0) s[source[i]] = (s[source[i]] || 0) + P[i].b - P[i].a; return s; }, lien = (A, B) => { let s = 0, n = 0; for (const a in A) for (const b in B) { const d = a === b ? .3 : D[a + '|' + b]; if (d != null) { const w = Math.min(A[a], B[b]); s += w * d; n += w; } } return n ? s / n : null; };
  for (let g = G(); g.size > N && g.size > 1; g = G()) { const L = [...g].map(([q, I]) => ({ q, I, c: milieu(I), s: part(I), t: I.reduce((s, i) => s + P[i].b - P[i].a, 0) })); let m = -9, x, y; for (const a of L) for (const b of L) { if (a.t < b.t || a === b) continue; const d = lien(a.s, b.s), s = (a.c && b.c ? pareil(a.c, b.c) : .2) + (d == null ? 0 : 1.5 * d) + Math.max(0, .25 - b.t * .02); if (s > m) { m = s; x = a; y = b; } } for (const i of y.I) qui[i] = x.q; }
  for (let g = G(); g.size < N; g = G()) { let m = 0, D2 = null, J = null; for (const I of g.values()) { const d = couperEnDeux(P, I, .5); if (!d) continue; if (d.gain > m) { m = d.gain; D2 = d; J = I; } } if (!D2) break; const q = nouveau(); for (const i of J) if (P[i].e && pareil(P[i].e, D2.B) > pareil(P[i].e, D2.A)) qui[i] = q; } return qui;
}
/** Sans inscription : corrige les prises de parole données à la mauvaise personne, et sépare deux personnes confondues.
    Les prises couvertes par la musique (m) ne comptent pas : une voix qu'on n'entend qu'en musique n'est pas quelqu'un.
    o : { portraits: { voix: ses versions }, temoins, combien } ; tout est facultatif.
    Rend { qui: numéro de voix de chaque prise (-2 : la musique), voix: { voix trouvée: numéro }, proches: paires de voix peut-être identiques,
           source: numéro avant tout regroupement, liens: [[voix, voix, à quel point c'est la même personne]] } */
export function verifier(T, { portraits, temoins, combien } = {}) {
  const J = T.map((_, i) => i).filter(i => !T[i].m), P = J.map(i => T[i]), qui = P.map(p => p.v); let n = Math.max(-1, ...qui) + 1;
  for (let v = 0, m = n; v < m; v++) { // deux personnes dans une seule voix ?
    const I = P.map((p, i) => i).filter(i => qui[i] === v), D = couperEnDeux(P, I, .9); if (!D || D.a.length < 2 || D.b.length < 2 || total(D.a.map(i => P[i])) < 3 || total(D.b.map(i => P[i])) < 3 || pareil(D.A, D.B) > .42 || Math.min(entre(P, D.a, D.a), entre(P, D.b, D.b)) - entre(P, D.a, D.b) < .15) continue; for (const i of I) if (P[i].e && pareil(P[i].e, D.B) > pareil(P[i].e, D.A)) qui[i] = n; n++;
  }
  for (let k = 0; k < 2; k++) { for (const [i, p] of P.entries()) { if (!p.e || p.d < .9) continue; let best = -1, v = qui[i], own = -1; for (let q = 0; q < n; q++) { const L = P.filter((x, j) => j !== i && qui[j] === q && x.e && x.d >= .7); if (!L.length || total(L) < 1.5) continue; const s = pareil(p.e, centre(L)); if (q === qui[i]) own = s; else if (s > best) { best = s; v = q; } } if (own >= 0 && best > own + .15 && best > .45) qui[i] = v; } }
  const source = [...qui], liens = []; if (portraits && temoins?.length) { const pour = v => P.filter((_, i) => source[i] === v); for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const M = [[a, b], [b, a]].filter(([x]) => portraits[x]).map(([x, y]) => marge(pour(y), portraits[x], temoins)).filter(m => m.t >= .6); if (M.length) liens.push([a, b, Math.round(M.reduce((s, m) => s + m.d, 0) / M.length * 1000) / 1000, Math.min(...M.map(m => m.d)), Math.min(...M.map(m => m.t))]); } }
  // l'oreille fine (f) : une empreinte plus sûre, sur les trois meilleurs moments de chaque voix. Elle s'ajoute à ce que disent les portraits ; sous deux secondes, elle ne prouve rien.
  const fin = P.some(p => p.f); if (fin) { const F = Array.from({ length: n }, (_, v) => { const L = P.filter((p, i) => p.f && source[i] === v); return total(L) >= 2 ? moyenne(L.map(p => [p.f, Math.min(6, p.d)])) : null; }), D = new Map(liens.map(l => [l[0] + '|' + l[1], l])); liens.length = 0; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const l = D.get(a + '|' + b) || [a, b, -.1, -.1, 0], f = F[a] && F[b] ? pareil(F[a], F[b]) : null; liens.push([a, b, Math.round((l[2] + (f ?? .3)) * 1000) / 1000, l[3], l[4], l[2], f]); } }
  // une personne en deux voix ? deux groupes qui se ressemblent entre eux autant qu'en eux-mêmes n'en font qu'un (mesuré : 0,63 au plus pour deux personnes, 1,02 au moins pour une seule)
  const G = Array.from({ length: n }, (_, v) => P.map((_, i) => i).filter(i => qui[i] === v && P[i].e && P[i].d >= .7)), proche = (A, B) => { if (!A.length || !B.length) return 0; const D = [A, B].filter(X => X.length > 3); return D.length ? entre(P, A, B) / Math.max(.08, Math.min(...D.map(X => entre(P, X, X)))) : pareil(centre(A.map(i => P[i])), centre(B.map(i => P[i]))) > .62 ? .7 : 0; };
  for (;;) { let m = .85, x = null; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const r = proche(G[a], G[b]); if (r > m) { m = r; x = G[a].length >= G[b].length ? [a, b] : [b, a]; } } if (!x) break; for (let i = 0; i < qui.length; i++) if (qui[i] === x[1]) qui[i] = x[0]; G[x[0]].push(...G[x[1]]); G[x[1]] = []; }
  for (const [a, b, d, min,, brut = d, f] of [...liens].sort((x, y) => y[2] - x[2])) if (f != null && !combien ? d >= LIEN_FIN : brut >= LIEN && min >= LIEN - .08) { const x = qui[source.indexOf(a)], y = qui[source.indexOf(b)]; if (x == null || y == null || x === y) continue; for (let i = 0; i < qui.length; i++) if (qui[i] === y) qui[i] = x; } /* la même personne, de loin ou en jouant un rôle */
  if (combien) { const Z = ajuster(P, qui, combien, () => n++, { source, liens }); for (let i = 0; i < qui.length; i++) qui[i] = Z[i];
    // puis chaque prise retrouve la personne dont elle est la plus proche
    if (portraits) { const K = [...new Set(qui)], INS = K.map(k => [...new Set(P.filter((_, i) => qui[i] === k && source[i] === P[i].v).map(p => p.v))].flatMap(v => portraits[v] || [])); if (INS.every(E => E.length)) attribuer(P.map((p, i) => ({ ...p, v: source[i] })), INS).forEach((r, i) => { if (P[i].e && P[i].d >= .9 && !P[i].m && r.g >= 0 && r.sur) qui[i] = K[r.g]; }); } }
  for (let v = 0; v < n; v++) G[v] = P.map((_, i) => i).filter(i => qui[i] === v && P[i].e && P[i].d >= .7);
  const proches = []; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (!combien && G[a].length && G[b].length && proche(G[a], G[b]) > .6) proches.push([a, b]);
  if (!combien) for (const [a, b, d] of [...liens].sort((x, y) => y[2] - x[2]).slice(0, 4)) { const x = qui[source.indexOf(a)], y = qui[source.indexOf(b)]; if (d > (fin ? .42 : .12) && x != null && y != null && x !== y && !proches.some(p => p.includes(x) && p.includes(y))) proches.push([x, y]); }
  const Q = T.map(() => -2), Z2 = T.map(() => -2), voix = {}, S = {}; J.forEach((i, k) => { Q[i] = qui[k]; Z2[i] = source[k]; const s = S[T[i].v] ||= {}; s[qui[k]] = (s[qui[k]] || 0) + T[i].b - T[i].a; }); for (const p of T) voix[p.v] = S[p.v] ? +Object.entries(S[p.v]).sort((a, b) => b[1] - a[1])[0][0] : -2; T.forEach((p, i) => { if (p.m) Q[i] = voix[p.v]; });
  return { qui: Q, voix, proches, source: Z2, liens: liens.map(l => l.slice(0, 3)) };
}
/* ── reconnaître quelqu'un malgré la distance, le bruit et les voix jouées ──
   Une même voix, de loin, sous un objet ou dans un rôle, donne une empreinte très différente. On la compare donc à plusieurs versions de chaque personne :
   telle quelle, de loin, étouffée, plus grave, plus aiguë. Et pour savoir si c'est vraiment elle, à des témoins : des voix de synthèse, qui ne sont celles de personne. */
const enListe = e => Array.isArray(e) ? e : [e], versions = (e, E) => { let m = -1; for (const v of E) { const s = pareil(e, v); if (s > m) m = s; } return m; }, poids = p => Math.min(6, p.d), claire = p => p.e && p.d >= .6 && !p.m;
/** de combien ce groupe de prises ressemble plus à cette personne qu'aux trois témoins les plus proches */
export function marge(L, E, temoins) { L = L.filter(claire); const t = L.reduce((s, p) => s + poids(p), 0); if (!t) return { d: -1, t: 0 }; const moy = V => L.reduce((s, p) => s + poids(p) * versions(p.e, V), 0) / t, s = moy(enListe(E)); if (!temoins?.length) return { d: s - .3, t }; const T = temoins.map(moy).sort((a, b) => b - a); return { d: s - (T[0] + T[1] + T[2]) / 3, t }; }
export const SUR = .13, LIEN = .3, LIEN_FIN = .6;
/** à qui ressemble le plus chaque prise : sa propre empreinte si elle est longue, sinon celle de toute sa voix. Rend [{ g, avis, s, sur, second }] */
function attribuer(P, INS, plus) {
  const voix = [...new Set(P.map(p => p.v))], idx = P.map((_, i) => i), par = {}; for (const v of voix) par[v] = idx.filter(i => P[i].v === v && claire(P[i])); let S = P.map((p, i) => INS.map((E, g) => (p.e ? versions(p.e, E) : 0) + (plus?.[i]?.[g] || 0))), R;
  for (let tour = 0; tour < 2; tour++) {
    const M = {}; for (const v of voix) { const t = par[v].reduce((s, i) => s + poids(P[i]), 0); M[v] = t >= .8 ? INS.map((_, g) => par[v].reduce((s, i) => s + poids(P[i]) * S[i][g], 0) / t) : null; }
    R = P.map((p, i) => { const m = M[p.v], w = !p.e ? 0 : m ? Math.max(0, Math.min(.75, (p.d - .4) / 1.6)) : 1, T = INS.map((_, g) => [(p.e ? w * S[i][g] : 0) + (m ? (1 - w) * m[g] : 0), g]).sort((a, b) => b[0] - a[0]), [s, g] = T[0] || [0, -1], d = T[1]; return { g, avis: g, s, sur: s - (d?.[0] ?? 0) >= .06, second: d ? d[1] : -1, ecart: s - (d?.[0] ?? 0) }; });
    if (!tour) { // l'oreille s'habitue à la pièce : les phrases les plus sûres de chacun servent aussi de modèles
      const A = INS.map((_, g) => idx.filter(i => claire(P[i]) && P[i].d >= 1 && R[i].g === g && S[i][g] > .42 && S[i].every((x, h) => h === g || S[i][g] - x > .12)).sort((a, b) => S[b][g] - S[a][g]).slice(0, 30));
      S = S.map((s, i) => s.map((x, g) => { if (!P[i].e || A[g].length < 2) return x; const T = A[g].filter(j => j !== i).map(j => pareil(P[i].e, P[j].e)).sort((a, b) => b - a).slice(0, 3); return T.length ? Math.max(x, T.reduce((a, b) => a + b, 0) / T.length - .08) : x; })); }
  }
  return R;
}
/** Une pièce déjà corrigée à la main sert de modèle : à qui ressemble chaque prise ? personnes : [versions de la voix, …] ;
    avant : [début, fin, personne, confiance de 0 à 1], ce que la pièce disait déjà : il faut une bonne raison pour en changer. Rend la même chose que verifier. */
export function suivre(T, personnes, avant = []) {
  const plus = T.map(p => { const r = personnes.map(() => 0); for (const [a, b, g, c] of avant) { const t = Math.min(b, p.b) - Math.max(a, p.a); if (t > 0 && g in r) r[g] += .3 * c * t / Math.max(.2, p.b - p.a); } return r; }), R = attribuer(T, personnes.map(enListe), plus), voix = {}, S = {}; T.forEach((p, i) => { const g = R[i].g, s = S[p.v] ||= {}; s[g] = (s[g] || 0) + p.b - p.a; }); for (const v in S) voix[v] = +Object.entries(S[v]).sort((a, b) => b[1] - a[1])[0][0];
  return { qui: T.map((p, i) => p.m ? -2 : R[i].g < 0 ? voix[p.v] : R[i].g), voix, proches: [], source: T.map(p => p.v), liens: [] };
}
/** Avec inscription : à quelle personne inscrite appartient chaque prise ? g : -1, on n'en est pas sûr, et avis dit à qui l'on pense.
    inscrits : [empreintes d'une personne, …]. Rend [{ g, sur, second, avis }] */
export function reconnaitre(P, inscrits, temoins) {
  const INS = inscrits.map(enListe), voix = [...new Set(P.map(p => p.v))], idx = P.map((_, i) => i), R = attribuer(P, INS);
  for (const v of voix) { // est-ce vraiment quelqu'un d'inscrit ? on le demande voix par voix, puis, dans une voix, personne par personne
    const V = idx.filter(i => P[i].v === v), G = [...new Set(V.map(i => R[i].g))], etat = {}; for (const g of G) { const m = marge(V.filter(i => R[i].g === g).map(i => P[i]), INS[g] || [], temoins); etat[g] = m.t < 1.5 ? null : m.d; }
    const connus = Object.values(etat).filter(d => d != null), mieux = connus.length ? Math.max(...connus) : null; for (const i of V) { const d = etat[R[i].g] ?? mieux; R[i].d = d; if (d == null ? R[i].s < .3 : d < SUR) { R[i].g = -1; } }
  } return R;
}
