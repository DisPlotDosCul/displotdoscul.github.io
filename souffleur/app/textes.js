/* chacun reçoit la voix de lecture la plus proche de sa hauteur réelle, jamais deux fois la même */
const HAUTEURS = { M5: 86, M2: 91, M3: 111, M4: 112, M1: 145, F5: 162, F3: 167, F1: 185, F2: 194, F4: 198 };
async function distribuer() {
  if (!REC.la || gens().length > 10) return; const S = 16000, hz = {};
  for (const [k] of gens()) {
    const f = []; for (const l of P.l.filter(l => l.k === 'r' && l.p === k && l.b && !cache(l)).sort((a, b) => (b.b - b.a) - (a.b - a.a)).slice(0, 10)) { const x = Signal.enEntiers(await extrait(l.a, Math.min(l.b, l.a + 4), true)); for (let i = 0; i + 900 < x.length; i += 480) {
      let e = 0; for (let j = 0; j < 640; j += 2) e += x[i + j] ** 2; if (e / 320 < 4e5) continue; let m = 0, ml = 0;
      for (let d = 46; d <= 228; d++) { let s = 0, e2 = 0; for (let j = 0; j < 640; j += 2) { s += x[i + j] * x[i + j + d]; e2 += x[i + j + d] ** 2; } const r = s / Math.sqrt(e * e2 || 1); if (r > m * 1.03) { m = r; ml = d; } } if (m > .6) f.push(S / ml);
    } }
    if (f.length > 8) hz[k] = f.sort((a, b) => a - b)[f.length >> 1];
  }
  const K = Object.keys(hz).sort((a, b) => hz[a] - hz[b]), V = Object.keys(HAUTEURS), n = K.length, m = V.length; if (!n) return;
  const C = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(1e9)), cout = (i, j) => Math.abs(Math.log2(hz[K[i]] / HAUTEURS[V[j]])); C[0].fill(0);
  for (let i = 1; i <= n; i++) for (let j = i; j <= m; j++) C[i][j] = Math.min(C[i][j - 1], C[i - 1][j - 1] + cout(i - 1, j - 1));
  const pris = new Set(); for (let i = n, j = m; i; j--) if (C[i][j] !== C[i][j - 1]) { const q = P.qui[K[--i]]; q.v = V[j - 1]; q.h = 1; q.d = 1; pris.add(q.v); }
  const libres = V.filter(v => !pris.has(v)); for (const k in P.qui) if (!hz[k]) { P.qui[k].v = libres.shift() || P.qui[k].v; }
}


/* ── ouvrir des fichiers ────────────────────────────────── */
const secondes = s => { const m = s.trim().replace(',', '.').split(':').map(Number); return m.reduce((a, b) => a * 60 + b, 0); };
function lireTexte(nom, s) {   // noScribe, sous-titres, texte simple
  let seg = [], lang = null;
  if (/\.html?$/i.test(nom) || /^\s*</.test(s)) {
    const d = new DOMParser().parseFromString(s, 'text/html'), nous = d.getElementById('souffleur'); if (nous) { const o = d.getElementById('son'); return { piece: pieceSure(JSON.parse(nous.textContent)), son: o ? deB64(o.textContent.trim()) : null }; }
    lang = (d.body.textContent.match(/\([^()|]*?:\s*[^()|]*\((multilingual|auto|[a-z]{2})\)\s*\|/) || [])[1];
    for (const a of d.querySelectorAll('a[name^="ts_"]')) {
      const m = a.getAttribute('name').match(/^ts_(\d+)_(\d+)_(.*)$/); if (!m) continue; const qui = m[3].replace(/^\/\//, '');
      let x = a.textContent.replace(/\s+/g, ' ').replace(/^\s*\/\/\s*/, '').replace(/\s*\/\/\s*$/, '').trim(); if (qui && x.startsWith(qui + ':')) x = x.slice(qui.length + 1);
      x = x.replace(/\[\d\d:\d\d:\d\d\]/g, '').trim(); if (!x || /^\(\s*(\.+|\d+ .{0,20}pause)\s*\)$/i.test(x)) continue; seg.push({ a: m[1] / 1000, b: m[2] / 1000, s: qui, x });
    }
  } else if (/\.json$/i.test(nom)) {
    const j = JSON.parse(s); if (j.l && j.qui) return { piece: pieceSure(j) };
    seg = (j.segments || j).map(x => ({ a: +x.start, b: +x.end, s: String(x.speaker || ''), x: String(x.text || '').trim() })).filter(x => x.x);
  } else if (/-->/.test(s)) {
    for (const b of s.replace(/\r/g, '').split(/\n\n+/)) {
      const m = b.match(/([\d:.,]+)\s*-->\s*([\d:.,]+).*\n([\s\S]+)/); if (!m) continue; let x = m[3], q = ''; const v = x.match(/^<v ([^>]+)>/); if (v) q = v[1];
      x = x.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(); const w = !q && x.match(/^([^:]{1,24}):\s+(.*)/); if (w) { q = w[1]; x = w[2]; } if (x) seg.push({ a: secondes(m[1]), b: secondes(m[2]), s: q, x });
    }
  } else {
    let q = ''; for (const r of s.replace(/\r/g, '').split('\n')) { const m = r.match(/^\s*([^:\[\]]{1,24}?)\s*:\s*(?:\[([\d:]+)\])?\s*(.*)$/); let x = r.trim(), a = null; if (m && !/^\d+$/.test(m[1])) { q = m[1]; x = m[3]; if (m[2]) a = secondes(m[2]); } if (x) seg.push({ a, b: a == null ? null : a + Math.max(1, x.length * .06), s: q, x }); }
  }
  return { seg: seg.flatMap(couper), lang, nom };
}
/* une tirade trop longue pour une page est rendue phrase par phrase */
function couper(g) {
  if (g.x.length < 190) return [g]; const m = g.x.match(/[^.!?…]+[.!?…]*\s*/g) || [g.x], R2 = []; let t = '';
  for (const p of m) { if (t && (t + p).length > 170) { R2.push(t); t = ''; } t += p; } if (t.trim()) R2.push(t); let k = 0;
  return R2.map(x => { const a = g.a == null ? null : g.a + (g.b - g.a) * k / g.x.length; k += x.length; return { ...g, x: x.trim(), a, b: g.a == null ? null : g.a + (g.b - g.a) * Math.min(1, k / g.x.length) }; });
}
const commun = (x, y) => Math.min(x.b, y.b) - Math.max(x.a, y.a);
/* plusieurs passages du logiciel sur le même son : là où ils diffèrent, il faut l'oreille de quelqu'un */
function fusionner(T) {
  const rang = t => ({ multilingual: 3, fr: 2, auto: 1 })[t.lang] || 0; T.sort((a, b) => rang(b) - rang(a) || b.seg.length - a.seg.length);
  const base = T[0].seg.map(g => ({ ...g, alt: [], ok: 0 })), autres = T.slice(1).filter(t => t.seg.length && t.seg[0].a != null && base[0]?.a != null), ajouts = [];
  for (const t of autres) {
    const corr = {}; for (const y of t.seg) for (const x of base) { const c = commun(x, y); if (c > 0) { corr[y.s] ||= {}; corr[y.s][x.s] = (corr[y.s][x.s] || 0) + c; } }
    const dejaDit = y => { const m = net(y.x); return base.some(x => x.a - .6 < y.b && x.b + .6 > y.a && m.length && m.every(w => net(x.x).includes(w))); };
    const nomDe = s => Object.entries(corr[s] || {}).sort((a, b) => b[1] - a[1])[0]?.[0];
    const tout = [...base.map(x => ({ x, d: 0 })), ...t.seg.map(x => ({ x, d: 1 }))].sort((a, b) => a.x.a - b.x.a); let g = [], fin = -1; const groupes = [];
    for (const o of tout) { if (g.length && o.x.a > fin - .05) { groupes.push(g); g = []; fin = -1; } g.push(o); fin = Math.max(fin, o.x.b); } if (g.length) groupes.push(g);
    for (const G of groupes) {
      const X = G.filter(o => !o.d).map(o => o.x), Y = G.filter(o => o.d).map(o => o.x); if (!Y.length) continue;
      if (!X.length) { for (const y of Y) { if (dejaDit(y)) continue; const deja = ajouts.find(z => commun(z, y) > .2); if (deja) { if (ressemble(deja.x, y.x) > .8) deja.ok++; else deja.alt.push(y.x); } else ajouts.push({ ...y, s: nomDe(y.s) ?? y.s, alt: [], ok: 0, seul: 1 }); } continue; }
      if (ressemble(X.map(x => x.x).join(' '), Y.map(y => y.x).join(' ')) > .86) { X.forEach(x => x.ok++); continue; }
      const voisins = (x, z) => ressemble(x.x, z) > (t.lang === 'es' && langue(x.x).l === 'fr' && langue(z).l === 'fr' || t.lang === 'fr' && langue(x.x).l === 'es' ? .6 : .86);   // forcé dans une langue, le logiciel déforme l'autre
      for (const x of X) x.m = []; // chaque mot de l'autre passage va à la phrase la plus proche dans le temps
      for (const y of Y) { const best = X.map(x => [commun(x, y) / (y.b - y.a), x]).sort((p, q) => q[0] - p[0])[0]; if (best[0] >= .5 && y.b - y.a < 1.8 * (best[1].b - best[1].a)) { best[1].m.push(y.x); continue; }
        const w = y.x.split(/\s+/), libres = []; w.forEach((m, k) => { const h = y.a + (y.b - y.a) * (k + .5) / w.length; let z = X[0], dz = 9; for (const x of X) { const q = h < x.a ? x.a - h : h > x.b ? h - x.b : 0; if (q < dz) { dz = q; z = x; } } if (dz < .45 || X.length === 1 && Y.length === 1) z.m.push(m); else libres.push(m); }); if (libres.length > w.length * .6 && !dejaDit(y)) { ajouts.push({ ...y, s: nomDe(y.s) ?? y.s, alt: [], ok: 0, seul: 1 }); for (const x of X) x.m = x.m.filter(m => !w.includes(m)); } }
      for (const x of X) { const a = x.m.join(' '); if (!a) continue; if (voisins(x, a)) x.ok++; if (net(a).join() !== net(x.x).join()) x.alt.push(a); }
    }
  }
  const S = [...base, ...ajouts].sort((a, b) => (a.a ?? 0) - (b.a ?? 0)), penche = {};
  for (const g of S) { g.l = langue(g.x); if (g.ok && g.l.sur) { penche[g.s] ||= { fr: 0, es: 0 }; penche[g.s][g.l.l] += net(g.x).length; } }
  const qui = {}, noms = {}, lignes = []; let k = 0;
  for (const g of S) {
    if (!(g.s in noms)) { noms[g.s] = LETTRES[k] || 'P' + (k + 1); qui[noms[g.s]] = nouveau(k); if (g.s && !/^(S\d+|SPEAKER_\d+|[A-Z])$/.test(g.s)) qui[noms[g.s]].n = g.s; k++; }
    const pr = penche[g.s] || { fr: 1, es: 0 }, l = { i: id(), k: 'r', p: noms[g.s], o: g.x, l: g.l.sur ? g.l.l : pr.es > pr.fr * 2 ? 'es' : 'fr' }, q = [];
    if (g.a != null) { l.a = +g.a.toFixed(2); l.b = +g.b.toFixed(2); }
    let alt = [...new Set(g.alt)]; const es = alt.find(x => { const z = langue(x); return z.l === 'es' && z.sur; }), f = alt.find(x => { const z = langue(x); return z.l === 'fr' && z.sur; });
    if (l.l === 'fr' && es) { q.push('langue'); if (pr.es > pr.fr) { alt = alt.filter(x => x !== es); alt.unshift(l.o); l.f = l.o; l.o = es; l.l = 'es'; } }
    else if (l.l === 'es' && f) l.f = f;
    const debit = g.a == null ? 0 : net(l.o).length / Math.max(.02, g.b - g.a);
    if (INVENTEES.test(l.o) || debit > 11) q.unshift('inv'); else if (autres.length && !g.ok && !q.length) q.push(alt.length ? 'diff' : 'seul');
    if (q.length) l.q = q; if (alt.length) l.alt = alt.slice(0, 4); lignes.push(l);
  }
  return { v: 1, titre: 'Sans titre', note: '', qui, l: mettreEnScene(lignes) };
}
