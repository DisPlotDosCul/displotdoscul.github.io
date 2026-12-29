// D'une photo à un portrait en papier découpé : quelques aplats de couleur, aucun morceau de photo gardé.
// Deux petits modèles libres de Google MediaPipe (Apache 2.0) : l'un repère cheveux, peau et vêtements, l'autre les traits du visage.
const N = 256, C = N * N;
const [FOND, CHEV, CORPS, FACE, HABIT, OBJET] = [0, 1, 2, 3, 4, 5];
/** un carré de l'image, éventuellement tourné, ramené à 256 × 256, valeurs de 0 à 1 */
function carre(img, cx, cy, cote, ang = 0, haut = 1) {
  const r = new Float32Array(C * 3), co = Math.cos(ang), si = Math.sin(ang), k = cote / N, { d, w, h } = img;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + .5 - N / 2) * k, v = (y + .5 - N / 2) * k * haut, X = Math.max(0, Math.min(w - 1.001, cx + u * co - v * si - .5)), Y = Math.max(0, Math.min(h - 1.001, cy + u * si + v * co - .5)), x0 = X | 0, y0 = Y | 0, fx = X - x0, fy = Y - y0, p = (y0 * w + x0) * 4, q = p + w * 4, o = (y * N + x) * 3;
    for (let c = 0; c < 3; c++) r[o + c] = ((d[p + c] * (1 - fx) + d[p + 4 + c] * fx) * (1 - fy) + (d[q + c] * (1 - fx) + d[q + 4 + c] * fx) * fy) / 255;
  } return r;
}
async function zonesDe(ort, s, x) { const o = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', x, [1, N, N, 3]) }), l = o[s.outputNames[0]].data, P = Array.from({ length: 6 }, () => new Float32Array(C)); for (let i = 0; i < C; i++) { let m = -1e9, z = 0; for (let c = 0; c < 6; c++) m = Math.max(m, l[i * 6 + c]); for (let c = 0; c < 6; c++) z += Math.exp(l[i * 6 + c] - m); for (let c = 0; c < 6; c++) P[c][i] = Math.exp(l[i * 6 + c] - m) / z; } return P; }
/** 478 points du visage, en coordonnées de l'image */
async function pointsDe(ort, s, img, cx, cy, cote, ang) {
  const o = await s.run({ [s.inputNames[0]]: new ort.Tensor('float32', carre(img, cx, cy, cote, ang), [1, N, N, 3]) }); let p, la = 1; for (const n of s.outputNames) { const t = o[n]; if (t.data.length === 1434) p = t.data; } const seuls = s.outputNames.filter(n => o[n].data.length === 1).map(n => o[n].data[0]); la = seuls[0]; if (!p) return null;
  const co = Math.cos(ang), si = Math.sin(ang), k = cote / N, R = []; for (let i = 0; i < 478; i++) { const u = (p[i * 3] - N / 2) * k, v = (p[i * 3 + 1] - N / 2) * k; R.push([cx + u * co - v * si, cy + u * si + v * co]); } return { R, la };
}
function flou(f, r) { const t = new Float32Array(C), g = new Float32Array(C), n = 2 * r + 1; for (let y = 0; y < N; y++) { let s = 0; for (let x = -r; x <= r; x++) s += f[y * N + Math.max(0, x)]; for (let x = 0; x < N; x++) { t[y * N + x] = s / n; s += f[y * N + Math.min(N - 1, x + r + 1)] - f[y * N + Math.max(0, x - r)]; } } for (let x = 0; x < N; x++) { let s = 0; for (let y = -r; y <= r; y++) s += t[Math.max(0, y) * N + x]; for (let y = 0; y < N; y++) { g[y * N + x] = s / n; s += t[Math.min(N - 1, y + r + 1) * N + x] - t[Math.max(0, y - r) * N + x]; } } return g; }
/** contours fermés d'un champ au-dessus d'un seuil, en unités de 0 à 100 */
function contours(f, seuil, minAire) {
  const M = N + 2, v = (x, y) => x < 1 || y < 1 || x > N || y > N ? -1 : f[(y - 1) * N + x - 1] - seuil, S = new Map(), cle = (x, y) => x * 4096 + y; const pt = (x0, y0, x1, y1) => { const a = v(x0, y0), b = v(x1, y1), t = a / (a - b); return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t]; };
  // chaque arête coupée est un point ; on relie les arêtes case par case
  for (let y = 0; y < M - 1; y++) for (let x = 0; x < M - 1; x++) {
    const a = v(x, y) > 0, b = v(x + 1, y) > 0, c = v(x + 1, y + 1) > 0, d = v(x, y + 1) > 0, k = a | b << 1 | c << 2 | d << 3; if (!k || k === 15) continue;
    const H = [cle(2 * x + 1, 2 * y), pt(x, y, x + 1, y)], D = [cle(2 * x + 2, 2 * y + 1), pt(x + 1, y, x + 1, y + 1)], B = [cle(2 * x + 1, 2 * y + 2), pt(x, y + 1, x + 1, y + 1)], G = [cle(2 * x, 2 * y + 1), pt(x, y, x, y + 1)];
    const L = { 1: [[G, H]], 2: [[H, D]], 3: [[G, D]], 4: [[D, B]], 5: [[G, H], [D, B]], 6: [[H, B]], 7: [[G, B]], 8: [[B, G]], 9: [[B, H]], 10: [[H, D], [B, G]], 11: [[B, D]], 12: [[D, G]], 13: [[D, H]], 14: [[H, G]] }[k]; for (const [p, q] of L) S.set(p[0], [q[0], p[1]]);
  }
  const R = []; while (S.size) { const [k0] = S.keys(); let k = k0; const L = []; while (S.has(k)) { const [n, p] = S.get(k); S.delete(k); L.push([(p[0] - .5) / N * 100, (p[1] - .5) / N * 100]); k = n; } let a = 0; for (let i = 0; i < L.length; i++) { const [x, y] = L[i], [z, w] = L[(i + 1) % L.length]; a += x * w - z * y; } if (Math.abs(a / 2) >= minAire) R.push({ L, a: a / 2 }); } return R;
}
function simplifier(L, e) { // Douglas-Peucker sur une boucle
  if (L.length < 8) return L; let m = 0, k = 0; for (let i = 1; i < L.length; i++) { const d = Math.hypot(L[i][0] - L[0][0], L[i][1] - L[0][1]); if (d > m) { m = d; k = i; } } const f = (a, b) => { const [x0, y0] = L[a], [x1, y1] = L[b % L.length], dx = x1 - x0, dy = y1 - y0, n = Math.hypot(dx, dy) || 1; let m = 0, j = -1; for (let i = a + 1; i < b; i++) { const d = Math.abs((L[i][0] - x0) * dy - (L[i][1] - y0) * dx) / n; if (d > m) { m = d; j = i; } } return m > e ? [...f(a, j), ...f(j, b)] : [L[a]]; }; return [...f(0, k), ...f(k, L.length)];
}
export const n1 = v => Math.round(v * 10) / 10;
/** une courbe souple qui passe par tous les points */
export function courbe(L, fermee = true, t = .17) { const n = L.length; if (n < 3) return ''; let s = `M${n1(L[0][0])} ${n1(L[0][1])}`; const p = i => fermee ? L[(i + n) % n] : L[Math.max(0, Math.min(n - 1, i))]; for (let i = 0; i < (fermee ? n : n - 1); i++) { const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)]; s += `C${n1(b[0] + (c[0] - a[0]) * t)} ${n1(b[1] + (c[1] - a[1]) * t)} ${n1(c[0] - (d[0] - b[0]) * t)} ${n1(c[1] - (d[1] - b[1]) * t)} ${n1(c[0])} ${n1(c[1])}`; } return s + (fermee ? 'Z' : ''); }
const forme = (f, seuil, aire, e = .8) => contours(f, seuil, aire).map(c => courbe(simplifier(c.L, e))).join('');
/** la chevelure d'un seul tenant : les petits morceaux perdus dans le décor ne comptent pas */
const touffe = (f, seuil, e) => { const L = contours(f, seuil, 4), m = Math.max(0, ...L.map(c => c.a)); return L.filter(c => c.a < 0 || c.a > m * .07).map(c => courbe(simplifier(c.L, e))).join(''); };
/* couleurs */
const mediane = L => { if (!L.length) return null; return [0, 1, 2].map(c => { const t = L.map(p => p[c]).sort((a, b) => a - b); return t[t.length >> 1]; }); };
/* la teinte des parties bien éclairées, sans les ombres */
const eclairee = (L, d = .38, f = .82) => { if (L.length < 9) return mediane(L); const t = L.map(c => [lum(c), c]).sort((a, b) => a[0] - b[0]); return mediane(t.slice(Math.floor(t.length * d), Math.ceil(t.length * f)).map(x => x[1])); };
const lum = c => .3 * c[0] + .59 * c[1] + .11 * c[2]; const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
const teinter = (c, k, s = 1) => { const l = lum(c); return c.map(v => (l + (v - l) * s) * k); };
const OVALE = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];
/** img : { d: pixels RVBA, w, h }. Rend le dessin, ou null s'il n'y a pas de visage. */
export async function portrait(ort, zones, reperes, img) {
  const cote = Math.max(img.w, img.h), P0 = await zonesDe(ort, zones, carre(img, img.w / 2, img.h / 2, cote)); let x0 = N, x1 = 0, y0 = N, y1 = 0, n = 0; for (let i = 0; i < C; i++) if (P0[FACE][i] > .5) { const x = i % N, y = i / N | 0; n++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } if (n < 250) return null;
  const k = cote / N, vers = (x, o) => (x - N / 2) * k + o; let cx = vers((x0 + x1) / 2, img.w / 2), cy = vers((y0 + y1) / 2, img.h / 2), c = Math.max(x1 - x0, y1 - y0) * k * 1.5, ang = 0, r = null;
  for (let t = 0; t < 3; t++) { r = await pointsDe(ort, reperes, img, cx, cy, c, ang); if (!r) return null; const R = r.R; ang = Math.atan2(R[263][1] - R[33][1], R[263][0] - R[33][0]); const X = R.map(p => p[0]), Y = R.map(p => p[1]), a = Math.min(...X), b = Math.max(...X), d = Math.min(...Y), e = Math.max(...Y); cx = (a + b) / 2; cy = (d + e) / 2; c = Math.max(b - a, e - d) * 1.5; } if (r.la < (n > 2500 ? .15 : .5)) return null; /* une grande grimace fait douter le modèle : si le visage est bien là, on le croit */
  // cadrage final : le visage au centre, droit, avec les cheveux et les épaules
  const R = r.R, h = Math.hypot(R[152][0] - R[10][0], R[152][1] - R[10][1]), K = h / .46, HAUT = 1.1, mx = (R[10][0] + R[152][0]) / 2, my = (R[10][1] + R[152][1]) / 2, X = carre(img, mx, my, K, ang, HAUT), P = await zonesDe(ort, zones, X), co = Math.cos(-ang), si = Math.sin(-ang), Q = R.map(([x, y]) => { const u = x - mx, v = y - my; return [(u * co - v * si) / K * 100 + 50, (u * si + v * co) / K / HAUT * 100 + 50]; });
  const px = i => [X[i * 3], X[i * 3 + 1], X[i * 3 + 2]], autour = (p, rr, m) => { const L = [], cx = p[0] / 100 * N, cy = p[1] / 100 * N, q = rr / 100 * N; for (let y = Math.max(0, cy - q | 0); y < Math.min(N, cy + q); y++) for (let x = Math.max(0, cx - q | 0); x < Math.min(N, cx + q); x++) if ((x - cx) ** 2 + (y - cy) ** 2 < q * q && (!m || m[y * N + x] > .5)) L.push(px(y * N + x)); return L; }, dans = (m, s) => { const L = []; for (let i = 0; i < C; i += 2) if (m[i] > s) L.push(px(i)); return L; };
  return dessiner(X, P, Q, px, autour, dans);
}
const poly = (Q, I) => I.map(i => Q[i]), entre = (a, b, t = .5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], S = (...v) => v.map(x => typeof x === 'number' ? n1(x) : x).join(' ');
const ovale = (x, y, rx, ry) => S('M', x - rx, y, 'a', rx, ry, 0, 1, 0, 2 * rx, 0, 'a', rx, ry, 0, 1, 0, -2 * rx, 0, 'Z');
/** Le visage façon album illustré : on garde ce qui fait reconnaître quelqu'un (cheveux, teint, forme du visage, barbe, lunettes, chapeau),
    l'expression (bouche, paupières, sourcils), et on dessine tout le reste simplement. Au repos, un petit sourire. */
function dessiner(X, P, Q, px, autour, dans) {
  const F = P[FACE], L = new Float32Array(C), D = [], met = (c, d, o) => { if (d) D.push(o ? [c, d, o] : [c, d]); }; for (let i = 0; i < C; i++) L[i] = lum(px(i));
  const joues = [50, 280, 205, 425].flatMap(k => autour(Q[k], 3.5, F)).concat(autour(Q[151], 3.5, F), autour(Q[6], 2, F)), vraie = mediane(joues) || [.8, .6, .5], peau = (lum(vraie) > .5 ? eclairee(joues) : eclairee(joues, .12, .5)) || vraie, lp = lum(peau), base = teinter(peau, lp > .5 ? 1.06 : 1.03, 1.12), ombre = hex(teinter(base, .84, 1.08)), trait = hex(teinter(base, lp < .3 ? .5 : .62, 1.25));
  const [men, , mou] = mesures(L, X, Q, F, lp, autour), barbe = men.t > 2.95 && men.l > .28 || men.t > 2.3 && men.l > .3 && men.s < .85, moust = mou.t > 2.3 && mou.l > .24;
  const coeur = flou(P[CHEV], 2), chs = dans(coeur, .9), ch = chs.length > 250 ? chs : dans(P[CHEV], .7), assez = ch.length > 150, chev = assez ? eclairee(ch, .5, .92) : null, /* loin des bords : ni le mur ni la peau ne s'y mélangent */ gris = chev && Math.max(...chev) - Math.min(...chev) < .13 * Math.max(...chev) + .02, tch = chev && teinter(chev, lum(chev) < .2 ? 1.25 : gris ? 1.12 : 1.04, gris ? .35 : 1.18), a = (Q[454][0] - Q[234][0]) / 2, cx = (Q[454][0] + Q[234][0]) / 2, bas = Q[152][1];
  // derrière : cheveux, épaules, cou, oreilles
  if (tch) met(hex(tch), touffe(flou(P[CHEV], 4), .3, 1.2));
  met('@', S('M', cx - 40, 101, 'C', cx - 37, bas + 14, cx - 20, bas + 11, cx - 9, bas + 6, 'L', cx + 9, bas + 6, 'C', cx + 20, bas + 11, cx + 37, bas + 14, cx + 40, 101, 'Z')); met(ombre, S('M', cx - 8.5, bas - 8, 'L', cx + 8.5, bas - 8, 'L', cx + 9.5, bas + 7, 'C', cx + 5, bas + 13, cx - 5, bas + 13, cx - 9.5, bas + 7, 'Z'));
  for (const [i, s] of [[234, -1], [454, 1]]) { const [x, y] = Q[i], k = Math.round((y + 1) / 100 * N) * N + Math.round((x + s * 3) / 100 * N); if ((P[CHEV][k] || 0) < .5) met(hex(base), ovale(x + s * .6, y + 3, 3.6, 5.2)); }
  // le front monte jusqu'aux cheveux ; sans cheveux, un beau crâne rond
  const front = (Q[105][1] + Q[334][1]) / 2 + 4; met(hex(base), forme(flou(F.map((v, i) => (i / N | 0) / N * 100 < front && (!tch || (i / N | 0) / N * 100 > Q[10][1] - a * .62) && Math.abs((i % N) / N * 100 - cx) < a * 1.12 ? Math.max(v, Math.abs((i % N) / N * 100 - cx) < a * .8 ? P[CHEV][i] : 0) : 0), 3), .5, 6, 1)); if (!tch) met(hex(base), S('M', cx - a * 1.04, Q[127][1], 'C', cx - a * 1.06, Q[10][1] - a * .5, cx - a * .6, Q[10][1] - a * .62, cx, Q[10][1] - a * .62, 'C', cx + a * .6, Q[10][1] - a * .62, cx + a * 1.06, Q[10][1] - a * .5, cx + a * 1.04, Q[356][1], 'Z'));
  met(hex(base), courbe(simplifier(poly(Q, OVALE).map(([x, y]) => [cx + (x - cx) * 1.05, y]), .35)));
  // barbe et moustache : une forme nette, sans mèches
  const cb = barbe || moust ? (() => { const Z = [199, 175, 136, 365].flatMap(k => autour(Q[k], 2.2)), M = [167, 393].flatMap(k => autour(Q[k], 1.3)); return hex(teinter(mediane(barbe ? Z : M) || chev || [.3, .2, .15], 1.12, 1.1)); })() : null, yb = (Q[61][1] + Q[291][1]) / 2, lb = (Q[291][0] - Q[61][0]) / 2, mx = (Q[291][0] + Q[61][0]) / 2;
  if (barbe) { const J = [323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93].map(k => [cx + (Q[k][0] - cx) * 1.09, Q[k][1] + (Q[k][1] - Q[6][1]) * .035]); met(cb, courbe([...J, [Q[93][0] + 3.4, Q[93][1] + 7], [mx - lb - 3.4, yb - 2.4], entre(Q[2], Q[0], .42), [mx + lb + 3.4, yb - 2.4], [Q[323][0] - 3.4, Q[323][1] + 7]], true, .13), men.l < .42 ? { o: .72 } : undefined); }
  else if (moust) { const y = Q[2][1] + .8, w = lb * 1.42, z = yb + .4; met(cb, S('M', mx, y + .8, 'C', mx + w * .22, y - 1.3, mx + w * .62, y, mx + w * .78, z - 2.6, 'C', mx + w * .86, z - 1.8, mx + w * .96, z - 2.4, mx + w, z - 3.2, 'C', mx + w * 1.02, z + .6, mx + w * .5, z + 1.6, mx, z - 1, 'C', mx - w * .5, z + 1.6, mx - w * 1.02, z + .6, mx - w, z - 3.2, 'C', mx - w * .96, z - 2.4, mx - w * .86, z - 1.8, mx - w * .78, z - 2.6, 'C', mx - w * .62, y, mx - w * .22, y - 1.3, mx, y + .8, 'Z')); }
  // joues roses, nez, sourire
  for (const k of [205, 425]) met(lp < .3 ? '#b8452f' : '#ee6f62', ovale(cx + (Q[k][0] - cx) * 1.12, Q[k][1] - 1.6, a * .2, a * .16), { o: lp < .3 ? .3 : .26 });
  met(trait, S('M', Q[1][0] - a * .11, Q[2][1] - 2.2, 'Q', Q[1][0], Q[2][1] + .3, Q[1][0] + a * .11, Q[2][1] - 2.2), { s: 1.5 });
  const E = expression(Q, a), sy = yb + (moust && !barbe ? 2.6 : -.6), rouge = barbe ? '#f0b3a4' : hex([Math.min(1, base[0] * .62 + .06), base[1] * .4, base[2] * .4]), g = [mx - Math.max(a * .26, lb * .95), sy - .5 - E.biais * a / 2], d = [mx + Math.max(a * .26, lb * .95), sy - .5 + E.biais * a / 2], sl = (d[0] - g[0]) / 2, my = (g[1] + d[1]) / 2;
  if (E.ouverte) {
    const hb = Math.max(2.2, Math.min(a * .95, E.o * a * 1.3)), dedans = Math.min(...[13, 14].map(k => Q[k][1])), D2 = autour([mx, (Q[13][1] + Q[14][1]) / 2], Math.max(.8, E.o * a * .4)), dents = lum(mediane(D2) || [0, 0, 0]) > lp * .72;
    if (E.humeur > .85) { const z = Math.max(hb, sl * .62); met('#8a2f2c', S('M', g[0], g[1], 'Q', mx, my + 1.2, d[0], d[1], 'C', mx + sl * .75, my + z * 1.35, mx - sl * .75, my + z * 1.35, g[0], g[1], 'Z')); met('#fffaf4', S('M', mx - sl * .8, my + .7, 'Q', mx, my + 1.6, mx + sl * .8, my + .7, 'Q', mx, my + z * .7, mx - sl * .8, my + .7, 'Z')); }
    else { /* la bouche ouverte sans sourire : un rond de surprise, un cri, ou les dents serrées */ const h2 = hb / 2, y = dedans + h2 * .8, w = hb > sl * 1.5 ? Math.max(sl * .78, hb * .42) : sl * .96, r2 = Math.min(h2, w) * .95, b = E.humeur < -.4 ? h2 * .7 : 0; met(dents ? rouge : '#7a2927', S('M', mx - w, y + b - E.biais * a / 2, 'C', mx - w, y - h2, mx - r2 * .6, y - h2, mx, y - h2, 'C', mx + r2 * .6, y - h2, mx + w, y - h2, mx + w, y + b + E.biais * a / 2, 'C', mx + w, y + h2, mx + r2 * .6, y + h2 - b * .5, mx, y + h2 - b * .5, 'C', mx - r2 * .6, y + h2 - b * .5, mx - w, y + h2, mx - w, y + b - E.biais * a / 2, 'Z'));
      if (dents) { met('#fffaf4', S('M', mx - w * .84, y + b * .8, 'C', mx - w * .84, y - h2 * .72, mx - r2 * .5, y - h2 * .72, mx, y - h2 * .72, 'C', mx + r2 * .5, y - h2 * .72, mx + w * .84, y - h2 * .72, mx + w * .84, y + b * .8, 'C', mx + w * .84, y + h2 * .7, mx + r2 * .5, y + h2 * .66 - b * .5, mx, y + h2 * .66 - b * .5, 'C', mx - r2 * .5, y + h2 * .66 - b * .5, mx - w * .84, y + h2 * .7, mx - w * .84, y + b * .8, 'Z')); met(rouge, S('M', mx - w * .8, y + b * .5, 'Q', mx, y - b * .5, mx + w * .8, y + b * .5), { s: .9 }); }
      else if (hb > a * .3) met('#d9736b', ovale(mx, y + h2 * .62 - b * .4, w * .52, h2 * .3)); }
  } else { const k = sl * E.arc; met(rouge, S('M', g[0], g[1] - Math.min(0, k) * .4, 'C', mx - sl * .5, my + k - Math.min(0, k) * .4, mx + sl * .5, my + k - Math.min(0, k) * .4, d[0], d[1] - Math.min(0, k) * .4), { s: 1.9 }); }
  // cheveux devant, avec un reflet qui suit la coiffure
  if (tch) {
    const f = flou(P[CHEV], 3); met(hex(tch), touffe(f, .5, 1)); const oy = Q[6][1], R = []; for (let k = 0; k <= 7; k++) { const t = Math.PI * (1.2 + k * .035), co = Math.cos(t), si = Math.sin(t); let der = 0, prem = 0; for (let r = a * .7; r < 60; r += .5) { const x = Math.round((cx + co * r) / 100 * N), y = Math.round((oy + si * r) / 100 * N); if (x >= 0 && y >= 0 && x < N && y < N && f[y * N + x] > .5) { der = r; prem ||= r; } } if (der - prem > 5) { const r = der - Math.min(5, (der - prem) * .42); R.push([cx + co * r, oy + si * r]); } } if (R.length > 5) met(hex(teinter(tch, lum(tch) < .25 ? 1.7 : 1.22)), courbe(R, false), { s: 2.2, o: .75 });
  }
  // chapeau ou foulard : ce qui couvre la tête au-dessus des yeux
  const ye = (Q[159][1] + Q[386][1]) / 2, zone = (i, g) => { const x = (i % N) / N * 100, y = (i / N | 0) / N * 100; return g ? x > Q[33][0] - 5 && x < Q[263][0] + 5 && y > ye - 7 && y < ye + 9 : y < bas && Math.abs(x - cx) < a * 1.9; }, ob = P[OBJET].map((v, i) => zone(i, 1) || !zone(i) ? 0 : Math.max(v, (i / N | 0) / N * 100 < ye - 6 ? P[HABIT][i] : 0)); let n = 0; for (const v of ob) n += v > .5; if (n > 500) { const c = eclairee(dans(ob, .6)) || [.4, .4, .4]; met(hex(teinter(c, 1.05, 1.35)), forme(flou(ob, 3), .45, 4, 1.1)); }
  // yeux et sourcils
  const ex = p => cx + (p[0] - cx) * 1.03, cs = chev && lum(chev) < lp * .8 ? hex(teinter(tch, .78)) : hex(teinter(peau, lp < .3 ? .42 : .5, 1.1));
  for (const [h, b] of [[[70, 63, 105, 66, 107], [46, 53, 52, 65, 55]], [[336, 296, 334, 293, 300], [285, 295, 282, 283, 276]]]) { const M = h.map((k, i) => entre(Q[k], Q[b[i]])), e = M.reduce((s, _, i) => s + Math.hypot(Q[h[i]][0] - Q[b[i]][0], Q[h[i]][1] - Q[b[i]][1]), 0) / 5; const G = h[0] === 70, [o, i] = G ? [M[0], M[4]] : [M[4], M[0]], ym = (o[1] + i[1]) / 2 - 1.6, p = (G ? E.sourcils[0] : E.sourcils[1]) * a, deb = G ? 1 : -1; met(cs, courbe([[o[0], ym + .9 - deb * p], [(o[0] + i[0]) / 2, ym - 1], [i[0], ym + .1 + deb * p]], false, .24), { s: Math.max(1.6, Math.min(2.6, e * .75)) }); }
  const yeux = [468, 473].map(k => [ex(Q[k]), Q[k][1] + .4]), rx = a * .118, ry = a * .15; let gl = []; for (let i = 0; i < C; i++) if (zone(i, 1) && P[OBJET][i] > .4) gl.push(px(i)); const lunettes = gl.length > 90;
  if (lunettes) for (const [x, y] of yeux) met('#ffffff', ovale(x, y + .4, a * .37, a * .33), { o: .28 });
  const clin = Math.min(...E.yeux) < .13, moyen = (E.yeux[0] + E.yeux[1]) / 2; yeux.forEach(([x, y], k) => { const o = clin ? E.yeux[k] : moyen; if (o < .13) return met('#2a1712', S('M', x - rx * 1.5, y, 'Q', x, y + ry * .95, x + rx * 1.5, y), { s: 1.6 }); const v = o > .4 ? Math.min(1.35, 1 + (o - .4) * 3) : o < .22 ? .62 + (o - .13) * 4 : 1; if (o > .4) met('#ffffff', ovale(x, y, rx * v * 1.55, ry * v * 1.4), { o: .9 }); met('#2a1712', ovale(x, y, rx * Math.max(1, Math.min(v, 1.12)), ry * v)); met('#ffffff', ovale(x - rx * .32, y - ry * .4 * v, rx * .34, rx * .34 * Math.min(1, v))); });
  if (lunettes) { gl.sort((p, q) => lum(p) - lum(q)); const c = hex(teinter(mediane(gl.slice(0, Math.max(20, gl.length >> 1))), .9)); for (const [x, y] of yeux) met(c, ovale(x, y + .4, a * .37, a * .33), { s: 1.5 }); met(c, S('M', yeux[0][0] + a * .37, yeux[0][1], 'Q', cx, yeux[0][1] - 1.6, yeux[1][0] - a * .37, yeux[1][1]), { s: 1.5 }); }
  return { v: 1, t: D, infos: { barbe, moust, lunettes, sourire: E.humeur > .85, ouverte: E.ouverte, humeur: n1(E.humeur), peau: hex(base), cheveux: tch ? hex(tch) : null } };
}
/** Ce que fait le visage, comparé à un visage au repos (mesuré sur vingt portraits neutres). humeur : 0 au repos, 1 et plus un vrai sourire, négatif quand la bouche tombe.
    Les petites différences sont oubliées : tout le monde n'a pas la même bouche au repos. */
function expression(Q, a) {
  const d = (i, j) => Math.hypot(Q[i][0] - Q[j][0], Q[i][1] - Q[j][1]), y = i => Q[i][1], borne = (v, b, h) => Math.max(b, Math.min(h, v)), seuil = (v, s) => Math.sign(v) * Math.max(0, Math.abs(v) - s), o = d(13, 14) / a, c = ((y(13) + y(14)) / 2 - (y(61) + y(291)) / 2) / a, w = Math.abs(Q[61][0] - Q[291][0]) / 2 / a, humeur = seuil((c - .02) / .05, .4) + seuil((w - .4) * 7, .3);
  return { o, ouverte: o > .055, humeur, arc: borne(.4 + (humeur < 0 ? .8 : .4) * humeur, -.6, .72), biais: borne(seuil((y(291) - y(61)) / a, .02) * 1.5, -.2, .2), yeux: [d(159, 145) / d(33, 133), d(386, 374) / d(362, 263)], sourcils: [borne(seuil((y(55) - y(46)) / a + .01, .02) * 1.3, -.11, .13), -borne(seuil((y(285) - y(276)) / a + .01, .02) * 1.3, -.11, .13)] };
}
/** dans la zone de la barbe et sur les joues : clarté, saturation, texture (poils) */
function mesures(L, X, Q, F, lp, autour) {
  const lisse = flou(L, 2), T2 = new Float32Array(C); for (let i = 0; i < C; i++) T2[i] = Math.abs(L[i] - lisse[i]) / (lisse[i] + .05); const m = (I, r) => { let n = 0, t = 0, l = 0, s = 0; for (const i of I) { const cx = Q[i][0] / 100 * N, cy = Q[i][1] / 100 * N, q = r / 100 * N; for (let y = Math.max(0, cy - q | 0); y < Math.min(N, cy + q); y++) for (let x = Math.max(0, cx - q | 0); x < Math.min(N, cx + q); x++) { const k = y * N + x; if ((x - cx) ** 2 + (y - cy) ** 2 > q * q) continue; n++; t += T2[k]; l += L[k]; const a = X[k * 3], b = X[k * 3 + 1], c = X[k * 3 + 2], M = Math.max(a, b, c); s += (M - Math.min(a, b, c)) / (M + .02); } } return { t: t / n, l: l / n, s: s / n }; };
  const j = m([50, 280, 205, 425], 3), me = m([199, 175, 171, 396, 200], 2.2), ma = m([136, 365, 169, 394, 214, 434], 2.2), mo = m([167, 393, 165, 391], 1.3); return [me, ma, mo].map(z => ({ l: 1 - z.l / j.l, s: z.s / j.s, t: z.t / j.t }));
}
