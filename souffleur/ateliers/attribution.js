// Vérifier qui a parlé, en comparant les empreintes des voix. Une prise : { v: voix trouvée, e: empreinte, d: secondes où la personne parle seule }
import { moyenne, pareil } from './ecoute.js';
const total = L => L.reduce((s, p) => s + p.d, 0), solides = L => L.filter(p => p.e && p.d >= .7);
const centre = L => L.length ? moyenne(L.map(p => [p.e, Math.min(6, p.d)])) : null;
/** Sans inscription : corrige les prises de parole données à la mauvaise personne, et sépare deux personnes confondues.
    Rend { qui: numéro de voix de chaque prise, proches: paires de voix peut-être identiques } */
export function verifier(P) {
  const qui = P.map(p => p.v); let n = Math.max(-1, ...qui) + 1;
  for (let v = 0, m = n; v < m; v++) { // deux personnes dans une seule voix ?
    const I = P.map((p, i) => i).filter(i => qui[i] === v && P[i].e && P[i].d >= .9); if (I.length < 4) continue; let a = I[0], b = I[0], s = 2; for (const i of I) for (const j of I) { const x = pareil(P[i].e, P[j].e); if (x < s) { s = x; a = i; b = j; } }
    let A = P[a].e, B = P[b].e, G = []; for (let k = 0; k < 8; k++) { G = I.map(i => pareil(P[i].e, A) >= pareil(P[i].e, B) ? 0 : 1); const La = I.filter((_, k2) => !G[k2]).map(i => P[i]), Lb = I.filter((_, k2) => G[k2]).map(i => P[i]); if (!La.length || !Lb.length) break; A = centre(La); B = centre(Lb); }
    const La = I.filter((_, k) => !G[k]), Lb = I.filter((_, k) => G[k]); if (La.length < 2 || Lb.length < 2 || total(La.map(i => P[i])) < 3 || total(Lb.map(i => P[i])) < 3 || pareil(A, B) > .42) continue; for (const i of P.keys()) if (qui[i] === v && P[i].e && pareil(P[i].e, B) > pareil(P[i].e, A)) qui[i] = n; n++;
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
