// La mise au propre, quand tout est écrit. Deux personnes parlent en même temps : chacune est écoutée seule, mais le micro entend les deux,
// et la même phrase se retrouve chez l'une et chez l'autre. Ici, on rend chaque mot à la personne qui l'a dit, et ce qui reste inaudible devient [~].
const { net } = globalThis.Mots, parole = m => /[\p{L}\p{N}]/u.test(m), nus = x => x.split(/\s+/).filter(parole).map(m => net(m).join(' '));
/** la plus longue suite de mots communs à A et B : ses places dans A ; ok(i, j) peut refuser une paire. Rend aussi les places dans B (deux) */
export function communs(A, B, ok = () => true, deux) {
  const n = A.length, m = B.length, T = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1)); for (let i = 1; i <= n; i++) for (let j = 1; j <= m; j++) T[i][j] = A[i - 1] === B[j - 1] && ok(i - 1, j - 1) ? T[i - 1][j - 1] + 1 : Math.max(T[i - 1][j], T[i][j - 1]);
  const R = []; for (let i = n, j = m; i && j;) if (A[i - 1] === B[j - 1] && ok(i - 1, j - 1) && T[i][j] === T[i - 1][j - 1] + 1) { R.unshift(--i); deux?.unshift(--j); } else if (T[i - 1][j] >= T[i][j - 1]) i--; else j--; return R;
}
/** la phrase sans ses mots de..à (places comptées sans la ponctuation) */
function garder(l, de, a) {
  const M = l.x.split(/\s+/).filter(Boolean); let k = -1; const G = M.filter(m => { if (parole(m)) k++; return k >= de && k < a; }); let x = G.join(' ').replace(/^[^\p{L}\p{N}¿¡«"(]+/u, ''); if (de && /^\p{Lu}/u.test(l.x.replace(/^[¿¡«"(]+/, '')) || /[.?!…]$/.test(M[M.indexOf(G[0]) - 1] || '')) x = x.replace(/\p{L}/u, c => c.toUpperCase()); const w = l.w.slice(de, a); return { ...l, x, w, a: de ? w[0][0] : l.a, b: a < l.w.length ? w.at(-1)[1] : l.b };
}
/** S : les répliques, avec l'instant de chaque mot (w) ; qui, voix : le verdict des empreintes ; proba(v, a, b) : à quel point la voix v parle à ce moment (0 à 255) */
export function propre(S, { qui, voix }, proba, prises = []) {
  const de = l => l.g ?? (l.k >= 0 && qui[l.k] != null ? qui[l.k] : voix?.[l.v] ?? l.v), L = S.map(l => ({ ...l })).sort((x, y) => x.a - y.a), bon = l => l.x && !l.m && l.w && l.w.length === nus(l.x).length, trou = l => ({ ...l, x: '', w: null, q: ['trou'], alt: [...new Set([l.x, ...(l.alt || [])])].filter(Boolean) });
  const parle = (v, W) => W.reduce((s, w) => s + proba(v, w[0], w[1]), 0) / W.length;
  // la même phrase chez deux personnes : elle reste à celle dont la voix domine à cet instant-là
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length && L[j].a < L[i].b + .1; j++) {
    const x = L[i], y = L[j]; if (!bon(x) || !bon(y) || x.v === y.v) continue; const A = nus(x.x), B = nus(y.x), dj = [], di = communs(A, B, (p, q) => Math.abs(x.w[p][0] - y.w[q][0]) < .7, dj), m = Math.min(A.length, B.length); if (di.length < Math.max(1, .5 * m)) continue;
    const nx = parle(x.v, x.w) - parle(y.v, x.w), ny = parle(y.v, y.w) - parle(x.v, y.w); if (m === 1 && Math.min(parle(x.v, x.w), parle(y.v, y.w)) > 150) continue; // deux « oui » au même moment, ça arrive
    const pX = nx + 12 * Math.min(4, A.length - B.length) >= ny, P = pX ? j : i, p = L[P], D = pX ? dj : di, n = p.w.length; if (D.length >= .5 * n) { const t = trou(p); L[P] = t; if (p === x) break; continue; }
    const k = D.filter((d, z) => d === z).length, f = D.filter((d, z) => d === n - D.length + z).length; if (k > 1 && k >= f) L[P] = garder(p, k, n); else if (f > 1) L[P] = garder(p, 0, n - f);
  }
  // un mot dit pendant que cette voix se tait et qu'une autre parle : il est à l'autre (mesuré : vrai neuf fois sur dix)
  const V2 = [...new Set([...Object.keys(voix || {}).map(Number), ...S.map(l => l.v)])], R = [];
  for (const l of L) {
    if (!bon(l)) { R.push(l); continue; } const n = l.w.length, chez = l.w.map(([a, b]) => { const moi = proba(l.v, a, b); let v = l.v, m = Math.max(150, moi + 110); for (const q of V2) if (q !== l.v) { const p = proba(q, a, b); if (p > m) { m = p; v = q; } } return v; });
    const B = []; for (let i = 0; i < n; i++) if (B.at(-1)?.v === chez[i]) B.at(-1).z = i + 1; else B.push({ v: chez[i], a: i, z: i + 1 }); for (const b of B) if (b.v !== l.v && b.a && b.z < n && b.z - b.a < 2) b.v = l.v; /* un petit mot au milieu d'une phrase : l'instant est trop court pour trancher */
    const C = []; for (const b of B) if (C.at(-1)?.v === b.v) C.at(-1).z = b.z; else C.push(b); if (C.length === 1 && C[0].v === l.v) { R.push(l); continue; }
    for (const b of C) { const m = garder(l, b.a, b.z); if (b.v === l.v) { R.push(m); continue; } const dit = nus(m.x); if (L.some(o => o !== l && o.v === b.v && o.x && o.b > m.a - 1 && o.a < m.b + 1 && communs(dit, nus(o.x)).length >= .6 * dit.length)) continue; R.push({ ...m, a: m.w[0][0], b: m.w.at(-1)[1], v: b.v, k: prises.findIndex(p => p.v === b.v && p.b > m.a - .5 && p.a < m.b + .5), alt: [], q: [...new Set([...l.q, 'passe'])] }); }
  }
  return R.map(l => ({ ...flouter(l), g: de(l) })).sort((x, y) => x.a - y.a);
}
/** Un mot que le modèle devine sans y croire, et que ses autres écoutes n'ont pas entendu, est faux trois fois sur quatre (mesuré) : il devient [~].
    Ce qui avait été deviné reste proposé à la correction. */
export const FLOU = '[~]';
export function flouter(l) {
  if (!l.x || !l.w || l.m || l.w.length !== nus(l.x).length) return l; const F = l.w.map(([, , p, n]) => p < -.8 && n < 2 || p < -.4 && n === 0); if (!F.includes(true)) return l; const n = F.length, M = l.x.split(/\s+/).filter(Boolean); let k = -1; const q = [...new Set([...l.q, 'flou'])], alt = [...new Set([l.x, ...(l.alt || [])])];
  const T = nus(l.x); for (let i = 0; i < n; i++) if (F[i] && !F[i - 1] && !F[i + 1] && n > 1 && T[i].length < 4) F[i] = false; /* un petit mot isolé : le sens le rattrape, inutile de trouer la phrase */ if (!F.includes(true)) return l; for (let i = 1; i + 1 < n; i++) if (!F[i] && F[i - 1] && F[i + 1] && T[i].length < 4) F[i] = true; // un petit mot perdu entre deux passages flous
  if (F.filter(Boolean).length > .6 * n) return { ...l, x: FLOU, w: null, q, alt };
  const O = []; for (const m of M) { if (parole(m)) k++; if (F[Math.max(0, k)]) { const fin = m.match(/[.?!…]+$/)?.[0] || ''; if (O.at(-1)?.startsWith(FLOU)) O[O.length - 1] = FLOU + fin; else if (parole(m)) O.push(FLOU + fin); else O.push(m); } else O.push(m); } return { ...l, x: O.join(' '), w: l.w.filter((_, i) => !F[i]), q, alt };
}

/* ── de quoi douter ? ───────────────────────────────────────
   Pour chaque mot, la probabilité (en %) qu'il soit faux. Réglée sur seize dialogues dont on connaît le texte exact : le modèle hésite, une autre écoute dit autre chose, ses voisins sont fragiles, le mot n'existe pas. */
/** Un mot qui revient dans la pièce est bien plus souvent juste : quand l'appli hésitait, 82 fois sur 100 au lieu de 38 s'il n'apparaît qu'une fois (mêmes seize dialogues). */
export function recouper(L) { const ou = new Map(), M = L.map((l, i) => { const m = l.x && l.dt ? nus(l.x) : []; for (const w of m) if (w.length > 3) (ou.get(w) || ou.set(w, new Set()).get(w)).add(i); return m; }); L.forEach((l, i) => { if (l.dt?.length === M[i].length) l.dt = l.dt.map((d, k) => M[i][k].length < 4 ? d : Math.min(97, Math.round(d * (ou.get(M[i][k]).size > 1 ? .45 : 1.3)))); }); return L; }
const POIDS = [-4.42, -1.44, 3.35, 0, 2, .54, 1.24, .68, 2.49, .48, .35, .54, -.39, -.36, .04, .34, -.19, .2, 1.13, .59, .59, 1.34, .16, .12];
export function douter(l, rang) {
  const M = nus(l.x || ''), w = l.w?.length === M.length ? l.w : null; if (!M.length) return null; const { net, connait } = self.Mots, moy = w ? w.reduce((s, q) => s + Math.max(-3, q[2] ?? -1), 0) / w.length : -1, vit = Math.min(6, M.length / Math.max(.3, l.b - l.a)) / 6, a = q => l.q?.includes(q) ? 1 : 0;
  return M.map((m, i) => { const c = net(m).join(''); if (!c) return 0; const r = /^\d+$/.test(c) ? 500 : Math.min(...net(m).map(rang).map((v, k, T) => -v)) * -1, p = Math.max(-4, w?.[i][2] ?? -1), n = w?.[i][3] ?? -1, pv = Math.max(-4, w ? Math.min(w[i - 1]?.[2] ?? 0, w[i + 1]?.[2] ?? 0) : -1), bord = !i || i === M.length - 1;
    const X = [1, -p, Math.sqrt(Math.max(0, -p) + 1e-3), 0, +(n === 0), +(n === 1), +(n < 0), -pv, -moy, +(M.length < 4), +(M.length < 8), +(!!w && w[i][1] - w[i][0] < .09), +(c.length > 5), +connait(c, l.l || 'fr'), +bord, vit, a('diff'), a('seul'), a('doute'), a('flou'), Math.log10(r + 10) / 6, +(r > 1e5), +(/^\p{Lu}/u.test(m) && c.length > 3 && !bord), +(r < 60)]; let s = 0; X.forEach((x, j) => s += x * POIDS[j]); return Math.round(100 / (1 + Math.exp(-s))); });
}
