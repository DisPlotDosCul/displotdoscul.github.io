// Espagnol → français, sans internet. Modèle libre opus-mt-es-fr (Université d'Helsinki, CC BY 4.0).
const FIN = 0, VIDE = 74821, LARGEUR = 3;
export class Dictionnaire {
  constructor(ort, enc, dec, tok) { this.ort = ort; this.enc = enc; this.dec = dec; this.mots = tok.model.vocab.map(v => v[0]); this.prix = new Map(tok.model.vocab.map(([m, p], i) => [m, [i, p]])); this.long = 18; }
  /** découpage le plus probable de la phrase en morceaux connus */
  ids(texte) {
    const R = []; for (const m of texte.normalize('NFKC').trim().split(/\s+/)) {
      const c = [...('▁' + m)], n = c.length, S = new Float64Array(n + 1).fill(-1e9), D = Array(n + 1); S[0] = 0;
      for (let i = 0; i < n; i++) { if (S[i] <= -1e9) continue; let s = ''; for (let j = i; j < Math.min(n, i + this.long); j++) { s += c[j]; const p = this.prix.get(s); if (p && S[i] + p[1] > S[j + 1]) { S[j + 1] = S[i] + p[1]; D[j + 1] = [i, p[0]]; } } if (S[i + 1] <= -1e9) { S[i + 1] = S[i] - 30; D[i + 1] = [i, 1]; } }
      const L = []; for (let i = n; i; i = D[i][0]) L.push(D[i][1]); R.push(...L.reverse());
    } return [...R, FIN];
  }
  async traduire(texte) { const F = texte.replace(/\[[^\]]*\]/g, ' … ').match(/[^.!?…]+[.!?…]*\s*/g) || [texte], R = []; for (const f of F) if (/[\p{L}\p{N}]/u.test(f)) R.push(await this.phrase(f.trim())); return R.join(' ').replace(/\s+([?!;:])/g, ' $1').trim(); }
  async phrase(texte) {
    const { ort } = this, I = this.ids(texte), n = I.length, B = LARGEUR, i64 = (a, d) => new ort.Tensor('int64', BigInt64Array.from(a, BigInt), d), F = (a, d) => new ort.Tensor('float32', a, d);
    const h = (await this.enc.run({ input_ids: i64(I, [1, n]), attention_mask: i64(I.map(() => 1), [1, n]) })).last_hidden_state.data, H = new Float32Array(B * h.length); for (let b = 0; b < B; b++) H.set(h, b * h.length);
    const fixe = { encoder_attention_mask: i64(Array(B * n).fill(1), [B, n]), encoder_hidden_states: F(H, [B, n, 512]) }, vide = () => F(new Float32Array(0), [B, 8, 0, 64]); let C = {}; for (let k = 0; k < 6; k++) for (const w of ['key', 'value']) { C[`past_key_values.${k}.decoder.${w}`] = vide(); C[`past_key_values.${k}.encoder.${w}`] = vide(); }
    let L = Array.from({ length: B }, (_, b) => ({ t: [], s: b ? -1e9 : 0 })), der = Array(B).fill(VIDE), cache = false; const finis = [], max = Math.min(200, 2 * n + 12);
    for (let pas = 0; pas < max; pas++) {
      const o = await this.dec.run({ ...fixe, ...C, input_ids: i64(der, [B, 1]), use_cache_branch: new ort.Tensor('bool', [cache], [1]) }), l = o.logits.data, V = l.length / B, T = [];
      for (let b = 0; b < B; b++) { if (L[b].s <= -1e8) continue; const d = b * V; l[d + VIDE] = -1e9; let m = -1e9; for (let i = 0; i < V; i++) if (l[d + i] > m) m = l[d + i]; let z = 0; for (let i = 0; i < V; i++) if (l[d + i] > m - 20) z += Math.exp(l[d + i] - m); const lz = Math.log(z), P = []; for (let i = 0; i < V; i++) { const v = l[d + i]; if (v < m - 14) continue; if (P.length < 2 * B || v > P[P.length - 1][0]) { P.push([v, i]); P.sort((x, y) => y[0] - x[0]); if (P.length > 2 * B) P.pop(); } } for (const [v, i] of P) T.push({ b, i, s: L[b].s + v - m - lz }); }
      T.sort((x, y) => y.s - x.s); const N = []; for (const c of T) { if (c.i === FIN) { finis.push({ t: L[c.b].t, s: c.s / (L[c.b].t.length + 1) }); if (finis.length >= B) break; } else if (N.length < B) N.push(c); if (N.length === B) break; }
      if (finis.length >= B || !N.length || finis.length && Math.max(...finis.map(f => f.s)) > N[0].s / (pas + 1)) break; while (N.length < B) N.push({ ...N[0], s: -1e9 });
      const c2 = {}, ordre = N.map(c => c.b); for (let k = 0; k < 6; k++) for (const w of ['key', 'value']) { const p = o[`present.${k}.decoder.${w}`], q = p.data, t = q.length / B, r = new Float32Array(q.length); ordre.forEach((b, j) => r.set(q.subarray(b * t, b * t + t), j * t)); c2[`past_key_values.${k}.decoder.${w}`] = F(r, p.dims); c2[`past_key_values.${k}.encoder.${w}`] = cache ? C[`past_key_values.${k}.encoder.${w}`] : o[`present.${k}.encoder.${w}`]; }
      L = N.map(c => ({ t: [...L[c.b].t, c.i], s: c.s })); der = N.map(c => c.i); C = c2; cache = true;
    }
    const m = [...finis, ...L.filter(x => x.s > -1e8).map(x => ({ t: x.t, s: x.s / (x.t.length + 1) - .5 }))].sort((a, b) => b.s - a.s)[0]; return m.t.map(i => this.mots[i]).join('').replaceAll('▁', ' ').trim();
  }
}
