// Relit des poids 4 bits en 8 bits : sans carte graphique, le navigateur calcule alors beaucoup plus vite.
/** plan : { octets, couches: [[K, N, poids, echelles, zeros, vers, versEchelles]] } ; q : le fichier d'origine */
export function convertir(plan, q) {
  const R = new Uint8Array(plan.octets), W = new Int8Array(R.buffer);
  for (const [K, N, iq, is, iz, iw, ie] of plan.couches) {
    const nb = Math.ceil(K / 32), S = new Float32Array(q.buffer.slice(q.byteOffset + is, q.byteOffset + is + N * nb * 4)), E = new Float32Array(R.buffer, ie, N), col = new Float32Array(K), zl = Math.ceil(nb / 2);
    for (let n = 0; n < N; n++) {
      let m = 0; for (let b = 0; b < nb; b++) { const s = S[n * nb + b], z = iz < 0 ? 8 : (q[iz + n * zl + (b >> 1)] >> (b & 1 ? 4 : 0)) & 15, o = iq + (n * nb + b) * 16; for (let i = 0; i < 32; i++) { const k = b * 32 + i; if (k >= K) break; const v = (((q[o + (i >> 1)] >> (i & 1 ? 4 : 0)) & 15) - z) * s; col[k] = v; const a = v < 0 ? -v : v; if (a > m) m = a; } }
      const e = m / 127 || 1; E[n] = e; for (let k = 0, p = iw + n; k < K; k++, p += N) W[p] = Math.round(col[k] / e);
    }
  }
  return R;
}
