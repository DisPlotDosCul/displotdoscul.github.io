/* ── mise en page : on mesure chaque bloc, puis on remplit les pages ── */
const livre = $('#livre'), mes = $('#mes');
let pages = [[]], ou = {}, scenes = [], cur = 0, dbl = false, W = 340, H = 560;

function nomBloc(l, suite) {
  const q = P.qui[l.p];
  return el('h3', { class: 'nom', c: q.c, 'data-qui': l.p }, teteDe(l.p), el('b', {}, q.n), suite ? el('i', {}, ', suite') : l.j && R.vue === 'piece' ? el('i', {}, ', ' + l.j) : null, R.vue === 'fidele' && !suite && l.a != null ? el('time', {}, mmss(l.a)) : null);
}
function phrBloc(l) {
  const t = tx(l), q = P.qui[l.p]; if (l.sec && !t.o) return el('div', { class: 'phr secret', c: q.c, 'data-i': l.i }, el('span', { class: 'son' }, ic('cadenas', 20)), el('p', { class: 'vo' }, 'garde ses mots'));
  return el('div', { class: 'phr' + (l.q && l.q.length ? ' q' : '') + (l.z || (l.q && l.q.includes('inv')) ? ' coupe' : ''), c: q.c, 'data-i': l.i },
    el('button', { class: 'son', 'data-lire': l.i, 'aria-label': 'Lire à partir d’ici : ' + t.o.slice(0, 70) }, ic('son')),
    el('p', { class: 'vo', lang: t.l }, t.o ? R.edition && t.o === l.o && douteux(l) ? avecDoutes(t.o, l) : morceaux(t.o, t.l) : el('span', { class: 'perdu' }, cache(l) ? 'une voix, pas encore de texte' : 'réplique vide')),
    t.f ? el('p', { class: 'vf', lang: 'fr' }, morceaux(t.f, 'fr')) : !fr(l) && t.o && R.edition ? el('p', { class: 'vf perdu' }, 'à traduire') : null);
}
const titreBloc = () => el('div', { class: 'titre' }, el('h1', { 'data-titre': 1 }, typo(P.titre || 'Sans titre')), P.note ? el('p', {}, P.note) : null);
function persBloc() {
  if (!P.l.length) return el('div', { class: 'vide' }, el('p', {}, 'Cette pièce n’a pas encore de texte.'));
  return el('div', { class: 'pers' }, el('h2', {}, 'Personnages'), el('ul', {}, gens().map(([k, q]) => el('li', { c: q.c },
    el('button', { class: 'qui' + (q.n.length > 3 ? ' long' : ''), 'data-qui': k, 'aria-label': `${q.n} : changer le nom, la tête, la voix` }, teteDe(k, 44), el('span', {}, el('b', {}, q.n), el('small', {}, gardeMots(k) ? 'garde ses mots' : gardeVoix(k) ? 'garde sa vraie voix' : q.m ? 'c’est toi, en silence' : etiquetteVoix(k)))),
    el('button', { class: 'son', 'data-essai': k, 'aria-label': 'Écouter la voix de ' + q.n }, ic('son'))))));
}

function construire() {
  const B = []; let qp = null, sec = false; const L = visibles();
  for (const l of L) {
    const cachee = l.k === 'r' && l.sec && !tx(l).o; if (cachee && sec && l.p === qp) continue; sec = cachee;
    if (l.k === 'r') { if (l.p !== qp || (l.j && R.vue === 'piece')) B.push({ t: 'n', l, n: nomBloc(l) }); B.push({ t: 'r', l, n: phrBloc(l) }); qp = l.p; }
    else { B.push({ t: l.k, l, n: el(l.k === 's' ? 'h2' : 'p', { class: l.k === 's' ? 'scn' : 'did', 'data-i': l.i }, typo(l.x || (l.k === 's' ? 'Scène' : 'didascalie vide')))}); qp = null; }
  }
  for (let i = 0; i < B.length; i++) {           // paroles simultanées : un crochet dans la marge
    const e = B[i].l.k === 'r' && B[i].l.e; if (!e) continue;
    let j = i; while (j + 1 < B.length && B[j + 1].l.e === e) j++;
    if (new Set(B.slice(i, j + 1).map(b => b.l.i)).size > 1) {
      for (let k = i; k <= j; k++) B[k].n.classList.add('ens');
      B[i].n.classList.add('e1'); B[j].n.classList.add('e9'); if (B[i].t === 'n') B[i].n.append(el('span', { class: 'ensemble' }, 'ensemble'));
    }
    i = j;
  }
  return B;
}
function tailles() {
  const r = $('#plateau').getBoundingClientRect(), s = document.documentElement.style;
  dbl = r.width >= 800 && r.width > r.height * 1.12;
  if (dbl) { H = r.height - 34; W = Math.min((r.width - 90) / 2, H * .82, 580); H = Math.min(H, W * 1.5); }
  else { W = Math.min(r.width - 18, 580); H = Math.min(r.height - 20, W * 1.85); }
  W = Math.floor(W); H = Math.floor(H);
  s.setProperty('--w', W + 'px'); s.setProperty('--h', H + 'px'); s.setProperty('--n', dbl ? 2 : 1); s.setProperty('--t', (dbl ? 19 : 17) + R.t + 'px');
  livre.classList.toggle('simple', !dbl);
}
function misenpage(garder) {
  tailles();
  document.body.classList.toggle('edition', R.edition); document.body.classList.toggle('fidele', R.vue === 'fidele');
  const B = construire(), tete = [{ t: 'titre', n: titreBloc() }, { t: 'pers', n: persBloc() }];
  const suite = P.l.length && Object.keys(P.qui).length ? nomBloc({ p: Object.keys(P.qui)[0] }, true) : el('h3', { class: 'nom' }, 'x');
  mes.style.width = W - 24 + 'px'; mes.replaceChildren(...[...tete, ...B].map(b => b.n), suite);
  const pl = Math.max(1, gens().length), place = H - 70 - tete[0].n.getBoundingClientRect().height - 62, rangs = P.l.length && place / pl >= 52 ? 1 : 2;
  tete[1].n.style.setProperty('--rang', clamp(place / Math.ceil(pl / rangs), 52, dbl ? 64 : 62) + 'px'); tete[1].n.classList.toggle('large', rangs === 1);
  for (const b of [...tete, ...B]) { b.h = b.n.getBoundingClientRect().height; b.mt = b.t === 'r' ? 0 : Math.max(0, parseFloat(getComputedStyle(b.n).paddingTop) - 2); }
  const hs = suite.getBoundingClientRect().height - 10, haut = H - 70; mes.replaceChildren();
  pages = [tete[0].h + tete[1].h > haut + 30 ? [tete[0]] : tete]; if (pages[0].length < 2) pages.push([tete[1]]);
  ou = {}; scenes = [];
  if (B.length) {
    let pg = [], h = 0, sc = ''; pages.push(pg);
    for (let i = 0; i < B.length;) {
      let j = i; while (B[j].t !== 'r' && j + 1 < B.length && j - i < 5) j++;     // titre, didascalie et nom restent avec la réplique
      const g = B.slice(i, j + 1), hg = g.reduce((s, b) => s + b.h, 0);
      if (h && h + hg > haut) {
        scenes[pages.length - 1] = sc; pages.push(pg = []); h = 0;
        const av = B[i - 1]; if (g[0].t === 'r' && av && av.l.k === 'r' && av.l.p === g[0].l.p) { const n = nomBloc(g[0].l, true); pg.push({ t: 'n', l: g[0].l, n }); h = hs; }
      }
      if (!h) h -= g[0].mt;
      for (const b of g) { pg.push(b); if (b.t === 's') sc = b.l.x; if (b.l && b.t !== 'n') ou[b.l.i] = pages.length - 1; }
      h += hg; i = j + 1;
    }
    scenes[pages.length - 1] = sc;
  }
  if (garder && ou[garder] != null) cur = ou[garder];
  cur = clamp(norme(cur), 0, norme(pages.length - 1));
  rendre();
}

/* ── le livre ───────────────────────────────────────────── */
const norme = n => dbl ? n - (n % 2) : n;
function page(n, cote) {
  const d = el('div', { class: 'page ' + cote }); if (n < 0 || n >= pages.length) return d;
  d.append(el('div', { class: 'corps' }, pages[n].map((b, i) => { const x = b.n.cloneNode(true); if (!i && b.t !== 'titre' && b.t !== 'pers') x.style.paddingTop = '2px'; return x; })));
  if (n && pages[n][0].t !== 'pers') d.append(pages[n][0].t === 's' ? '' : el('p', { class: 'courant' }, (dbl ? cote === 'g' : n % 2) ? typo(P.titre || '') : R.vue === 'fidele' ? 'Transcription fidèle' : typo(scenes[n] || P.titre || '')), el('p', { class: 'folio' }, String(n + 1)));
  return d;
}
let F = null;
function rendre() {
  document.body.classList.remove('tourne');
  livre.replaceChildren(el('div', { id: 'ombre' }), ...(dbl ? [page(cur, 'g'), page(cur + 1, 'd')] : [page(cur, 'd')]));
  const s = livre.style, der = Math.max(1, pages.length - 1); ep = dbl ? 9 : 4; s.setProperty('--tg', Math.round(2 + ep * cur / der) + 'px'); s.setProperty('--td', Math.round(2 + ep * (1 - cur / der)) + 'px');
  $('#folio').textContent = (dbl && pages.length > 1 ? Math.min(cur + 2, pages.length) : cur + 1) + ' / ' + pages.length;
  $('#b-prec').disabled = $('#b-debut').disabled = cur === 0; $('#b-suiv').disabled = norme(pages.length - 1) === cur;
  $('#titre-haut').textContent = cur ? typo(P.titre || '') : '';
  const V = aVerifier(), surs = V.filter(x => !trou(x)).length; $('#b-doute').replaceChildren(surs ? 'À vérifier ' : 'Oubliés ', el('b', {}, String(surs || V.length))); const plus = !V.length && plusLoin(); if (plus) $('#b-doute').replaceChildren('Vérifier plus'); $('#b-doute').hidden = !V.length && !plus;
  if (R.lu && lect.on) marquer(R.lu); if (choisi) livre.querySelector(`.phr[data-i="${choisi}"]`)?.classList.add('choisi');
}
/* une feuille souple : des bandes accrochées l'une à l'autre, chacune un peu en retard sur la précédente */
function feuille(dir, cible) {
  F?.finir();
  const n = dbl ? 9 : 7, lw = W / n, f = el('div', { id: 'feuille' }), bandes = []; let parent = f;
  const recto = page(dir > 0 ? (dbl ? cur + 1 : cur) : (dbl ? cible + 1 : cible), 'd'), verso = dbl ? page(dir > 0 ? cible : cur, 'g') : page(-1, 'g');
  for (let i = 0; i < n; i++) {
    const b = el('div', { class: 'bande' }), r = el('div', { class: 'face' }), v = el('div', { class: 'face v' }), pr = recto.cloneNode(true), pv = verso.cloneNode(true);
    b.style.cssText = `width:${lw}px;left:${i ? lw : 0}px`; pr.style.left = -i * lw + 'px'; pv.style.left = -(W - (i + 1) * lw) + 'px';
    r.append(pr); v.append(pv); b.append(r, v); parent.append(b); parent = b; bandes.push(b);
  }
  livre.replaceChildren(el('div', { id: 'ombre' }), ...(dbl ? [page(dir > 0 ? cur : cible, 'g'), page(dir > 0 ? cible + 1 : cur + 1, 'd')] : [page(dir > 0 ? cible : cur, 'd')]), f);
  const moi = {
    p: dir > 0 ? 0 : 1, vif: true, dir, cible,
    poser(p) {
      this.p = p; const a = -180 * p, k = 52 * Math.sin(Math.PI * p) * dir;
      bandes.forEach((b, i) => { b.style.transform = i ? `rotateY(${k / (n - 1)}deg)` : `translateZ(1px) rotateY(${a - k / 2}deg)`; const v = a - k / 2 + k * i / (n - 1); b.style.setProperty('--o', (.2 * Math.abs(Math.sin(v * Math.PI / 180))).toFixed(3)); });
    },
    animer(vers, ms) {
      const de = this.p, t0 = performance.now(), lui = this;
      return new Promise(r => { this.res = r; (function pas() { if (!lui.vif) return r(false); const k = Math.min(1, (performance.now() - t0) / ms), e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2; lui.poser(de + (vers - de) * e); k < 1 ? requestAnimationFrame(pas) : r(true); })(); });
    },
    finir() { if (this.vif) { this.vif = false; F = null; cur = this.cible; rendre(); this.res?.(false); } },
  };
  moi.poser(moi.p); document.body.classList.add('tourne'); return F = moi;
}
async function aller(n) {
  n = clamp(norme(n), 0, norme(pages.length - 1)); F?.finir(); if (n === cur) return;
  if (calme || document.hidden) { cur = n; rendre(); sauver(); preparerPage(); return; }
  const dir = n > cur ? 1 : -1, f = feuille(dir, n);
  if (await f.animer(dir > 0 ? 1 : 0, 640) && f.vif) f.finir();
  sauver(); preparerPage();
}
const pas = () => dbl ? 2 : 1;
{ /* glisser la page du doigt */
  let g = null;
  livre.addEventListener('pointerdown', e => { if (e.button || e.target.closest('button,input')) return; g = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; });
  livre.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return; const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (!g.f) {
      if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      const dir = dx < 0 ? 1 : -1, c = clamp(cur + dir * pas(), 0, norme(pages.length - 1)); if (c === cur || calme) return g = null;
      g.f = feuille(dir, c); g.dir = dir; g.x0 = e.clientX; try { livre.setPointerCapture(e.pointerId); } catch { /* rien */ }
    }
    const k = clamp((g.dir > 0 ? -1 : 1) * (e.clientX - g.x0) / (W * (dbl ? 1.7 : 1)), 0, 1); g.k = k; g.f.poser(g.dir > 0 ? k : 1 - k);
  });
  const lacher = async e => {
    if (!g || e.pointerId !== g.id) return; const { f, dir, k = 0, t } = g; g = null; if (!f || !f.vif) return;
    livre.dataset.glisse = 1; setTimeout(() => delete livre.dataset.glisse, 60);
    const oui = k > .28 || (k > .06 && performance.now() - t < 320), but = oui ? (dir > 0 ? 1 : 0) : (dir > 0 ? 0 : 1);
    if (await f.animer(but, 160 + 420 * (oui ? 1 - k : k)) && f.vif) { if (oui) f.finir(); else { f.vif = false; F = null; rendre(); } } sauver();
  };
  livre.addEventListener('pointerup', lacher); livre.addEventListener('pointercancel', lacher);
}
function marquer(i) { livre.querySelectorAll('.lit').forEach(x => x.classList.remove('lit')); if (i) livre.querySelector(`.page>.corps>.phr[data-i="${i}"]`)?.classList.add('lit'); }
async function montrer(i) { const n = ou[i]; if (n != null && norme(n) !== cur) await aller(n); }
