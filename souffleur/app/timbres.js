/* ── le portrait des voix ───────────────────────────────────
   Chaque personne parle sur ses notes à elle, avec ses harmoniques, plus ou moins douce. On le mesure dans l'enregistrement (ateliers/timbre.js) ;
   cela sert à choisir et à régler son comédien, et à lui montrer sa voix. Le portrait reste dans la pièce (q.tim), jamais dans ce qu'on partage. */
/** les comédiens, mesurés de la même façon : hauteur en hertz, éclat en décibels */
const ACTEURS = { F1: [195, -21.7], F2: [199, -15.7], F3: [176, -25.4], F4: [201, -14.6], F5: [163, -25.9], M1: [132, -14.5], M2: [92, -17.9], M3: [105, -16.2], M4: [120, -23.5], M5: [84, -23] }, DEBIT = 13.5;
const Timbres = {
  /** les phrases où la personne parle seule, les plus longues d'abord */
  phrases(k, max = 40) { let s = 0; return P.l.filter(l => l.k === 'r' && l.p === k && l.b && l.o && !cache(l) && !l.muet && l.b - l.a > .7).sort((a, b) => (!!a.e - !!b.e) || (b.b - b.a) - (a.b - a.a)).filter(l => (s += Math.min(6, l.b - l.a)) < max); },
  async mesurer(k) {
    const q = P.qui[k]; if (q.tim !== undefined || !REC.la || P.livrets?.[k]) return q.tim || null; const { Portrait } = await import('../ateliers/timbre.js'), T = new Portrait(), p = P;
    for (const l of this.phrases(k)) { const b = Math.min(l.b, l.a + 6), x = await extrait(l.a, b, false); if (P !== p) return null; T.ajouter(x, Math.round((aLire(l.o).match(/\p{L}/gu) || []).length * (b - l.a) / (l.b - l.a))); await dodo(0); } q.tim = T.fini(); return q.tim;
  },
  async tous(sur) { const K = gens().map(x => x[0]); for (const [i, k] of K.entries()) { sur?.(i / K.length); await this.mesurer(k); } sauver(); },
  /** l'éclat dépend du téléphone et de la distance : on le compare aux autres voix de la même pièce */
  eclat(k) { const L = gens().map(([, q]) => q.tim?.eclat).filter(x => x != null).sort((a, b) => a - b); return L.length ? P.qui[k].tim.eclat - L[L.length >> 1] : 0; },
  /** à quel point ce comédien est loin de cette voix */
  loin(k, v) { const t = P.qui[k].tim, [hz, e] = ACTEURS[v]; return Math.abs(Math.log2(t.hz / hz)) * 4 + (t.hz < 145 && v[0] === 'F' || t.hz > 185 && v[0] === 'M' ? 2 : 0) + Math.abs(this.eclat(k) - (e + 20)) * .05; },
  /** règle le comédien sur la vraie voix : hauteur, rythme, douceur */
  regler(k) { const q = P.qui[k], t = q.tim; if (!t) return; const [hz, e] = ACTEURS[q.v]; q.h = +clamp(t.hz / hz, .8, 1.25).toFixed(2); q.d = t.debit ? +clamp((t.debit / DEBIT) ** .7, .75, 1.35).toFixed(2) : 1; q.t = +clamp((this.eclat(k) - (e + 20)) / 9, -.9, .9).toFixed(2); },
  /** le comédien le plus proche, parmi les femmes ou les hommes si on le demande, de préférence libre */
  choisir(k, g) { const q = P.qui[k], pris = new Set(gens().filter(([x]) => x !== k).map(([, z]) => z.v)), L = Object.keys(ACTEURS).filter(v => !g || v[0] === g), note = v => (q.tim ? this.loin(k, v) : 0) + (pris.has(v) ? 1.5 : 0); q.v = L.sort((a, b) => note(a) - note(b))[0]; if (q.tim) this.regler(k); else q.h = q.d = 1; },
};
/** chacun reçoit le comédien qui lui ressemble le plus, jamais deux fois le même tant qu'il en reste */
async function distribuer() {
  if (!REC.la) return; await Timbres.tous(); const K = gens().filter(([, q]) => q.tim).map(x => x[0]), V = Object.keys(ACTEURS); if (!K.length) return; const A = {}, libre = new Set(V), D = K.flatMap(k => V.map(v => [Timbres.loin(k, v), k, v])).sort((a, b) => a[0] - b[0]);
  for (const [, k, v] of D) if (!A[k] && libre.has(v)) { A[k] = v; libre.delete(v); } for (const k of K) A[k] ||= V.slice().sort((a, b) => Timbres.loin(k, a) - Timbres.loin(k, b))[0];
  for (let mieux = true, n = 0; mieux && n < 30; n++) { mieux = false; for (const a of K) { for (const v of libre) if (Timbres.loin(a, v) < Timbres.loin(a, A[a]) - 1e-6) { libre.add(A[a]); A[a] = v; libre.delete(v); mieux = true; break; } for (const b of K) if (a < b && Timbres.loin(a, A[b]) + Timbres.loin(b, A[a]) < Timbres.loin(a, A[a]) + Timbres.loin(b, A[b]) - 1e-6) { [A[a], A[b]] = [A[b], A[a]]; mieux = true; } } }
  for (const k of K) if (!P.qui[k].sien) { P.qui[k].v = A[k]; Timbres.regler(k); } for (const [k, q] of gens()) if (!A[k]) { const v = [...libre].find(x => x[0] === q.v?.[0]) || [...libre][0]; if (v) { q.v = v; libre.delete(v); } }
}

/* ── ce qu'on voit : ses notes, ses harmoniques, comment s'en servir pour jouer ── */
const NOTES = ['Do', 'Do♯', 'Ré', 'Ré♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'], enNote = m => `${NOTES[(m % 12 + 12) % 12]} ${Math.floor(m / 12) - 2}`, demiTon = hz => Math.round(69 + 12 * Math.log2(hz / 440)), enHz = m => 440 * 2 ** ((m - 69) / 12);
/** fait entendre une note avec les harmoniques de cette personne */
function chanter(m, H) {
  taire(); const c = ctx(), n = H.length + 1, re = new Float32Array(n), im = new Float32Array(n); H.forEach((d, i) => { im[i + 1] = 10 ** (Math.max(-40, d) / 20); }); const o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.setPeriodicWave(c.createPeriodicWave(re, im)); o.frequency.value = enHz(m); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.22, t + .05); g.gain.setValueAtTime(.22, t + .8); g.gain.linearRampToValueAtTime(0, t + 1.1); o.connect(g).connect(c.destination); o.start(); o.stop(t + 1.15); taire = () => { try { o.stop(); } catch { /* fini */ } };
}
/** le clavier : au-dessus de chaque touche, le temps passé sur cette note */
function clavier(q, dire) {
  const N = Object.entries(q.tim.notes).map(([m, p]) => [+m, p]), vrais = N.filter(x => x[1] > .008).map(x => x[0]), de = Math.min(...vrais) - 1, a = Math.max(...vrais) + 1, n = a - de + 1, W = 340, w = W / n, H = 104, mx = Math.max(...N.map(x => x[1])), P2 = Object.fromEntries(N), noire = m => [1, 3, 6, 8, 10].includes(m % 12), g = [];
  for (let m = de; m <= a; m++) { const x = (m - de) * w, h = (P2[m] || 0) / mx * (H - 8); if (h > 1) g.push(svg('path', { class: 'barre-note', d: `M${x + 1} ${H}V${H - h + Math.min(4, h)}q0-${Math.min(4, h)} ${Math.min(4, w / 2 - 1)}-${Math.min(4, h)}H${x + w - 1 - Math.min(4, w / 2 - 1)}q${Math.min(4, w / 2 - 1)} 0 ${Math.min(4, w / 2 - 1)} ${Math.min(4, h)}V${H}Z` })); g.push(svg('rect', { class: noire(m) ? 'touche noire' : 'touche', x: x + .5, y: H + 4, width: w - 1, height: noire(m) ? 22 : 34, rx: 2 })); if (m % 12 === 0) { const t = svg('text', { x: x + w / 2, y: H + 54, 'text-anchor': 'middle' }); t.textContent = enNote(m); g.push(t); } }
  const lampe = svg('rect', { class: 'visee', y: 0, width: w, height: H + 38, rx: 3, visibility: 'hidden' }), s = svg('svg', { viewBox: `0 0 ${W} ${H + 60}`, class: 'clavier', role: 'img', 'aria-label': `Notes les plus utilisées : ${principales(q).map(([m]) => enNote(m)).join(', ')}` }, lampe, g);
  s.addEventListener('pointerdown', e => { const r = s.getBoundingClientRect(), m = clamp(de + Math.floor((e.clientX - r.left) / r.width * n), de, a); lampe.setAttribute('x', (m - de) * w); lampe.setAttribute('visibility', 'visible'); dire(m, P2[m] || 0); chanter(m, q.tim.harmoniques); }); return s;
}
const principales = q => Object.entries(q.tim.notes).map(([m, p]) => [+m, p]).sort((a, b) => b[1] - a[1]).slice(0, 3);
/** les dix premières harmoniques, de la plus grave à la plus aiguë */
function harmoniques(q) {
  const H = q.tim.harmoniques.slice(0, 10), W = 340, w = W / 10, h0 = 74, g = []; H.forEach((d, i) => { const h = Math.max(2, (d + 48) / 48 * h0); g.push(svg('path', { class: 'barre-note', d: `M${i * w + 5} ${h0 + 4}V${h0 + 8 - h}q0-4 4-4H${(i + 1) * w - 9}q4 0 4 4V${h0 + 4}Z` })); const t = svg('text', { x: (i + .5) * w, y: h0 + 20, 'text-anchor': 'middle' }); t.textContent = i + 1; g.push(t); }); return svg('svg', { viewBox: `0 0 ${W} ${h0 + 26}`, class: 'clavier', role: 'img', 'aria-label': 'Force de chaque harmonique, de 1 à ' + H.length }, g);
}
const registre = hz => hz < 100 ? 'très grave' : hz < 135 ? 'grave' : hz < 165 ? 'médium' : hz < 210 ? 'claire' : hz < 260 ? 'aiguë' : 'très aiguë';
/** des mesures aux conseils de jeu : ce que cette voix fait d'elle-même, et vers quelle note aller pour en sortir */
function conseils(k) {
  const q = P.qui[k], t = q.tim, e = Timbres.eclat(k), g = demiTon(t.bas), h = demiTon(t.haut), m = demiTon(t.hz), C = [];
  C.push(['Autorité, menace', `Descends te poser sur ${enNote(g)} et finis tes phrases dessus.`], ['Urgence, colère', `Pars de ${enNote(h)}, ou monte jusqu’à ${enNote(h + 3)}. Au-delà, la voix se serre.`]);
  C.push(t.melodie < 6 ? ['Mélodie étroite', `${Math.round(t.melodie)} demi-tons seulement : parfait pour un personnage fermé. Pour l’ouvrir, attaque les questions sur ${enNote(m + 7)}.`] : t.melodie > 11 ? ['Mélodie très large', `${Math.round(t.melodie)} demi-tons : une voix qui raconte. Pour un personnage froid, reste collé à ${enNote(m)}.`] : ['Mélodie souple', `${Math.round(t.melodie)} demi-tons, entre ${enNote(g)} et ${enNote(h)}. De quoi tout jouer sans forcer.`]);
  C.push(t.nettete < 10 ? ['Du souffle dans la voix', 'Idéal pour la confidence. Pour porter jusqu’au dernier rang, lance les phrases sur un M ou un N.'] : e > 4 ? ['Voix brillante', 'Elle passe par-dessus les autres. Pour une scène intime, arrondis les lèvres et baisse d’un ton.'] : e < -4 ? ['Voix feutrée', 'Elle se fait oublier dans le bruit. Pour ressortir, souris un peu en parlant : les aigus reviennent.'] : ['Voix bien timbrée', 'Nette, sans souffle. Pour la fatigue ou le secret, laisse passer un peu d’air.']);
  if (t.debit > 16.5) C.push(['Débit rapide', 'Garde-le pour la panique ou le comique. Ailleurs, une vraie respiration avant le mot important.']); else if (t.debit && t.debit < 11) C.push(['Débit posé', 'Les silences sont à toi. Pour une dispute, enchaîne sans attendre la fin de l’autre.']); return C;
}
async function portraitDeVoix(k, retour) {
  const q = P.qui[k]; taire(); if (q.tim === undefined) { mot('J’écoute sa voix…', 60000); await Timbres.mesurer(k); $('#mot').hidden = true; sauver(); }
  if (!q.tim) return mot(P.livrets?.[k] ? `${q.n} garde sa voix pour soi.` : 'Je ne l’entends pas assez longtemps toute seule pour dessiner sa voix.', 6000);
  const t = q.tim, m = demiTon(t.hz), note = el('p', { class: 'dit', role: 'status' }, 'Touche une note pour l’entendre avec ses harmoniques.'), dire = (n, p) => note.textContent = `${enNote(n)}, ${Math.round(enHz(n))} hertz, ${p >= .01 ? Math.round(p * 100) + ' % du temps' : 'presque jamais'}`;
  volet('La voix de ' + q.n, [
    el('div', { class: 'sa-note', c: q.c }, medaillon(q, 64), el('div', {}, el('b', {}, enNote(m)), el('span', {}, `voix ${registre(t.hz)}, ${Math.round(t.hz)} hertz`))),
    el('p', { class: 'etq' }, 'Ses notes'), el('div', { c: q.c }, clavier(q, dire)), el('div', { class: 'puces egales' }, principales(q).map(([n, p]) => el('button', { class: 'puce', onclick: () => { dire(n, p); chanter(n, t.harmoniques); } }, enNote(n)))), note,
    el('p', { class: 'etq' }, 'Ses harmoniques'), el('div', { c: q.c }, harmoniques(q)),
    el('p', { class: 'etq' }, 'Pour jouer'), el('dl', { class: 'conseils-voix' }, conseils(k).map(([a, b]) => [el('dt', {}, a), el('dd', {}, b)])),
    gens().length > 1 ? lien('table', 'Toute la troupe', 'Qui parle plus haut, plus bas', () => troupeDesVoix(() => portraitDeVoix(k, retour))) : null, el('p', { class: 'dit' }, el('small', {}, `Mesuré sur ${t.secondes} secondes. Le téléphone et la distance colorent un peu le son.`)),
  ], { retour, sur: () => taire() });
}
/** chacun sur la même échelle : de sa note basse à sa note haute, un point sur sa note habituelle */
async function troupeDesVoix(retour) {
  if (gens().some(([, q]) => q.tim === undefined)) { mot('J’écoute les voix…', 60000); await Timbres.tous(p => mot(`J’écoute les voix : ${Math.round(p * 100)} %`, 60000)); $('#mot').hidden = true; } const K = gens().filter(([, q]) => q.tim).sort((a, b) => b[1].tim.hz - a[1].tim.hz); if (!K.length) return mot('Je n’ai pas assez de voix seules à mesurer.'); const de = Math.min(...K.map(([, q]) => demiTon(q.tim.bas))) - 1, a = Math.max(...K.map(([, q]) => demiTon(q.tim.haut))) + 1, x = m => (m - de) / (a - de) * 100, exact = hz => 69 + 12 * Math.log2(hz / 440), dos = []; for (let m = Math.ceil(de / 12) * 12; m <= a; m += 12) dos.push(m);
  volet('Les voix de la troupe', [el('div', { class: 'echelle' }, dos.map(m => el('i', { class: 'repere', style: `left:calc(52px + (100% - 64px)*${x(m) / 100})` }, el('span', {}, enNote(m)))), K.map(([k, q]) => el('button', { class: 'portee', c: q.c, 'aria-label': `${q.n}, ${enNote(demiTon(q.tim.hz))}, de ${enNote(demiTon(q.tim.bas))} à ${enNote(demiTon(q.tim.haut))}`, onclick: () => portraitDeVoix(k, () => troupeDesVoix(retour)) }, medaillon(q, 40), el('span', { class: 'ligne' }, el('i', { style: `left:${x(exact(q.tim.bas))}%;right:${100 - x(exact(q.tim.haut))}%` }), el('b', { style: `left:${x(exact(q.tim.hz))}%` }), el('small', { style: `left:${clamp(x(exact(q.tim.hz)), 12, 80)}%` }, `${q.n.length > 1 ? q.n + ', ' : ''}${enNote(demiTon(q.tim.hz))}`)))))], { retour });
}
