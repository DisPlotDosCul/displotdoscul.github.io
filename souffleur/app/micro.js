/* ── le micro ───────────────────────────────────────────────
   Réglé pour l'écoute, pas pour le téléphone : aucun effet qui efface les voix lointaines. Le son est chiffré toutes les 10 secondes. */
const Micro = {
  flux: null, ctx: null, noeud: null, rang: null, fiche: null, id: null, etat: 'ferme', gens: null, t0: 0, niv: [], preneur: null, dernier: 0, pics: 0, eveil: null, nuitT: 0,
  get actif() { return this.etat === 'enregistre' || this.etat === 'pause'; },
  async ouvrir() {
    if (this.flux) return true; try { this.flux = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }); } catch (x) { mot(x.name === 'NotFoundError' ? 'Je ne trouve pas de micro.' : 'Le micro est bloqué. Autorise-le dans les réglages du site, puis réessaie.', 7000); return false; }
    try { this.ctx = new AudioContext({ sampleRate: SR, latencyHint: 'playback' }); this.ctx.createMediaStreamSource(this.flux); } catch { this.ctx?.close(); this.ctx = new AudioContext({ latencyHint: 'playback' }); }
    await this.ctx.audioWorklet.addModule('ateliers/micro-worklet.js'); const s = this.ctx.createMediaStreamSource(this.flux); this.noeud = new AudioWorkletNode(this.ctx, 'micro', { numberOfOutputs: 1 }); const muet = this.ctx.createGain(); muet.gain.value = 0; s.connect(this.noeud).connect(muet).connect(this.ctx.destination); await this.ctx.resume();
    this.noeud.port.onmessage = e => this.recevoir(e.data); this.flux.getAudioTracks()[0].addEventListener('ended', () => { if (this.actif) { mot('Le micro s’est coupé. Tout ce qui précède est gardé.', 9000); this.terminer(); } else this.fermer(); }); this.eveil ||= garderEveille(); if (Fond.voulu) Fond.a?.pause(); return true;
  },
  fermer() { this.flux?.getTracks().forEach(t => t.stop()); this.ctx?.close().catch(() => 0); this.eveil?.(); clearTimeout(this.nuitT); Object.assign(this, { flux: null, ctx: null, noeud: null, eveil: null, niv: [], preneur: null, pics: 0 }); document.body.classList.remove('nuit'); this.temoin(); if (Fond.voulu) Fond.demarrer(true); },
  /** 100 ms de son */
  recevoir(x) {
    let s = 0, p = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); s += v * v; if (v > p) p = v; } const db = 10 * Math.log10(s / x.length + 1e-10); this.niv.push(db); if (this.niv.length > 60) this.niv.shift(); this.pics = p > .985 ? 12 : Math.max(0, this.pics - 1);
    if (this.preneur) this.preneur(x, db); else if (this.etat === 'enregistre') { this.rang.ajouter(x); if (Date.now() - this.dernier > 900) { this.dernier = Date.now(); $('#micro .temps').textContent = mmss(this.rang.n / SR); $('#nuit time').textContent = $('#temoin time').textContent = mmss(this.rang.n / SR); } }
    if (vueActuelle === 'micro') this.afficher(db);
  },
  /** ce que l'appli entend, dit simplement */
  avis() { const t = [...this.niv].sort((a, b) => a - b); if (t.length < 15) return ['', '']; const bas = t[Math.floor(t.length * .1)], haut = t[Math.floor(t.length * .9)]; if (this.pics) return ['fort', 'Trop fort. Éloigne un peu le téléphone.']; if (haut - bas < 7) return ['', this.etat === 'essai' ? 'Dis quelque chose, d’où tu es assis.' : '']; if (haut < -52) return ['loin', 'Un peu loin. Rapproche-le du milieu.']; if (haut - bas < 13) return ['loin', 'Il y a du bruit autour. Parlez assez près.']; return ['bien', 'Parfait, je vous entends bien.']; },
  afficher(db) { const k = clamp((db + 62) / 50, 0, 1), m = $('#micro'); m.style.setProperty('--k', k.toFixed(2)); const [c, t] = this.avis(); if (m.dataset.avis !== c) m.dataset.avis = c; const d = m.querySelector('.avis'); if (d.textContent !== t) d.textContent = t; },
  /** la mise en place : on essaie le micro avant de commencer */
  async preparer(fiche = null) {
    if (this.actif) return allerVue('micro'); if (!await coffreOuvert()) return; if (!await this.ouvrir()) return; this.fiche = fiche; this.etat = 'essai'; $('#micro .temps').textContent = ''; this.boutons(); allerVue('micro');
  },
  boutons() {
    const b = $('#micro .actions'), e = this.etat; $('#micro h2').textContent = this.fiche?.titre || ''; $('#micro').dataset.etat = e; $('#micro .conseils').hidden = e !== 'essai';
    b.replaceChildren(...(e === 'essai' ? [el('button', { class: 'principal', onclick: () => this.commencer() }, 'Commencer')] : [this.fiche && inscrits(this.fiche) === 'soiree' ? el('button', { class: 'puce claire', onclick: () => Soiree.retardataire() }, ic('plus', 22), 'Quelqu’un arrive') : null, el('button', { class: 'puce claire', onclick: () => this.pause() }, ic(e === 'pause' ? 'lire' : 'pause', 22), e === 'pause' ? 'Reprendre' : 'Pause'), el('button', { class: 'puce claire', onclick: () => demander('C’est fini ?', 'L’enregistrement s’arrête et se range sur cet appareil.', 'Terminer', () => this.terminer(), { non: 'Continuer' }) }, ic('stop', 22), 'Terminer')].filter(Boolean)));
    $('#micro .convives-micro').replaceChildren(...(this.fiche && inscrits(this.fiche) ? Soiree.gens.map(g => medaillon({ n: g.nom, c: g.c, tete: g.tete }, 40)) : []));
  },
  async commencer() {
    await signalPret; const f = this.fiche ||= await Bibli.creer({ titre: 'Enregistrement du ' + dateCourte(new Date()) }); f.etat = 'enCours'; f.date = Date.now(); await Bibli.garder(); this.id = f.id; this.rang = new Rangeur(this.id); this.etat = 'enregistre'; this.boutons(); $('#micro .temps').textContent = '0:00'; this.bientotNuit();
  },
  pause() { this.etat = this.etat === 'pause' ? 'enregistre' : 'pause'; this.boutons(); },
  async terminer() {
    if (!this.rang) return; const f = this.fiche, g = this.rang; this.etat = 'ferme'; this.rang = null; this.fermer(); mot('Je range l’enregistrement…', 60000);
    try { const { duree } = await g.finir(); await Bibli.maj(f, { duree, etat: 'son' }); $('#mot').hidden = true; } catch (x) { console.error(x); mot('Plus de place : la fin manque, le début est gardé.', 8000); } this.id = null; this.fiche = null; allerVue('accueil'); if (f.duree < 2) return mot('C’était trop court pour écrire une pièce.'); preparer(f);
  },
  quitter() { if (this.actif) return; this.etat = 'ferme'; this.fermer(); },
  /** partout dans l'appli, on voit que ça enregistre, et on y revient d'un doigt */
  temoin() { const t = $('#temoin'); t.hidden = !this.actif || vueActuelle === 'micro'; if (!t.hidden) { t.dataset.etat = this.etat; t.querySelector('span').textContent = this.etat === 'pause' ? 'En pause' : 'J’enregistre'; t.querySelector('time').textContent = mmss((this.rang?.n || 0) / SR); } },
  /* l'écran devient noir : on oublie le téléphone, et la batterie tient la soirée */
  bientotNuit() { clearTimeout(this.nuitT); this.nuitT = setTimeout(() => { if (this.actif && vueActuelle === 'micro' && $('#volet').hidden) document.body.classList.add('nuit'); else if (this.actif) this.bientotNuit(); }, 20000); },
  reveiller() { document.body.classList.remove('nuit'); if (this.actif) this.bientotNuit(); },
};
