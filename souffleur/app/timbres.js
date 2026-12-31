/* ── le portrait des voix ───────────────────────────────────
   Chaque personne parle sur ses notes à elle, avec ses harmoniques, plus ou moins douce. On le mesure dans l'enregistrement (ateliers/timbre.js) ;
   cela sert à choisir et à régler son comédien, et à lui montrer sa voix. Le portrait reste dans la pièce (q.tim), jamais dans ce qu'on partage. */
/** les comédiens, mesurés de la même façon : hauteur en hertz, éclat en décibels */
const ACTEURS = { F1: [195, -21.7], F2: [199, -15.7], F3: [176, -25.4], F4: [201, -14.6], F5: [163, -25.9], M1: [132, -14.5], M2: [92, -17.9], M3: [105, -16.2], M4: [120, -23.5], M5: [84, -23] }, DEBIT = 13.5;
const Timbres = {
  /** les phrases où la personne parle seule, les plus longues d'abord */
  phrases(k, max = 40, p = P) { let s = 0; return p.l.filter(l => l.k === 'r' && l.p === k && l.b && l.o && !cache(l) && !l.muet && l.b - l.a > .7).sort((a, b) => (!!a.e - !!b.e) || (b.b - b.a) - (a.b - a.a)).filter(l => (s += Math.min(6, l.b - l.a)) < max); },
  async mesurer(k) {
    const q = P.qui[k]; if (q.tim !== undefined || !REC.la || P.livrets?.[k] || !await Voute.libre(P.id)) return q.tim || null; const { Portrait } = await import('../ateliers/timbre.js'), T = new Portrait(), p = P;
    for (const l of this.phrases(k)) { const b = Math.min(l.b, l.a + 6), x = await extrait(l.a, b, false); if (P !== p) return null; T.ajouter(x, Math.round((aLire(l.o).match(/\p{L}/gu) || []).length * (b - l.a) / (l.b - l.a))); await dodo(0); } q.tim = T.fini(); return q.tim;
  },
  async tous(sur) { const K = gens().map(x => x[0]); for (const [i, k] of K.entries()) { sur?.(i / K.length); await this.mesurer(k); } sauver(); },
  /** À la fin de l'écriture, tant que le son est encore ouvert : chaque voix est mesurée et reçoit son comédien. Rien à demander plus tard, même si l'enregistrement se verrouille. */
  async avance(p, prises) {
    const n = (await coffre.sortir('n/' + p.id).catch(() => null))?.n; if (!n || !Object.values(p.qui).some(q => !q.hors)) return; const bob = new Bobine(p.id, n), { Portrait } = await import('../ateliers/timbre.js');
    for (const [k, q] of gens(p)) { if (q.tim || p.livrets?.[k]) continue; const T = new Portrait(); for (const l of this.phrases(k, 40, p)) { const b = Math.min(l.b, l.a + 6); T.ajouter(await bob.lire(Math.round(l.a * SR), Math.round(b * SR)), Math.round((aLire(l.o).match(/\p{L}/gu) || []).length * (b - l.a) / (l.b - l.a))); await dodo(0); } q.tim = T.fini(); q.tn = p.l.filter(l => l.k === 'r' && l.p === k && l.b).length; }
    await this.preparer(p, prises); attribuer(p); this.de = null;
  },
  /** l'éclat dépend du téléphone et de la distance : on le compare aux autres voix de la même pièce */
  eclat(k, p = P) { const L = gens(p).map(([, q]) => q.tim?.eclat).filter(x => x != null).sort((a, b) => a - b); return L.length ? p.qui[k].tim.eclat - L[L.length >> 1] : 0; },
  /** la troupe élargie : dix comédiens et leurs mélanges, chacun avec sa hauteur, son éclat, son empreinte et son naturel (de 1 à 5) */
  banque: null, marques: {}, de: null,
  async preparer(p = P, prises) {
    if (!this.banque) { this.banque = {}; try { const B = await (await fetch('oreille/troupe.json')).json(); for (const v in B) this.banque[v] = [B[v][0], B[v][1], Int8Array.from(atob(B[v][2]), c => c.charCodeAt(0)), B[v][3]]; } catch { for (const v in ACTEURS) this.banque[v] = ACTEURS[v]; } }
    if (!prises && this.de === p.id) return; this.marques = {}; const E = prises || (p.voix ? await Voute.sortir('v/' + p.id, p.id, true).catch(() => null) : null); if (!E || !p.voix || !prises && P !== p) return; this.de = p.id; E.forEach((x, i) => { const k = p.voix[i]; if (!k || !x.e || x.d < .7) return; const m = this.marques[k] ||= new Float32Array(x.e.length); for (let j = 0; j < m.length; j++) m[j] += x.e[j] * Math.min(5, x.d); });
    for (const k in this.marques) { const m = this.marques[k], S = {}; let s = 0, t = 0, n = 0; for (const v in this.banque) { const e = this.banque[v][2]; if (!e) continue; let d = 0, a = 0, b = 0; for (let j = 0; j < e.length; j++) { d += m[j] * e[j]; a += m[j] ** 2; b += e[j] ** 2; } S[v] = d / Math.sqrt(a * b + 1e-9); s += S[v]; t += S[v] ** 2; n++; } const moy = s / n, ec = Math.sqrt(Math.max(1e-6, t / n - moy * moy)); for (const v in S) S[v] = (S[v] - moy) / ec; this.marques[k] = S; } /* ressemblance, comparée à celle des autres comédiens */
  },
  /** à quel point ce comédien est loin de cette voix */
  loin(k, v, p = P) { const t = p.qui[k].tim, [hz, e, , nat = 3] = this.banque?.[v] || ACTEURS[v], faux = nat < 2.85 ? 1.5 : (3 - nat) * .3; if (!t) return (v.length > 2 ? .4 : 0) + faux - clamp(this.marques[k]?.[v] || 0, -2, 2.5) * .6; return faux + Math.abs(Math.log2(t.hz / hz)) * 4 + (t.hz < 145 && v[0] === 'F' || t.hz > 185 && v[0] === 'M' ? 2 : 0) + Math.abs(this.eclat(k, p) - (e + 20)) * .05 - clamp(this.marques[k]?.[v] || 0, -2, 3) * .8; },
  /** toutes les voix de ce côté de la troupe, de la plus proche à la plus lointaine */
  rangees(k) { const g = P.qui[k].v?.[0] || 'F'; return Object.keys(this.banque || ACTEURS).filter(v => v[0] === g).map(v => [this.loin(k, v), v]).sort((a, b) => a[0] - b[0]).map(x => x[1]); },
  nomme(q) { return q.v + (q.w ? '+' + q.w : ''); },
  donner(q, v) { const i = v.indexOf('+'); q.v = i < 0 ? v : v.slice(0, i); if (i > 0) q.w = v.slice(i + 1); else delete q.w; },
  /** règle le comédien sur la vraie voix : hauteur, rythme, douceur */
  regler(k, p = P) { const q = p.qui[k], t = q.tim; if (!t) return; const [hz, e] = this.banque?.[this.nomme(q)] || ACTEURS[q.v]; q.h = q.d = 1; q.rv = 3; /* changer sa hauteur l'éloigne de la vraie voix au lieu de l'en rapprocher : c'est le choix du comédien qui compte */ q.t = +clamp((this.eclat(k, p) - (e + 20)) / 9, -.9, .9).toFixed(2); },
  /** Chacun reçoit le comédien le plus proche sans qu'on demande rien : quand la pièce s'ouvre, et quand des répliques ont changé de personne. Ce qu'on a choisi à la main ne bouge pas. */
  attente: 0, bientot(ms = 1200) { clearTimeout(this.attente); this.attente = setTimeout(() => this.accorder().catch(console.warn), ms); },
  async accorder() {
    const p = P; if (P.demo || P.neuve || !REC.la || vueActuelle !== 'livre' || !gens().length || !await Voute.libre(P.id) || P !== p) return; if (lect.on || Plumes.f) return this.bientot(6000);
    const N = {}; for (const l of P.l) if (l.k === 'r' && l.b) N[l.p] = (N[l.p] || 0) + 1; const K = gens().filter(([k, q]) => { if (P.livrets?.[k]) return false; if (q.tim && q.tn == null) { q.tn = N[k] || 0; return false; } return q.tn == null || Math.abs((N[k] || 0) - q.tn) > Math.max(2, .3 * q.tn); }); if (!K.length) return;
    this.de = null; const neufs = new Set(); let change = false; for (const [k, q] of K) { const avant = q.tim; if (!avant) neufs.add(k); delete q.tim; const t = await this.mesurer(k); if (P !== p) return; if (!t && avant) q.tim = avant; q.tn = N[k] || 0; } await this.preparer(); if (P !== p) return;
    for (const [k, q] of K) { if (q.main || q.sien || !q.tim) continue; const nom = this.nomme(q), d = this.loin(k, nom), neuf = neufs.has(k); this.choisir(k, q.sexe); if (this.nomme(q) === nom) continue; if (!neuf && this.loin(k, this.nomme(q)) > d - .5) { this.donner(q, nom); this.regler(k); continue; } change = true; } /* une voix déjà adoptée ne change que si l'autre est nettement plus proche */
    if (change) { NAT.vider(); misenpage(R0()); preparerPage(); } sauver();
  },
  /** les pièces d'avant : la vitesse moyenne y était réglée d'office ; elle vient maintenant de chaque phrase */
  rajeunir() { for (const [, q] of Object.entries(P.qui)) if (!q.rv) { if (q.tim?.debit && Math.abs(q.d - clamp((q.tim.debit / DEBIT) ** .7, .75, 1.35)) < .02) q.d = 1; q.rv = 2; } },
  /** les pièces d'avant : la hauteur était forcée d'office, et la voix sonnait faux. Ce qui a été réglé à la main ne bouge pas. */
  adoucir() { let n = 0; for (const [, q] of Object.entries(P.qui)) if (q.rv !== 3 && q.tim && q.v in ACTEURS) { const [hz] = this.banque?.[this.nomme(q)] || ACTEURS[q.v]; if (q.h !== 1 && Math.abs(q.h - clamp(q.tim.hz / hz, .8, 1.25)) < .021) { q.h = 1; n++; } q.rv = 3; } return n; },
  /** le comédien le plus proche, parmi les femmes ou les hommes si on le demande, de préférence libre */
choisir(k, g) { const q = P.qui[k], pris = gens().filter(([x]) => x !== k).map(([, z]) => this.nomme(z)), L = Object.keys(this.banque || ACTEURS).filter(v => !g || v[0] === g), note = v => this.loin(k, v) + memeTroupe(v, pris); this.donner(q, L.sort((a, b) => note(a) - note(b))[0]); if (q.tim) this.regler(k); else q.h = q.d = 1; },
};
/** chacun reçoit le comédien qui lui ressemble le plus, jamais deux fois le même tant qu'il en reste */
/** deux personnes ne doivent pas avoir la même voix, ni presque la même */
const doses = v => { const [a, ...L] = v.split('+'), O = { [a]: 1 }; for (const x of L) { const [u, k] = x.split(':'); O[u] = +k; O[a] -= +k; } return O; }; /* « F1+F3:0.4 » : six dixièmes de F1, quatre de F3 */
const memeTroupe = (v, pris) => { const A = doses(v); let m = 0; for (const x of pris) { const B = doses(x); let o = 0; for (const u in A) if (u in B) o += Math.max(0, Math.min(A[u], B[u])); m = Math.max(m, x === v || o > .95 ? 3 : o * 1.7); } return m; };
async function distribuer() {
  if (!REC.la) return; const p = P; await Promise.all([Timbres.preparer(), Timbres.tous()]); if (P !== p) return; if (gens().some(([k, q]) => !Timbres.marques[k] && !q.sien && !q.main) && gens().every(([, q]) => q.rv === 3)) return; /* déjà donnés à la fin de l'écriture, quand les voix étaient ouvertes */ attribuer(p);
}
function attribuer(p) {
  const dit = {}; for (const l of p.l) if (l.k === 'r' && l.b) dit[l.p] = (dit[l.p] || 0) + l.b - l.a;
  const K = gens(p).sort((a, b) => (dit[b[0]] || 0) - (dit[a[0]] || 0)), pris = K.filter(([, q]) => q.sien || q.main).map(([, q]) => Timbres.nomme(q)); /* celles qu'on a choisies à la main ne bougent pas */
  for (const [k, q] of K) { if (q.sien || q.main) continue; const sexe = q.sexe, L = Object.keys(Timbres.banque).filter(v => !sexe || v[0] === sexe), note = v => Timbres.loin(k, v, p) + memeTroupe(v, pris); Timbres.donner(q, L.sort((a, b) => note(a) - note(b))[0]); pris.push(Timbres.nomme(q)); if (q.tim) Timbres.regler(k, p); else q.h = q.d = 1; q.rv = 3; } p.rv = 2;
}
/** les pièces d'avant reçoivent, elles aussi, des voix qui ressemblent aux vraies ; ce qui a été réglé à la main reste */
async function rapprocher() {
  if (!P.demo && gens().length && gens().some(([, q]) => q.tim && q.rv !== 3)) { const p = P; await Timbres.preparer().catch(() => 0); if (P === p && Timbres.adoucir()) { NAT.vider(); sauver(); } }
  if (P.rv || P.demo || P.neuve || !REC.la || P.livrets || !gens().length) return; const p = P; await dodo(1500); if (P !== p || lect.on || !await Voute.libre(P.id)) return; const loin = q => { if (!q.tim) return false; const [hz, e] = ACTEURS[q.v]; return Math.abs(q.h - clamp(q.tim.hz / hz, .8, 1.25)) > .021; };
  Timbres.rajeunir(); for (const [, q] of gens()) { if (loin(q)) q.main = 1; else if (q.tim) q.sexe = q.v[0]; } avant(); await distribuer(); if (P !== p) return; for (const [, q] of gens()) delete q.sexe; misenpage(); sauver(); if (NAT.la && $('#mot').hidden) mot('Les voix ont été rapprochées des vraies. Touche une tête pour en changer.', 6000);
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
  const q = P.qui[k]; taire(); if (q.tim === undefined) { if (REC.la && !await Voute.pret()) return; mot('J’écoute sa voix…', 60000); await Timbres.mesurer(k); $('#mot').hidden = true; sauver(); }
  if (!q.tim) return mot(P.livrets?.[k] ? `${q.n} garde sa voix pour soi.` : 'Je ne l’entends pas assez longtemps toute seule pour dessiner sa voix.', 6000);
  const t = q.tim, m = demiTon(t.hz), note = el('p', { class: 'dit', role: 'status' }, 'Touche une note pour l’entendre avec ses harmoniques.'), dire = (n, p) => note.textContent = `${enNote(n)}, ${Math.round(enHz(n))} hertz, ${p >= .01 ? Math.round(p * 100) + ' % du temps' : 'presque jamais'}`;
  volet('La voix ' + deNom(q.n), [
    el('div', { class: 'sa-note', c: q.c }, medaillon(q, 64), el('div', {}, el('b', {}, enNote(m)), el('span', {}, `voix ${registre(t.hz)}, ${Math.round(t.hz)} hertz`))),
    el('p', { class: 'etq' }, 'Ses notes'), el('div', { c: q.c }, clavier(q, dire)), el('div', { class: 'puces egales' }, principales(q).map(([n, p]) => el('button', { class: 'puce', onclick: () => { dire(n, p); chanter(n, t.harmoniques); } }, enNote(n)))), note,
    el('p', { class: 'etq' }, 'Ses harmoniques'), el('div', { c: q.c }, harmoniques(q)),
    el('p', { class: 'etq' }, 'Pour jouer'), el('dl', { class: 'conseils-voix' }, conseils(k).map(([a, b]) => [el('dt', {}, a), el('dd', {}, b)])),
    gens().length > 1 ? lien('table', 'Toute la troupe', 'Qui parle plus haut, plus bas', () => troupeDesVoix(() => portraitDeVoix(k, retour))) : null, el('p', { class: 'dit' }, el('small', {}, `Mesuré sur ${t.secondes} secondes.`)),
  ], { retour, sur: () => taire() });
}
/** chacun sur la même échelle : de sa note basse à sa note haute, un point sur sa note habituelle */
async function troupeDesVoix(retour) {
  if (gens().some(([, q]) => q.tim === undefined)) { if (REC.la && !await Voute.pret()) return; mot('J’écoute les voix…', 60000); await Timbres.tous(p => mot(`J’écoute les voix : ${Math.round(p * 100)} %`, 60000)); $('#mot').hidden = true; } const K = gens().filter(([, q]) => q.tim).sort((a, b) => b[1].tim.hz - a[1].tim.hz); if (!K.length) return mot('Je n’ai pas assez de voix seules à mesurer.'); const de = Math.min(...K.map(([, q]) => demiTon(q.tim.bas))) - 1, a = Math.max(...K.map(([, q]) => demiTon(q.tim.haut))) + 1, x = m => (m - de) / (a - de) * 100, exact = hz => 69 + 12 * Math.log2(hz / 440), dos = []; for (let m = Math.ceil(de / 12) * 12; m <= a; m += 12) dos.push(m);
  volet('Les voix de la troupe', [el('div', { class: 'echelle' }, dos.map(m => el('i', { class: 'repere', style: `left:calc(52px + (100% - 64px)*${x(m) / 100})` }, el('span', {}, enNote(m)))), K.map(([k, q]) => el('button', { class: 'portee', c: q.c, 'aria-label': `${q.n}, ${enNote(demiTon(q.tim.hz))}, de ${enNote(demiTon(q.tim.bas))} à ${enNote(demiTon(q.tim.haut))}`, onclick: () => portraitDeVoix(k, () => troupeDesVoix(retour)) }, medaillon(q, 40), el('span', { class: 'ligne' }, el('i', { style: `left:${x(exact(q.tim.bas))}%;right:${100 - x(exact(q.tim.haut))}%` }), el('b', { style: `left:${x(exact(q.tim.hz))}%` }), el('small', { style: `left:${clamp(x(exact(q.tim.hz)), 12, 80)}%` }, `${q.n.length > 1 ? q.n + ', ' : ''}${enNote(demiTon(q.tim.hz))}`)))))], { retour });
}

/* ── le ton ─────────────────────────────────────────────────
   Crié, tout bas, très vite : ce que les mots ne disent pas devient une indication de jeu. Chacun est comparé à sa propre façon de parler, jamais aux autres ;
   seuls les écarts francs sont notés, et tout s'efface d'un doigt dans la phrase. */
async function tons() {
  if (!REC.niv || P.demo || P.livrets) return 0; const p = P, L = P.l.filter(l => l.k === 'r' && l.b - l.a > .7 && l.o && !cache(l) && !l.muet && !l.j), M = new Map(), med = T => { const t = T.filter(x => x != null).sort((a, b) => a - b); return t.length > 5 ? t[t.length >> 1] : null; };
  for (const l of L) { const x = REC.niv.subarray(Math.floor(l.a / REC.pas), Math.ceil(l.b / REC.pas)), t = Float32Array.from(x).sort(), haut = t[Math.floor(t.length * .9)], bruit = REC.bruit((l.a + l.b) / 2), s = Math.max(bruit + 7, haut - 24); let d = 0; for (const v of x) if (v > s) d += REC.pas; const n = (aLire(l.o).match(/\p{L}/gu) || []).length; M.set(l, { haut, net: haut - bruit, vite: d > .5 && n > 12 ? n / d : null, seul: !l.e }); }
  const G = {}; for (const [l, m] of M) { const g = G[l.p] ||= { h: [], v: [] }; g.h.push(m.haut); g.v.push(m.vite); } for (const k in G) G[k] = { h: med(G[k].h), v: med(G[k].v) }; const { hauteurs } = await import('../ateliers/timbre.js'), O = [];
  for (const [l, m] of M) {
    const g = G[l.p], d = g.h == null ? 0 : m.haut - g.h, v = g.v && m.vite ? m.vite / g.v : 1; let j = null, k = 0; if (d > 8 && m.seul) { const brut = await extrait(l.a, Math.min(l.b, l.a + 5), false, true); if (!brut) continue; const x = Float32Array.from(brut), F = Array.from(hauteurs(x).F).filter(Boolean).sort((a, b) => a - b), hz = P.qui[l.p].tim?.hz, st = F.length > 12 && hz ? 12 * Math.log2(F[F.length >> 1] / hz) : 0; if (P !== p) return 0; if (st > 3 || d > 14 && st > 1.5) { j = 'en criant'; k = d + st; } else if (d > 11) { j = 'fort'; k = d; } }
    else if (d < -9 && m.net > 6 && m.seul) { j = 'tout bas'; k = -d; } if (!j && v > 1.65) { j = 'très vite'; k = v * 5; } else if (!j && v < .5) { j = 'lentement'; k = 5 / v; } if (j) O.push([k, l, j]);
  }
  O.sort((a, b) => b[0] - a[0]); const garde = O.slice(0, Math.ceil(L.length * .12)); for (const [, l, j] of garde) { l.j = j; l.ja = 1; if (j === 'en criant' && /[^.]\.$/.test(l.o)) l.o = l.o.slice(0, -1) + ' !'; } return garde.length;
}
