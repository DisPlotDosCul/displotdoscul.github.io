/* ── le micro ───────────────────────────────────────────────
   Réglé pour l'écoute, pas pour le téléphone : aucun effet qui efface les voix lointaines. Le son est chiffré toutes les 10 secondes. */
const Micro = {
  flux: null, ctx: null, noeud: null, rang: null, fiche: null, id: null, etat: 'ferme', gens: null, t0: 0, niv: [], preneur: null, veille: null, dernier: 0, pics: 0, eveil: null, nuitT: 0,
  get actif() { return this.etat === 'enregistre' || this.etat === 'pause'; },
  async ouvrir(simple = false) {
    if (this.flux) return true; const essais = [{ echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }, true]; if (simple) essais.shift(); let raison = null;
    for (const audio of essais) { try { this.flux = await navigator.mediaDevices.getUserMedia({ audio }); break; } catch (x) { raison = x; if (/NotAllowed|Security/.test(x.name)) break; } } if (!this.flux) { console.warn('micro :', raison); this.refus(raison); return false; }
    try { this.ctx = new AudioContext({ sampleRate: SR, latencyHint: 'playback' }); this.ctx.createMediaStreamSource(this.flux); } catch { this.ctx?.close(); this.ctx = new AudioContext({ latencyHint: 'playback' }); }
    await this.ctx.audioWorklet.addModule('ateliers/micro-worklet.js'); const s = this.ctx.createMediaStreamSource(this.flux); this.noeud = new AudioWorkletNode(this.ctx, 'micro', { numberOfOutputs: 1 }); const muet = this.ctx.createGain(); muet.gain.value = 0; s.connect(this.noeud).connect(muet).connect(this.ctx.destination); await Promise.race([this.ctx.resume(), dodo(1500)]);
    this.veille = new Veilleur(); const flux = this.flux; this.noeud.port.onmessage = e => this.recevoir(e.data); flux.getAudioTracks()[0].addEventListener('ended', () => { if (this.flux !== flux) return; if (this.actif) { mot('Le micro s’est coupé. Tout ce qui précède est gardé.', 9000); this.terminer(); } else this.fermer(); }); this.eveil ||= garderEveille(); if (Fond.voulu) Fond.a?.pause(); return true;
  },
  /** le micro ne donne que du vide : on le redemande avec les réglages ordinaires du téléphone */
  async changer() { const p = this.preneur; this.flux?.getTracks().forEach(t => t.stop()); this.ctx?.close().catch(() => 0); Object.assign(this, { flux: null, ctx: null, noeud: null }); const ok = await this.ouvrir(true); this.preneur = p; return ok; },
  /** pas de micro : on dit pourquoi, et quoi faire */
  refus(x) {
    const n = x?.name || ''; if (Maison.ailleurs) return Maison.expliquer('Le micro ne s’ouvre pas ici');
    volet(n === 'NotFoundError' ? 'Je ne trouve pas de micro' : /NotAllowed|Security/.test(n) ? 'Le micro est bloqué' : 'Le micro est occupé', [n === 'NotFoundError' ? el('p', { class: 'dit' }, 'Branche un micro, ou essaie sur un téléphone.') : /NotAllowed|Security/.test(n) ? el('ol', { class: 'pas' }, (Maison.installee ? ['Garde le doigt appuyé sur l’icône du Souffleur, puis touche ⓘ.', 'Touche « Autorisations », puis « Micro ».', 'Choisis « Autoriser ».'] : ['Touche l’icône à gauche de l’adresse, en haut.', 'Touche « Autorisations », puis « Micro ».', 'Autorise, puis reviens ici.']).map(t => el('li', {}, t))) : el('p', { class: 'dit' }, 'Une autre appli s’en sert peut-être : un appel, le dictaphone. Ferme-la, puis réessaie.'), el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: fermer }, 'D’accord'))]);
  },
  fermer() { this.flux?.getTracks().forEach(t => t.stop()); this.ctx?.close().catch(() => 0); this.eveil?.(); clearTimeout(this.nuitT); Object.assign(this, { flux: null, ctx: null, noeud: null, eveil: null, niv: [], preneur: null, pics: 0 }); document.body.classList.remove('nuit'); this.temoin(); if (Fond.voulu) Fond.demarrer(true); },
  /** 100 ms de son */
  recevoir(x) {
    let s = 0, p = 0; for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); s += v * v; if (v > p) p = v; } const db = 10 * Math.log10(s / x.length + 1e-10); this.niv.push(db); if (this.niv.length > 60) this.niv.shift(); this.pics = p > .985 ? 12 : Math.max(0, this.pics - 1);
    if (this.preneur) this.preneur(x, db); else if (this.etat === 'enregistre') { this.rang.ajouter(x); if (Date.now() - this.dernier > 900) { this.dernier = Date.now(); $('#micro .temps').textContent = mmss(this.rang.n / SR); $('#nuit time').textContent = $('#temoin time').textContent = mmss(this.rang.n / SR); } }
    if (vueActuelle === 'micro') { this.veille.bloc(x); this.afficher(); }
  },
  /** ce que l'appli entend, dit simplement. Rien ne dépend du niveau du micro, qui change d'un téléphone à l'autre : seulement de ce qui dépasse le bruit. */
  avis() { const v = this.veille; if (!v || v.temps < 1.5) return ['', '']; if (this.pics) return ['fort', 'Trop fort. Éloigne un peu le téléphone.']; if (v.mort > 2) return ['loin', 'Aucun son n’arrive du micro.']; if (v.parle < .4) return ['', this.etat === 'essai' ? 'Dis quelque chose, d’où tu es assis.' : '']; if (v.marge < 14) return ['loin', v.bruit > -52 ? 'Il y a du bruit autour. Parlez assez près.' : 'Un peu loin. Rapproche-le du milieu.']; return ['bien', 'Parfait, je vous entends bien.']; },
  afficher() { const m = $('#micro'); m.style.setProperty('--k', (this.veille.voix ? .15 + .85 * this.veille.force : 0).toFixed(2)); const [c, t] = this.avis(); if (m.dataset.avis !== c) m.dataset.avis = c; const d = m.querySelector('.avis'); if (d.textContent !== t) d.textContent = t; },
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
