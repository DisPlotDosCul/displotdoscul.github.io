/* ── les voix ───────────────────────────────────────────── */
const son = { ctx: null, bande: null };
function ctx() { son.ctx ||= new (window.AudioContext || window.webkitAudioContext)(); if (son.ctx.state === 'suspended') son.ctx.resume(); return son.ctx; }
const bande = () => son.bande ||= fetch('demo/voix.mp3').then(r => r.arrayBuffer()).then(b => ctx().decodeAudioData(b));
function jouer(buf, de = 0, duree = buf.duration, vitesse = 1) {
  return new Promise(r => { const s = ctx().createBufferSource(); s.buffer = buf; s.playbackRate.value = vitesse; s.connect(ctx().destination); s.onended = () => r(); taire = () => { s.onended = null; try { s.stop(); } catch { /* déjà fini */ } r(); }; s.start(0, de, duree); });
}
/* voix installées sur l'appareil. Celles qui passent par internet sont écartées : elles enverraient le texte ailleurs. */
let VS = [];
function chargerVS() { try { VS = speechSynthesis.getVoices().filter(v => v.localService); } catch { VS = []; } }
if ('speechSynthesis' in window) { chargerVS(); speechSynthesis.addEventListener?.('voiceschanged', () => { chargerVS(); if (vueActuelle === 'livre' && !cur && !lect.on && !F) misenpage(); }); }
const VARIANTES = [[1, 1], [.7, .94], [1.38, 1.07], [.48, .9], [1.75, 1.12]];
function voixSys(k, lang) {
  const q = P.qui[k], L = VS.filter(v => v.lang.toLowerCase().startsWith(lang)); if (!L.length) return null;
  const n = Object.keys(P.qui).indexOf(k), [h, d] = VARIANTES[Math.floor(n / L.length) % 5];
  return { v: (q.s && L.find(v => v.name === q.s)) || L[n % L.length], h: clamp(q.h * h, .1, 2), d: clamp(q.d * d, .5, 2) };
}
const clipOK = () => P.demo;
function etiquetteVoix(k) {
  const q = P.qui[k]; if (clipOK() || NAT.ok) return (q.v[0] === 'F' ? 'femme' : 'homme') + ', voix ' + NATURELLES[q.v];
  const s = voixSys(k, 'fr'); return s ? s.v.name.replace(/^(Microsoft|Google)\s+/i, '').replace(/\s*[-(].*$/, '') + (s.h < .6 ? ', très grave' : s.h < .9 ? ', grave' : s.h > 1.5 ? ', très aiguë' : s.h > 1.2 ? ', aiguë' : '') : 'voix à installer';
}
function parler(txt, lang, k, f) {
  let s = voixSys(k, lang); if (!s && lang !== 'fr' && f) { lang = 'fr'; txt = aLire(f); s = voixSys(k, 'fr'); }
  if (!s) { mot('Aucune voix de lecture sur cet appareil. Installe les voix naturelles dans le menu.'); return dodo(clamp(txt.length * 60, 700, 6000)); }
  return new Promise(r => {
    const u = new SpeechSynthesisUtterance(txt); u.voice = s.v; u.lang = s.v.lang; u.pitch = s.h; u.rate = s.d; let fini = false;
    const fin = () => { if (!fini) { fini = true; clearTimeout(g); r(); } }, g = setTimeout(fin, 5000 + txt.length * 140);
    u.onend = u.onerror = fin; taire = () => { speechSynthesis.cancel(); fin(); }; speechSynthesis.cancel(); speechSynthesis.speak(u);
  });
}

/* voix naturelles : modèle libre, téléchargé une fois, puis tout se passe sur l'appareil. Aucun son fabriqué n'est gardé. */
const NAT = {
  ok: false, w: null, attente: new Map(), memoire: new Map(), n: 0, pret: null, la: false,
  async presente() { return this.la ||= (await Oreille.presents()).troupe; },
  demarrer() {
    return this.pret ||= (async () => {
      if (!await this.presente()) { this.pret = null; return false; } this.w = new Worker('ateliers/voix-atelier.js', { type: 'module' });
      const p = new Promise((r, j) => { this.w.onmessage = e => { const m = e.data; if (m.pret) r(true); else if (m.err && !m.n) j(Error(m.err)); else { const a = this.attente.get(m.n); this.attente.delete(m.n); a?.(m.err ? null : m); } }; this.w.onerror = j; });
      this.w.postMessage({ preparer: 1 }); await p; return this.ok = true;
    })().catch(x => { this.pret = null; throw x; });
  },
  /* rend un son prêt à jouer ; déjà fabriqué, il est relu */
  son(txt, lang, q) {
    const cle = [q.v, q.h, q.d, lang, txt].join('|'); let s = this.memoire.get(cle); if (s) return s;
    s = (async () => { const n = ++this.n, r = await new Promise(ok => { this.attente.set(n, ok); this.w.postMessage({ n, txt, lang, voix: q.v, v: q.d / q.h }); }); if (!r) return null; const b = ctx().createBuffer(1, r.p.length, r.sr), c = b.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = r.p[i] / 32768; return b; })();
    this.memoire.set(cle, s); if (this.memoire.size > 40) this.memoire.delete(this.memoire.keys().next().value); return s;
  },
};
coffre.ferme.add(() => NAT.memoire.clear());

/* ── la lecture ─────────────────────────────────────────── */
const lect = { on: false, jeton: 0 };
const veutVF = t => R.langue === 'vf' && t.l !== 'fr' && t.f;
function clip(l, t, vf) { if (!clipOK()) return null; const d = DEMO?.l.find(x => x.i === l.i); if (!d || (vf ? d.f !== t.f : d.o !== t.o)) return null; return BANDE[l.i + (vf ? 'f' : 'o')]; }
async function dire(l, jeton) {
  const t = tx(l), vf = veutVF(t), lang = vf ? 'fr' : t.l, txt = aLire(vf ? t.f : t.o), q = P.qui[l.p];
  if (!/[\p{L}\p{N}]/u.test(txt)) return dodo(600);
  if (q.m) return dodo(clamp(txt.length * 64, 800, 9000));          // ce rôle est joué par la personne qui répète
  if (!vf && R.ecoute === 'reel' && REC.la && l.b) return ecouterReel(l.a - .08, l.b + .12);
  const c = clip(l, t, vf); if (c) { const b = await bande(); return jeton === lect.jeton ? jouer(b, c[0], c[1] + .06) : null; }
  if (NAT.ok || (NAT.la && await NAT.demarrer().catch(() => false))) { const b = await NAT.son(txt, lang, q); if (jeton !== lect.jeton) return; if (b) return jouer(b, 0, b.duration, q.h); }
  return parler(txt, lang, l.p, t.f);
}
function preparerVoix(L) { if (!NAT.ok || R.ecoute === 'reel') return; for (const l of L) { const t = tx(l), vf = veutVF(t), q = P.qui[l.p]; if (!q.m && !clip(l, t, vf)) NAT.son(aLire(vf ? t.f : t.o), vf ? 'fr' : t.l, q); } }
async function lire(depuis) {
  arreter(); ctx(); const jeton = lect.jeton; let L = parlees(); if (!L.length) return mot('Il n’y a encore rien à lire.');
  let k = Math.max(0, L.findIndex(x => x.i === depuis)); lect.on = true; etatLecture();
  while (k < L.length) {
    const l = L[k]; R.lu = l.i; await montrer(l.i); if (jeton !== lect.jeton) return;
    marquer(l.i); preparerVoix(L.slice(k + 1, k + 4)); await dire(l, jeton); if (jeton !== lect.jeton) return;
    const V = visibles(), a = V.findIndex(x => x.i === l.i), suite = V[a + 1];
    await dodo(suite && suite.k !== 'r' ? 900 : suite && suite.e && suite.e === l.e ? 60 : suite && suite.p !== l.p ? 260 : 120); if (jeton !== lect.jeton) return;
    L = parlees(); k = L.findIndex(x => x.i === l.i) + 1; if (!k) break;
  }
  R.lu = null; arreter();
}
function arreter() { lect.jeton++; lect.on = false; taire(); taire = () => {}; marquer(); etatLecture(); sauver(); }
function etatLecture() { document.body.classList.toggle('lecture', lect.on); $('#b-lire').setAttribute('aria-label', lect.on ? 'Mettre en pause' : 'Écouter'); }
function lireOuPause() {
  if (lect.on) { const i = R.lu; arreter(); R.lu = i; return; }
  const vues = [...livre.querySelectorAll('.page>.corps>.phr')].map(x => x.dataset.i).filter(i => parlees().some(l => l.i === i));
  lire(R.lu && (vues.includes(R.lu) || !vues.length) ? R.lu : vues[0]);
}
async function essai(k) {
  arreter(); ctx(); const l = parlees().find(x => x.p === k), q = P.qui[k], txt = l ? aLire(tx(l).o) : 'Bonjour, c’est ma voix.', lang = l ? tx(l).l : 'fr';
  const c = l && clip(l, tx(l), false); if (c && q.v === DEMO?.qui[k]?.v && q.h === DEMO.qui[k].h && q.d === DEMO.qui[k].d) return jouer(await bande(), c[0], c[1] + .06);
  if (NAT.ok || (NAT.la && await NAT.demarrer().catch(() => false))) { const b = await NAT.son(txt, lang, q); if (b) return jouer(b, 0, b.duration, q.h); }
  parler(txt, lang, k, l && tx(l).f);
}

