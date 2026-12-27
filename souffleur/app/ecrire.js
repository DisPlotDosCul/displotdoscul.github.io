/* ── l'écriture ─────────────────────────────────────────────
   Les enregistrements attendent leur tour et s'écrivent en coulisses : on peut lire, importer ou enregistrer pendant ce temps,
   passer sur une autre appli ou éteindre l'écran. Si tout est fermé, l'écriture reprend toute seule à la réouverture. */
const dureeEnMots = s => s < 35 ? 'quelques secondes' : s < 90 ? 'une minute' : s < 3600 ? Math.round(s / 60) + ' minutes' : Math.floor(s / 3600) + ' h ' + String(Math.round(s % 3600 / 60)).padStart(2, '0');
const pourcent = p => (p * 100).toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';

/** Le téléphone endort les applis qu'on ne regarde pas, sauf celles qui jouent du son. Pendant l'écriture, une boucle inaudible (30 Hz, 300 fois plus faible qu'une voix)
    tient l'appli éveillée, et la notification de lecture montre l'avancée. */
const Fond = {
  a: null, voulu: false, cede: false,
  demarrer(geste) {
    this.voulu = true; if (geste) this.cede = false; if (Micro.flux) return; // le micro ouvert suffit, et rien ne doit s'ajouter à ce qu'il entend
    if (!this.a) { const n = 80000, x = new Int16Array(n); for (let i = 0; i < n; i++) x[i] = Math.round(104 * Math.sin(2 * Math.PI * 30 * i / 8000)); const w = new DataView(new ArrayBuffer(44)), t = (o, s) => [...s].forEach((c, i) => w.setUint8(o + i, c.charCodeAt(0))); t(0, 'RIFF'); w.setUint32(4, 36 + n * 2, true); t(8, 'WAVEfmt '); w.setUint32(16, 16, true); w.setUint16(20, 1, true); w.setUint16(22, 1, true); w.setUint32(24, 8000, true); w.setUint32(28, 16000, true); w.setUint16(32, 2, true); w.setUint16(34, 16, true); t(36, 'data'); w.setUint32(40, n * 2, true); this.a = new Audio(URL.createObjectURL(new Blob([w, x], { type: 'audio/wav' }))); this.a.loop = true; this.a.onpause = () => { if (this.voulu) this.cede = true; }; /* une autre appli joue de la musique : on lui laisse la place */ }
    this.a.play().catch(() => 0); const m = navigator.mediaSession; if (m) for (const [q, f] of [['pause', () => Plumes.suspendre()], ['play', () => Plumes.reprendre()], ['stop', () => Plumes.suspendre()]]) try { m.setActionHandler(q, f); } catch { /* inconnu ici */ }
  },
  /** la notification du téléphone : le titre, et une barre qui avance */
  dire(titre, sous, part, reste) { const m = navigator.mediaSession; if (!m || !this.voulu || lect.on) return; try { m.metadata = new MediaMetadata({ title: titre, artist: sous, album: 'Le Souffleur', artwork: [{ src: 'icone-512.png', sizes: '512x512', type: 'image/png' }] }); if (part > 0 && part < 1 && reste) { const d = reste / (1 - part); m.setPositionState({ duration: d, position: d * part, playbackRate: 1 }); } else m.setPositionState(); } catch { /* sans gravité */ } },
  arreter() { this.voulu = false; this.a?.pause(); },
};
/* sans geste, le navigateur peut refuser la boucle : le premier toucher la lance */
for (const e of ['pointerdown', 'visibilitychange']) document.addEventListener(e, () => { if (Fond.voulu && !Fond.cede && !document.hidden && (Fond.a?.paused ?? true)) Fond.demarrer(); }, { capture: true, passive: true });

const Plumes = {
  f: null, dit: '', detail: '', part: 0, phase: 0, t: 0, reste: null, fil: [], vus: [], ou: {}, pauseDemandee: false, eveil: null,
  attente() { return Bibli.L.filter(f => f.etat === 'attente' || f.etat === 'ecriture').sort((a, b) => (a.rang || 0) - (b.rang || 0)); },
  /** une pièce de plus à écrire ; geste de la personne, donc le bon moment pour lancer la boucle */
  async confier(f, seule) { f.rang = Math.max(0, ...Bibli.L.map(x => x.rang || 0)) + 1; f.etat = 'attente'; delete f.essais; Fond.demarrer(!seule); await Bibli.garder();
    // sans isolation, le navigateur n'accorde qu'un seul cœur : on recharge une fois, et l'écriture commence toute seule après
    if (!crossOriginIsolated && navigator.serviceWorker?.controller && !Micro.actif && !this.f && !sessionStorage.getItem('isole')) { sessionStorage.setItem('isole', '1'); return location.reload(); }
    if (seule) { this.tourner(); return Bibli.montrer(); } if (this.f && this.f.id !== f.id) { allerVue('accueil'); return mot(`« ${f.titre} » s’écrira juste après.`); } this.tourner(); allerVue('ecriture'); },
  /** écrit tout ce qui attend, une pièce après l'autre ; un seul onglet à la fois */
  async tourner() {
    if (this.f || !coffre.ouvert) return; if (!this.attente().length) return this.repos(); if (this.verrou) return;
    this.verrou = true; const faire = async () => { let f; while (f = this.attente()[0]) if (await this.ecrire(f) === 'stop') break; };
    try { if (navigator.locks) await navigator.locks.request('souffleur-ecriture', { ifAvailable: true }, async l => { if (l) await faire(); else mot('L’écriture continue dans l’autre fenêtre.'); }); else await faire(); } finally { this.verrou = false; this.repos(); }
  },
  repos() { this.eveil?.(); this.eveil = null; if (!Arrivages.f) Fond.arreter(); this.montrer(); },
  suspendre() { if (!this.f) return; this.pauseDemandee = true; Oreille.tuer('arrêt'); },
  async reprendre() { const f = this.derniere && Bibli.fiche(this.derniere); if (f && f.etat === 'son') return this.confier(f); },
  async ecrire(f) {
    Object.assign(this, { f, dit: 'Je me prépare', detail: '', part: f.part || 0, phase: 0, t: 0, reste: null, fil: [], vus: [], ou: {}, niv: null, pauseDemandee: false, derniere: f.id }); this.eveil ||= garderEveille(); f.etat = 'ecriture'; f.essais = (f.essais || 0) + 1; await Bibli.garder(); this.montrer(true);
    const poser = o => { Object.assign(this, o); this.montrer(); }, p1 = f.part || 0; let t1 = performance.now();
    try {
      if (f.essais > 3) { f.essais = 0; throw Error('memoire'); } // elle s'est arrêtée trois fois sans avancer : on n'insiste pas
      coffre.sortir('n/' + f.id).then(s => { if (this.f === f && s) { this.niv = s.niv; this.montrer(); } }).catch(() => 0);
      const la = await Oreille.presents(), dico = f.langues.includes('es') && !la.dico, tot = POIDS.oreille; let dicoVu = !dico;
      if (!la.oreille) { poser({ dit: 'J’installe mes oreilles' }); await Oreille.installer(['oreille'], p => poser({ barre: p, detail: `${Math.round(p * tot)} Mo sur ${tot}` })); poser({ barre: null, detail: '' }); }
      if (f.grande && !grandOrdi()) delete f.grande; if (f.grande && !la.grande) { const t = POIDS.grande; poser({ dit: 'J’installe la grande oreille' }); await Oreille.installer(['grande'], p => poser({ barre: p, detail: `${Math.round(p * t)} Mo sur ${t}` })); poser({ barre: null, detail: '' }); }
      const r = await Copiste.ecrire(f, f.langues, m => {
        if (m.reveil) return poser({ dit: 'Je me prépare', detail: '' }); if (m.accord) return poser({ dit: 'Je cherche ma vitesse', detail: 'Une seule fois sur cet appareil' }); if (m.allege != null) return poser({ dit: 'J’allège mes oreilles', detail: 'Une seule fois, pour aller plus vite', barre: m.allege });
        if (m.range) { delete f.essais; Bibli.maj(f, { part: m.part }); return; } const o = { barre: null, part: Math.max(this.part, m.part || 0), reste: Copiste.reste() }; if (m.pret) { t1 = performance.now(); o.dit = 'J’écoute'; o.detail = ''; if (!dicoVu) { dicoVu = true; TRAD.navigateur('es').then(t => t || Oreille.installer(['dico'], () => 0)).catch(() => 0); } } /* le dictionnaire s'installe pendant l'écriture */ if (m.phase) { o.phase = m.phase; if (m.phase !== this.phase) this.vus = []; } if (m.t != null) o.t = m.t;
        if (m.echo) { this.fil = this.fil.filter(x => x.echo).slice(-5); this.fil.push({ echo: 1, x: m.echo }); } if (m.l) { this.fil = this.fil.filter(x => !x.echo); for (const l of m.l) this.entendre(l); }
        if (o.phase === 1) o.dit = 'Je fais connaissance avec les voix'; else if (o.phase === 2) o.dit = 'J’écris'; poser(o);
      });
      poser({ dit: 'Je relie le livre', reste: null }); if (p1 < .02) reglages.garder({ allure: Math.round((performance.now() - t1) / 10 / f.duree) / 100 });
      const q = inscrits(f) && !f.refaire ? await Soiree.identifier(f, r) : null; Oreille.tuer('fini'); await this.relier(f, r, q); return 'fait';
    } catch (x) {
      Oreille.tuer('arrêt'); if (x.message !== 'arrêt') console.error(x); const encore = Bibli.fiche(f.id); if (encore) await Bibli.maj(f, { etat: f.refaire && x.message !== 'arrêt' ? 'pret' : 'son', essais: 0 }); if (f.refaire && x.message !== 'arrêt') delete encore.refaire; const regarde = vueActuelle === 'ecriture'; this.f = null; if (regarde) allerVue('accueil'); else Bibli.montrer(); if (!encore) return 'fait'; if (x.message === 'arrêt') { mot(this.pauseDemandee ? 'En pause. Elle reprendra là où elle s’est arrêtée.' : 'En pause.'); return this.pauseDemandee ? 'stop' : 'fait'; }
      Fond.dire(`« ${f.titre} » s’est arrêtée`, 'Ouvre l’appli pour la relancer', 0); mot(ERREURS[x.message] || 'Cet appareil n’a pas assez de mémoire pour écrire. Ferme les autres applis et réessaie, ou envoie l’enregistrement sur un ordinateur : menu ⋯ de la pièce.', 12000); return x.message === 'reseau' || x.message === 'place' ? 'stop' : 'fait';
    } finally { if (this.f === f) this.f = null; this.montrer(); }
  },
  /** la pièce est écrite. S'il faut demander quelque chose à quelqu'un et que personne ne regarde, elle attend sur l'étagère. */
  async relier(f, r, q) {
    const regarde = vueActuelle === 'ecriture' && !document.hidden; if (q?.sans?.length && !regarde) { await coffre.garder('e/' + f.id, { v: 2, fini: { r, q } }); await Bibli.maj(f, { etat: 'question', part: 1 }); Fond.dire(`« ${f.titre} » est presque prête`, 'Une question avant de la lire', 0); if (!document.hidden) mot(`« ${f.titre} » : une question t’attend.`, 8000); return Bibli.montrer(); }
    const p = q ? await Soiree.assembler(f, r, q) : await assembler(f, r); if (p === 'attend') { await coffre.garder('e/' + f.id, { v: 2, fini: { r, q } }); await Bibli.maj(f, { etat: 'question', part: 1 }); this.f = null; if (vueActuelle === 'ecriture') allerVue('accueil'); mot('Rien n’est effacé. La question t’attend sur la pièce.', 7000); return Bibli.montrer(); } if (!p) { await Bibli.maj(f, { etat: 'son' }); this.f = null; if (vueActuelle === 'ecriture') allerVue('accueil'); return Bibli.montrer(); }
    p.langues = f.langues; p.moteur = MOTEUR; if (f.grande) p.grande = 1; delete f.grande; if (f.refaire) { const suite = await finirReecriture(f, p); Object.assign(p, suite); for (const k in p) if (!(k in suite)) delete p[k]; if (r.modeles && f.ancres) await coffre.garder('m/' + f.id, Object.fromEntries(f.ancres.K.map((k, i) => [k, r.modeles[i]]))); for (const k of ['refaire', 'ancres']) delete f[k]; } else { p.titre = f.titre; p.neuve = 1; } p.id = f.id; const refaite = p.dernier; delete p.dernier; if (p.voix) await coffre.garder('v/' + f.id, r.prises.map((x, i) => ({ a: x.a, b: x.b, d: x.d, e: p.soiree && !p.voix[i] ? null : x.e }))); await coffre.garder('p/' + f.id, p); await coffre.oter('e/' + f.id); f.etat = 'pret'; for (const k of ['part', 'rang', 'essais']) delete f[k]; await Bibli.noter(p); setTimeout(() => Voute.ranger(), 3000);
    this.f = null; Fond.dire(`« ${f.titre} » est écrite`, 'Ouvre l’appli pour la lire', 0); if (regarde && vueActuelle === 'ecriture' || refaite && P.id === f.id && vueActuelle === 'livre') await ouvrirPiece(f.id); else Bibli.montrer(); if (refaite && P.id === f.id) tons().then(n => { if (n) { misenpage(R0()); sauver(); } }).catch(console.warn); if (refaite) mot(`« ${f.titre} » est réécrite : ${refaite.changees} ${refaite.changees > 1 ? 'répliques changées' : 'réplique changée'}${refaite.gardees ? `, ${refaite.gardees} ${refaite.gardees > 1 ? 'gardées comme tu les avais laissées' : 'gardée comme tu l’avais laissée'}` : ''}.`, 14000, ['Version d’avant', () => revenir(f)]); else if (!regarde) mot(`« ${f.titre} » est écrite.`, 8000);
  },
  /** la question restée sur l'étagère */
  async repondre(f) { const e = await coffre.sortir('e/' + f.id); if (!e?.fini) { await Bibli.maj(f, { etat: 'son' }); return Bibli.montrer(); } allerVue('ecriture'); await this.relier(f, e.fini.r, e.fini.q); },
  /** une phrase de plus, pour la page et pour le ruban */
  entendre(l) { if (!l.x) return; if (l.m) { if (!this.fil.at(-1)?.chanson) this.fil.push({ chanson: 1 }); } else { const v = this.ou[l.v] ||= { n: 0, c: Object.keys(this.ou).length }; v.n++; this.vus.push([l.a, l.b, v.c]); this.fil.push({ c: v.c, x: l.x, l: l.l }); } this.fil = this.fil.slice(-9); },
  sous() { return this.part ? pourcent(this.part) + (this.reste ? `, encore ${dureeEnMots(this.reste)}` : '') : this.dit.toLowerCase(); },

  /* ce que l'on voit : la page qui se remplit, le ruban du son qui s'allume, la carte sur l'étagère, un filet en haut de l'écran, la notification */
  dernier: 0,
  montrer(neuf) {
    const f = this.f, filet = $('#filet'); filet.hidden = !f || vueActuelle === 'ecriture'; if (f) filet.firstChild.style.width = (this.barre ?? this.part) * 100 + '%'; document.title = f && this.part ? `${Math.round(this.part * 100)} % Le Souffleur` : 'Le Souffleur'; if (!f) return neuf || Bibli.montrer();
    const t = Date.now(); if (neuf || t - this.dernier > 1500) { this.dernier = t; Fond.dire(`J’écris « ${f.titre} »`, this.sous(), this.part, this.reste); const c = $(`#etagere [data-id="${f.id}"]`); if (c?.querySelector('.avance')) { c.querySelector('.avance i').style.width = this.part * 100 + '%'; c.querySelector('small').textContent = this.sous(); } }
    if (vueActuelle !== 'ecriture') return; const E = $('#ecriture'), d = (s, x) => { const n = E.querySelector(s); if (n.textContent !== x) n.textContent = x; }; d('h2', f.titre); d('.etat', this.dit); d('.combien-fait', this.barre != null ? Math.round(this.barre * 100) + ' %' : this.part ? pourcent(this.part) : ''); d('.reste', this.detail || (this.reste ? 'encore ' + dureeEnMots(this.reste) : this.part ? 'je mesure ma vitesse' : ''));
    const z = E.querySelector('.fil'), cle = x => [x.x, x.c, x.echo].join('|'), la = [...z.children].map(n => n.dataset.k), muet = inscrits(f) && f.mode !== 'impro';
    if (la.join('¦') !== this.fil.map(cle).join('¦')) { for (const n of [...z.children]) if (!this.fil.some(x => cle(x) === n.dataset.k)) n.remove(); const deja = new Set([...z.children].map(n => n.dataset.k)); for (const x of this.fil) if (!deja.has(cle(x))) z.append(this.ligne(x, muet, cle(x))); }
    Ruban.voir();
  },
  /* pendant une soirée, on voit que ça s'écrit, jamais ce qui a été dit : quelqu'un garde peut-être ses mots */
  ligne(x, muet, k) { const barres = () => Array.from({ length: Math.min(14, Math.ceil(x.x.length / 9)) }, (_, i) => el('i', { style: `width:${28 + (x.x.length * 7 + i * 31) % 46}px` })); return x.chanson ? el('p', { class: 'chanson', 'data-k': k }, 'une chanson') : x.echo ? el('p', { class: 'echo' + (muet ? ' muette' : ''), 'data-k': k }, muet ? barres() : typo(x.x, langue(x.x).l)) : muet ? el('p', { c: x.c % 10, class: 'muette', 'data-k': k }, barres()) : el('p', { c: x.c % 10, 'data-k': k }, el('b', {}, LETTRES[x.c] || '?'), typo(x.x, x.l)); },
};
/** Le ruban : tout l'enregistrement d'un bout à l'autre. Il s'éclaire au premier passage, puis prend la couleur de chaque voix au second ;
    la lampe montre l'endroit écouté, et respire tant que l'écriture vit. */
const Ruban = {
  r: 0, x: 0, av: 0,
  voir() { if (!this.r) this.r = requestAnimationFrame(t => this.dessiner(t)); },
  dessiner(t) {
    this.r = 0; const c = $('#ruban'), Q = Plumes; if (vueActuelle !== 'ecriture' || !Q.f || document.hidden) return; if (t - this.av < 45) return this.voir(); this.av = t; // vingt images par seconde suffisent : le téléphone a mieux à faire
    const d = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight, g = c.getContext('2d'); if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h);
    const D = Q.f.duree || 1, pas = 5, n = Math.floor(w / pas), m = h / 2, ici = Q.t / D * w; this.x = Math.abs(ici - this.x) > w / 2 ? ici : this.x + (ici - this.x) * (calme ? 1 : .2);
    if (this.de !== Q.niv || this.n !== n) { this.de = Q.niv; this.n = n; this.H = Float32Array.from({ length: n }, () => .12); if (Q.niv) { const k = Q.niv.length / n, B = []; for (let i = 0; i < n; i++) { let s = -120; for (let j = Math.floor(i * k); j < (i + 1) * k; j++) if (Q.niv[j] > s) s = Q.niv[j]; B.push(s); } const T = [...B].sort((a, b) => a - b), a = T[Math.floor(n * .05)], b = T[Math.floor(n * .97)]; this.H = Float32Array.from(B, v => clamp((v - a) / Math.max(6, b - a), .1, 1)); } }
    const s = getComputedStyle(c), C = i => s.getPropertyValue('--v' + i % 10) || '#ffe3a3', col = new Array(n).fill(-1); for (const [a, b, v] of Q.vus) for (let i = Math.floor(a / D * n); i <= Math.min(n - 1, Math.floor(b / D * n)); i++) col[i] = v;
    for (let i = 0; i < n; i++) { const x = i * pas, fait = x <= this.x, k = this.H[i], pres = calme ? 0 : Math.max(0, 1 - Math.abs(x - this.x) / 26), y = Math.max(2, k * (m - 5) * (1 + .3 * pres * Math.sin(t / 130 + i))); g.globalAlpha = Q.phase === 2 ? fait ? 1 : .42 : fait ? .8 : .24; g.fillStyle = Q.phase === 2 && fait && col[i] >= 0 ? C(col[i]) : '#ffe3a3'; if (Q.phase === 2 && fait && col[i] < 0) g.globalAlpha = .3; g.beginPath(); g.roundRect(x, m - y, 3, 2 * y, 1.5); g.fill(); }
    const r = 15 + (calme ? 0 : 4 * Math.sin(t / 480)), L = g.createRadialGradient(this.x, m, 0, this.x, m, r * 1.7); L.addColorStop(0, 'rgb(255 246 220 / .95)'); L.addColorStop(.28, 'rgb(255 217 140 / .7)'); L.addColorStop(1, 'rgb(255 217 140 / 0)'); g.globalAlpha = 1; g.fillStyle = L; g.fillRect(this.x - 30, 0, 60, h); if (!calme) this.voir(); else setTimeout(() => this.voir(), 1000);
  },
};
document.addEventListener('visibilitychange', () => { if (!document.hidden) return Plumes.montrer(); const f = Plumes.f || Arrivages.f; if (f) { delete f.essais; delete f.chutes; Bibli.garder(); } /* si le téléphone ferme l'appli pendant qu'on fait autre chose, ce n'est pas elle qui a échoué */ });

/** ce qu'on sait déjà de l'enregistrement : la langue, les présents, les noms. Rien n'est obligatoire. */
async function preparer(f) {
  if (!await coffreOuvert()) return; if (Plumes.f?.id === f.id) return allerVue('ecriture'); if (f.etat === 'question') return Plumes.repondre(f);
  let L = f.langues || reglages.lire().langues || ['fr', 'es']; const la = await Oreille.presents().catch(() => ({})), carnet = await Carnet.lire(), v = reglages.lire().allure, dico = () => L.includes('es') && !('Translator' in self) && !la.dico, poids = () => (la.oreille ? 0 : POIDS.oreille) + (dico() ? POIDS.dico : 0); f.presents ||= [];
  const dit = el('p', { class: 'dit' }), rangs = el('div', {}), voir = () => {
    rangs.replaceChildren(el('div', { class: 'phrase-langue' }, el('label', { for: 'langue-surtout' }, 'On parle surtout'), el('select', { class: 'champ', id: 'langue-surtout', onchange: e => { L = [e.target.value, ...L.filter(x => x !== e.target.value)]; voir(); } }, Object.entries(LANGUES).map(([k, t]) => el('option', { value: k, selected: k === L[0] }, t.toLowerCase())))), el('p', { class: 'etq' }, 'Et par moments'), el('div', { class: 'puces-langues', role: 'group', 'aria-label': 'Autres langues' }, Object.entries(LANGUES).filter(([k]) => k !== L[0]).map(([k, t]) => el('button', { class: 'puce', 'aria-pressed': String(L.includes(k)), onclick: () => { L = L.includes(k) ? L.filter(x => x !== k) : [...L, k]; voir(); } }, t))));
    dit.textContent = poids() ? `La première fois, l’appli installe ses oreilles : ${poids()} Mo, en Wi-Fi. Ensuite, tout se passe sur cet appareil, même sans internet.` : (v && f.duree ? `Environ ${dureeEnMots(v * f.duree)} sur cet appareil. ` : '') + 'Tu peux faire autre chose pendant ce temps.';
  }; voir();
  const mots = el('input', { class: 'champ', id: 'mots-connus', value: carnet.mots.slice(0, 40).join(', '), placeholder: 'Prénoms, lieux, surnoms…', autocomplete: 'off', autocapitalize: 'words' }), noter = () => { const M = mots.value.split(/[,;]/).map(m => m.trim()).filter(Boolean); carnet.mots = [...new Set([...M, ...carnet.mots.slice(40)])]; Carnet.garder(); reglages.garder({ langues: L }); f.langues = L; Bibli.garder(); };
  if (grandOrdi() && f.grande === undefined && la.grande) f.grande = 1; const ecoute = grandOrdi() ? el('div', { class: 'puces egales' }, puces('Écoute', [[0, 'Normale'], [1, 'Approfondie']], f.grande ? 1 : 0, v => { if (v) f.grande = 1; else f.grande = 0; direEcoute(); })) : null, quoiEcoute = el('p', { class: 'dit' }), direEcoute = () => { quoiEcoute.textContent = f.grande ? `Un peu moins d’erreurs, nettement plus lent.${la.grande ? '' : ` À installer une fois : ${(POIDS.grande / 1000).toFixed(1).replace('.', ',')} Go.`}` : ''; quoiEcoute.hidden = !f.grande; }; direEcoute();
  const compte = inscrits(f) ? null : nombres(f.combien || (f.presents.length > 1 ? f.presents.length : 0), n => { f.combien = n || undefined; Bibli.garder(); }, true), musique = el('div', { class: 'puces egales' }, puces('De la musique', [[0, 'Non'], [1, 'Oui'], [undefined, 'Je ne sais pas']], f.musique, v => { f.musique = v; Bibli.garder(); }));
  const presents = el('div', { class: 'choix-tetes' }), voirGens = () => presents.replaceChildren(...carnet.gens.map(g => el('button', { class: 'convive', 'aria-pressed': String(f.presents.includes(g.id)), onclick: () => { f.presents = f.presents.includes(g.id) ? f.presents.filter(x => x !== g.id) : [...f.presents, g.id]; voirGens(); } }, medaillon({ n: g.nom, c: g.c, tete: g.tete }, 52), el('span', {}, g.nom))), el('button', { class: 'convive ajout', onclick: () => { noter(); presenter(f); } }, el('i', {}, ic('plus', 26)), el('span', {}, 'Présenter une voix'))); voirGens();
  volet('Écrire la pièce', [compte ? el('p', { class: 'etq' }, 'Vous étiez combien ?') : null, compte, el('p', { class: 'etq' }, 'Il y avait de la musique ?'), musique, rangs, inscrits(f) ? null : el('p', { class: 'etq' }, 'Qui entend-on ? (si tu le sais)'), inscrits(f) ? null : presents, el('div', { class: 'etq' }, el('label', { for: 'mots-connus' }, 'Des noms qu’on y prononce')), mots, ecoute ? el('p', { class: 'etq' }, 'Écoute') : null, ecoute, quoiEcoute, dit, el('div', { class: 'pied' }, el('button', { class: 'puce', onclick: () => { noter(); fermer(); } }, 'Plus tard'), el('button', { class: 'principal', onclick: () => { noter(); for (const l of L) if (l !== 'fr') TRAD.navigateur(l); fermer(); Voute.avant(() => { if (f.etat === 'arrive') { f.ecrire = 1; Bibli.garder(); Bibli.montrer(); mot('Dès qu’il est ouvert, je l’écris.'); } else Plumes.confier(f); }); } }, f.part ? 'Continuer' : 'Écrire'))]);
}
/** quelqu'un est là : il dit quatre phrases, et l'appli reconnaîtra sa voix et sa façon de parler dans l'enregistrement */
function presenter(f) {
  const g = { id: id(), nom: '', c: 0, tete: null }; let accepte = false; const retour = () => preparer(f), b = el('button', { class: 'principal', disabled: true, onclick: () => { g.nom = c.value.trim(); Soiree.voix(g, async () => { const d = await Carnet.lire(), pris = d.gens.map(x => x.c); g.c = [0, 1, 4, 3, 2, 5, 6, 8, 9, 7].find(x => !pris.includes(x)) ?? d.gens.length % 10; const i = d.gens.findIndex(x => x.nom === g.nom); if (i >= 0) { g.id = d.gens[i].id; d.gens[i] = { ...d.gens[i], ...g, e: null, lue: 0 }; } else d.gens.push(g); await Carnet.garder(); f.presents = [...new Set([...(f.presents || []), g.id])]; await Bibli.garder(); Micro.fermer(); preparer(f); }, () => { Micro.fermer(); presenter(f); }, () => { if (!Micro.actif) Micro.fermer(); }); } }, 'Suivant'), voir = () => b.disabled = !c.value.trim() || !accepte, c = el('input', { class: 'champ grand', maxlength: 20, placeholder: 'Ton prénom', autocomplete: 'off', autocapitalize: 'words', 'aria-label': 'Ton prénom', oninput: voir });
  if (Micro.actif) return mot('Termine d’abord l’enregistrement en cours.'); volet('Présenter une voix', [c, el('label', { class: 'accord' }, el('input', { type: 'checkbox', id: 'accord-voix', onchange: e => { accepte = e.target.checked; voir(); } }), el('span', {}, 'J’accepte que ma voix soit gardée dans ce téléphone, pour me reconnaître')), el('div', { class: 'pied' }, b)], { retour }); c.focus();
}
/** pièce ordinaire : les voix sont numérotées, corrigées par leurs empreintes, et les murmures signalés */
async function assembler(f, r) {
  const connus = await Carnet.reconnaitre(r, f).catch(x => (console.warn(x), {})), S2 = [...r.lignes, ...r.murmures.filter(m => m.b - m.a > .5)], c = composer(S2, s => { const v = s.k >= 0 && r.qui[s.k] != null ? r.qui[s.k] : r.voix?.[s.v] ?? s.v; return s.m || v === -2 ? MUS : v; }, v => { const g = r.modeles ? null : connus[v]; return g ? { n: g.nom, c: g.c, ...(g.tete ? { tete: g.tete } : {}), ...(g.v ? { v: g.v, h: g.h, d: g.d, t: g.t, sien: 1 } : {}) } : null; }, r.bruits, s => s.k >= 0 && r.source ? r.source[s.k] : s.v); if (!c.l.some(l => l.k === 'r')) { mot('Je n’ai entendu personne parler dans cet enregistrement.', 7000); return null; } return { v: 1, titre: f.titre, note: '', qui: c.qui, l: c.l, proches: r.proches.map(([a, b]) => [c.noms[a], c.noms[b]]).filter(([a, b]) => a && b), voix: r.qui.map((v, i) => !r.prises[i].m && c.noms[v] || null), src: r.source, liens: r.liens, ...(f.combien ? { combien: f.combien } : {}), ...(r.modeles && f.ancres ? { meme: Object.fromEntries(f.ancres.K.map((k, i) => [c.noms[i], k]).filter(x => x[0])) } : {}) };
}
