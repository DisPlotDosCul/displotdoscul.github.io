/* ── la petite fenêtre ──────────────────────────────────────
   Un seul son à la fois : quand une autre appli met de la musique, le téléphone coupe la boucle qui nous tient éveillés (voir Fond, dans ecrire.js).
   Une petite fenêtre qui flotte au-dessus des autres applis nous garde éveillés sans toucher au son : c'est une vidéo muette, dessinée ici, qui montre l'avancée. */
const Fenetre = {
  v: null, c: null, plume: null, t0: 0, prete: null,
  get possible() { return !!document.pictureInPictureEnabled && ('MediaStreamTrackGenerator' in self || 'captureStream' in HTMLCanvasElement.prototype); },
  get ouverte() { return !!this.v && document.pictureInPictureElement === this.v; },
  /** la vidéo existe avant qu'on touche le bouton : l'ouvrir doit suivre le geste sans attendre */
  preparer() {
    if (!this.possible) return Promise.resolve(false); return this.prete ||= (async () => {
      this.c = el('canvas', { width: 480, height: 270 }); let piste; this.t0 = performance.now();
      if ('MediaStreamTrackGenerator' in self) { piste = new MediaStreamTrackGenerator({ kind: 'video' }); this.plume = piste.writable.getWriter(); } /* celle-ci avance même quand la page est cachée */ else piste = this.c.captureStream(2).getVideoTracks()[0];
      const v = this.v = el('video', { muted: true, playsInline: true }); v.srcObject = new MediaStream([piste]); v.addEventListener('leavepictureinpicture', () => { $('#b-fenetre').hidden = !Plumes.f; }); /* fermer la fenêtre met la vidéo en pause : sans la relancer, elle resterait sur sa dernière image */ v.addEventListener('pause', () => { if (this.ouverte) v.play().catch(() => 0); }); this.dessiner(); v.play().catch(() => 0); this.dessiner(); return true;
    })().catch(x => { console.warn(x); return false; });
  },
  async ouvrir() {
    if (this.ouverte) return document.exitPictureInPicture().catch(() => 0);
    try { if (!this.prete) await this.preparer(); this.dessiner(); if (this.v.readyState < 1) await Promise.race([new Promise(r => this.v.addEventListener('loadedmetadata', r, { once: true })), dodo(1500)]); await this.v.requestPictureInPicture(); this.v.play().catch(() => 0); this.dessiner(); $('#b-fenetre').hidden = true; mot('Garde cette petite fenêtre ouverte : je continue à écrire.', 9000); return true; }
    catch (x) { console.warn(x); mot('Pas de petite fenêtre ici. Laisse l’appli à l’écran.', 9000); return false; }
  },
  fermer() { if (this.ouverte) document.exitPictureInPicture().catch(() => 0); },
  /** ce qu'on y voit : le titre, une barre, le temps qui reste */
  dessiner() {
    const c = this.c; if (!c) return; if (this.v?.paused) this.v.play().catch(() => 0); const g = c.getContext('2d'), f = Plumes.f, W = c.width, H = c.height, p = Plumes.barre ?? Plumes.part; g.fillStyle = '#1d5c6b'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffd98c'; g.beginPath(); g.arc(W - 62, 60, 34, 0, 7); g.fill();
    g.textBaseline = 'alphabetic'; g.fillStyle = '#fff'; g.font = '700 30px Spectral, Georgia, serif'; let t = f ? f.titre : 'C’est écrit'; while (t.length > 4 && g.measureText(t).width > W - 150) t = t.slice(0, -2).trimEnd() + '…'; g.fillText(t, 32, 70);
    g.font = '800 76px Spectral, Georgia, serif'; g.fillText(f ? Math.floor(p * 100) + ' %' : 'Fini !', 32, 164); g.font = '500 26px Spectral, Georgia, serif'; g.fillText(f ? Plumes.reste ? 'encore ' + dureeEnMots(Plumes.reste) : 'j’écris…' : 'Ouvre l’appli pour lire', 32, 204);
    g.fillStyle = 'rgb(255 255 255 / .25)'; g.fillRect(32, 226, W - 64, 14); g.fillStyle = '#ffd98c'; g.fillRect(32, 226, (W - 64) * (f ? p : 1), 14);
    if (this.plume && !(this.plume.desiredSize < 0)) { const i = new VideoFrame(c, { timestamp: Math.round((performance.now() - this.t0) * 1000) }); this.plume.write(i).catch(() => i.close()); }
  },
};
