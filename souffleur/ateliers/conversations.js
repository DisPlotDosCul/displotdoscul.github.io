// Qui parle avec qui ? Les gens d'une même conversation se laissent la parole : ils se coupent bien moins que le hasard ne le voudrait.
// Une télé, une radio, la table d'à côté, elles, n'attendent personne. C'est vrai de près comme de loin : le volume n'entre pas en compte.
const PAS = 10, ECARTS = [7, 11, 17, 26, 39, 58].flatMap(d => [-d, d]); // dixièmes de seconde ; décalages en secondes, pour savoir ce que le hasard donnerait au même moment de la soirée
/** L : [{ v, a, b }], v la voix. Rend, pour chaque paire, [recouvrement observé / attendu, secondes attendues] : autour de 0,2 dans une conversation, autour de 1 entre inconnus. */
export function croisements(L, S) {
  const n = Math.ceil(S * PAS) + 1, M = new Map(); for (const { v, a, b } of L) { let m = M.get(v); if (!m) M.set(v, m = new Uint8Array(n)); m.fill(1, Math.max(0, Math.round(a * PAS)), Math.min(n, Math.round(b * PAS))); }
  const K = [...M.keys()], O = new Map(); for (let i = 0; i < K.length; i++) for (let j = i + 1; j < K.length; j++) {
    const A = M.get(K[i]), B = M.get(K[j]), rec = d => { let s = 0, u = Math.max(0, -d), z = Math.min(n, n - d); for (let t = u; t < z; t++) s += A[t] & B[t + d]; return s; }; let e = 0; for (const d of ECARTS) e += rec(d * PAS); e /= ECARTS.length; O.set(K[i] + '|' + K[j], [(rec(0) + 15) / (e + 15), e / PAS]);
  } return { K, z: (a, b) => O.get(a + '|' + b) || O.get(b + '|' + a) || [1, 0] };
}
/** les conversations : on réunit les voix qui se répondent. Rend des groupes de voix, et pour chacun le temps de parole. */
export function conversations(L, S, seuil = .65) {
  const { K, z } = croisements(L, S), T = new Map(); for (const { v, a, b } of L) T.set(v, (T.get(v) || 0) + b - a); let G = K.map(v => [v]);
  const lien = (g, h) => { let s = 0, w = 0; for (const a of g) for (const b of h) { const [r, e] = z(a, b), p = Math.min(30, e); s += p * r; w += p; } return w ? [s / w, w] : [1, 0]; };
  for (;;) { let m = seuil, p = null; for (let i = 0; i < G.length; i++) for (let j = i + 1; j < G.length; j++) { const [r, w] = lien(G[i], G[j]); if (w >= 1 && r < m) { m = r; p = [i, j]; } } if (!p) break; G[p[0]].push(...G[p[1]]); G.splice(p[1], 1); }
  return { G: G.map(g => ({ V: g, t: g.reduce((s, v) => s + T.get(v), 0) })).sort((a, b) => b.t - a.t), lien };
}
