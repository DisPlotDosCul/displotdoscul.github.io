// Relit des poids 4 bits (et quelques poids 32 bits) en 8 bits : sans carte graphique, le navigateur calcule alors deux à quatre fois plus vite,
// sans rien perdre à l'oreille (mesuré : mêmes écarts avec la version complète). Couche par couche, pour ne pas remplir la mémoire.
/** plan : { octets, couches: [[K, N, poids, echelles, zeros, vers, versEchelles, bits?]], points: [[K, N, poids, vers, versEchelles]], copies: [[de, taille, vers]] }
    lire(o, n) rend n octets du fichier d'origine ; ecrire(o, octets) range le résultat ; sur(p) dit où l'on en est, de 0 à 1 */
export function convertir(plan, lire, ecrire, sur = () => {}) {
  const f16 = new Float32Array(65536); if (plan.demi) for (let i = 0; i < 65536; i++) { const e = i >> 10 & 31, m = i & 1023, v = e ? e === 31 ? 0 : 2 ** (e - 15) * (1 + m / 1024) : m * 2 ** -24; f16[i] = i & 32768 ? -v : v; } // demi-précision : seize bits par nombre
  const demis = (o, n) => { const b = lire(o, n * 2), u = b.byteOffset % 2 ? new Uint16Array(b.slice().buffer) : new Uint16Array(b.buffer, b.byteOffset, n), r = new Float32Array(n); for (let i = 0; i < n; i++) r[i] = f16[u[i]]; return r; };
  const reels = plan.demi ? demis : (o, n) => { const b = lire(o, n * 4); return b.byteOffset % 4 ? new Float32Array(b.slice().buffer) : new Float32Array(b.buffer, b.byteOffset, n); }, tot = plan.couches.length + (plan.points || []).length; let fait = 0;
  const ranger = (K, N, iw, ie, colonne) => { // une colonne par sortie, rangées par paquets de 32 : la mémoire suit mieux
    const E = new Float32Array(N), W = new Int8Array(K * N), T = new Int8Array(K * 32);
    for (let n0 = 0; n0 < N; n0 += 32) {
      const nl = Math.min(32, N - n0); for (let j = 0; j < nl; j++) { const c = colonne(n0 + j); let m = 0; for (let k = 0; k < K; k++) { const a = c[k] < 0 ? -c[k] : c[k]; if (a > m) m = a; } const e = m / 127 || 1, f = 1 / e; E[n0 + j] = e; for (let k = 0; k < K; k++) { const v = c[k] * f; T[k * 32 + j] = v < 0 ? v - .5 : v + .5; } }
      for (let k = 0; k < K; k++) { const p = k * N + n0, t = k * 32; for (let j = 0; j < nl; j++) W[p + j] = T[t + j]; }
    }
    ecrire(iw, new Uint8Array(W.buffer)); ecrire(ie, new Uint8Array(E.buffer)); sur(++fait / tot);
  };
  for (const [K, N, iq, is, iz, iw, ie, bits = 4] of plan.couches) {
    const nb = Math.ceil(K / 32), S = reels(is, N * nb), c = new Float32Array(nb * 32), pas = bits === 8 ? 32 : 16, zl = bits === 8 ? nb : Math.ceil(nb / 2), Q = lire(iq, N * nb * pas), Z = iz < 0 ? null : lire(iz, N * zl);
    ranger(K, N, iw, ie, n => {
      for (let b = 0, k = 0; b < nb; b++) { const s = S[n * nb + b], o = (n * nb + b) * pas;
        if (bits === 8) { const z = Z ? Z[n * zl + b] : 128; for (let i = 0; i < 32; i++) c[k++] = (Q[o + i] - z) * s; }
        else { const z = Z ? (Z[n * zl + (b >> 1)] >> (b & 1 ? 4 : 0)) & 15 : 8; for (let i = 0; i < 16; i++) { const v = Q[o + i]; c[k++] = ((v & 15) - z) * s; c[k++] = ((v >> 4) - z) * s; } } } return c;
    });
  }
  for (const [K, N, iq, iw, ie] of plan.points || []) { const F = reels(iq, K * N); ranger(K, N, iw, ie, n => F.subarray(n * K, n * K + K)); }
  for (const [a, n, b, demi] of plan.copies || []) if (demi) for (let i = 0; i < n; i += 2097152) { const k = Math.min(2097152, n - i); ecrire(b + i * 2, new Uint8Array(demis(a + i, k / 2).buffer)); } else for (let i = 0; i < n; i += 4194304) ecrire(b + i, lire(a + i, Math.min(4194304, n - i)));
}
