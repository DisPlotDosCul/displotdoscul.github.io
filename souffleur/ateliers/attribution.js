// Vérifier qui a parlé, en comparant les empreintes des voix. Une prise : { v: voix trouvée, e: empreinte, d: secondes où la personne parle seule }
import { moyenne, pareil } from './ecoute.js';
const total = L => L.reduce((s, p) => s + p.d, 0), solides = L => L.filter(p => p.e && p.d >= .7);
const centre = L => L.length ? moyenne(L.map(p => [p.e, Math.min(6, p.d)])) : null;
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
    qui : le nom de la voix de chaque prise ; nouveau() donne un nom de plus */
export function ajuster(P, qui, N, nouveau) {
  qui = [...qui]; const G = () => { const g = new Map(); qui.forEach((q, i) => { if (q != null) g.has(q) ? g.get(q).push(i) : g.set(q, [i]); }); return g; }, milieu = I => centre(solides(I.map(i => P[i]))) || centre(I.map(i => P[i]).filter(p => p.e));
  for (let g = G(); g.size > N && g.size > 1; g = G()) { const L = [...g].map(([q, I]) => ({ q, I, c: milieu(I), t: I.reduce((s, i) => s + P[i].b - P[i].a, 0) })); let m = -9, x, y; for (const a of L) for (const b of L) { if (a.t < b.t || a === b) continue; const s = (a.c && b.c ? pareil(a.c, b.c) : .2) + Math.max(0, .25 - b.t * .02); if (s > m) { m = s; x = a; y = b; } } for (const i of y.I) qui[i] = x.q; }
  for (let g = G(); g.size < N; g = G()) { let m = 0, D = null, J = null; for (const I of g.values()) { const d = couperEnDeux(P, I, .5); if (!d) continue; if (d.gain > m) { m = d.gain; D = d; J = I; } } if (!D) break; const q = nouveau(); for (const i of J) if (P[i].e && pareil(P[i].e, D.B) > pareil(P[i].e, D.A)) qui[i] = q; } return qui;
}
/** Sans inscription : corrige les prises de parole données à la mauvaise personne, et sépare deux personnes confondues.
    Rend { qui: numéro de voix de chaque prise, proches: paires de voix peut-être identiques } */
export function verifier(P) {
  const qui = P.map(p => p.v); let n = Math.max(-1, ...qui) + 1;
  for (let v = 0, m = n; v < m; v++) { // deux personnes dans une seule voix ?
    const I = P.map((p, i) => i).filter(i => qui[i] === v), D = couperEnDeux(P, I, .9); if (!D || D.a.length < 2 || D.b.length < 2 || total(D.a.map(i => P[i])) < 3 || total(D.b.map(i => P[i])) < 3 || pareil(D.A, D.B) > .42) continue; for (const i of I) if (P[i].e && pareil(P[i].e, D.B) > pareil(P[i].e, D.A)) qui[i] = n; n++;
  }
  for (let k = 0; k < 2; k++) { for (const [i, p] of P.entries()) { if (!p.e || p.d < .9) continue; let best = -1, v = qui[i], own = -1; for (let q = 0; q < n; q++) { const L = P.filter((x, j) => j !== i && qui[j] === q && x.e && x.d >= .7); if (!L.length || total(L) < 1.5) continue; const s = pareil(p.e, centre(L)); if (q === qui[i]) own = s; else if (s > best) { best = s; v = q; } } if (own >= 0 && best > own + .15 && best > .45) qui[i] = v; } }
  const C = Array.from({ length: n }, (_, v) => centre(solides(P.filter((_, i) => qui[i] === v)))), proches = []; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) if (C[a] && C[b] && pareil(C[a], C[b]) > .62) proches.push([a, b]); return { qui, proches };
}
/** Avec inscription : à quelle personne inscrite appartient chaque prise ? -1 : une voix qui n'est pas inscrite.
    inscrits : [empreinte, …]. Rend [{ g, sur, second }] */
export function reconnaitre(P, inscrits) {
  let E = inscrits; const voix = [...new Set(P.map(p => p.v))]; let R = [];
  for (let k = 0; k < 2; k++) {
    const C = {}; for (const v of voix) { const L = solides(P.filter(p => p.v === v)); if (total(L) >= 1.5) C[v] = centre(L); }
    const haut = E.map(e => Math.max(0, ...Object.values(C).map(c => pareil(c, e)))); // une voix nettement moins proche que la meilleure est celle de quelqu'un d'autre
    R = P.map(p => { const c = C[p.v]; let w = !p.e ? 0 : c ? Math.max(0, Math.min(.75, (p.d - .4) / 1.6)) : 1; if (c && p.e && p.d >= .6) { const T = E.map((e, g) => [pareil(p.e, e), g]).sort((a, b) => b[0] - a[0]), g0 = E.map((e, g) => [pareil(c, e), g]).sort((a, b) => b[0] - a[0])[0][1]; if (T[0][1] !== g0 && T[0][0] > .42 && T[0][0] - pareil(p.e, E[g0]) > .1) w = 1; /* cette phrase-là vient clairement de quelqu'un d'autre */ } const S = E.map((e, g) => c && pareil(c, e) < haut[g] - .25 && pareil(c, e) < .62 ? [Math.min(.3, pareil(c, e)), g] : [(p.e && w ? w * pareil(p.e, e) : 0) + (c && w < 1 ? (1 - w) * pareil(c, e) : 0), g]).sort((a, b) => b[0] - a[0]); const [s, g] = S[0] || [0, -1], d = S[1]; return s < .38 ? { g: -1, sur: s < .3, second: g } : { g, sur: s - (d?.[0] ?? 0) >= .06, second: d ? d[1] : -1 }; });
    E = inscrits.map((e, g) => moyenne([[e, 8], ...P.filter((p, i) => R[i].g === g && R[i].sur && p.e && p.d >= 1).slice(0, 40).map(p => [p.e, Math.min(3, p.d) / 2])])); // l'oreille s'habitue à l'acoustique de la pièce
  } return R;
}
