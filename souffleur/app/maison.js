/* ── où l'appli est-elle ouverte ? ──────────────────────────
   Trois cas : installée (sa propre fenêtre), dans un vrai navigateur, ou dans la petite fenêtre d'une autre appli (messagerie, réseau, assistant).
   Ces petites fenêtres ne laissent souvent passer ni les fichiers ni le micro : on propose alors Chrome, d'un doigt. */
const Maison = {
  sue: false,
  /** dans sa propre fenêtre, quelle que soit l'adresse qui l'a ouverte */
  get installee() { try { if (/[?&]appli/.test(location.search)) sessionStorage.setItem('appli', '1'); if (sessionStorage.getItem('appli')) return true; } catch { /* rien */ } return navigator.standalone === true || ['standalone', 'minimal-ui', 'fullscreen', 'window-controls-overlay'].some(m => matchMedia(`(display-mode:${m})`).matches); },
  /** dans la fenêtre d'une autre appli */
  get ailleurs() { const a = navigator.userAgent; return !this.installee && (/; wv\)|\bFB(AN|AV|_IAB)|Instagram|Snapchat|MicroMessenger|musical_ly|BytedanceWebview|LinkedInApp|GSA\//.test(a) || /iPhone|iPad/.test(a) && !/Safari\//.test(a)); },
  get android() { return /Android/.test(navigator.userAgent); },
  get nom() { const a = navigator.userAgent; return this.installee ? 'l’appli installée' : this.ailleurs ? 'la fenêtre d’une autre appli' : /SamsungBrowser/.test(a) ? 'Samsung Internet' : /Firefox|FxiOS/.test(a) ? 'Firefox' : /EdgA?\//.test(a) ? 'Edge' : /OPR\//.test(a) ? 'Opera' : /Chrome|CriOS/.test(a) ? 'Chrome' : /Safari/.test(a) ? 'Safari' : 'un navigateur'; },
  get ios() { return /iPhone|iPad/.test(navigator.userAgent); },
  get adresse() { return new URL('./', location.href).href; },
  /** ouvrir cette page dans Chrome, sur Android : c'est la façon prévue par le téléphone */
  chrome(suite = '') { const u = new URL('./' + suite, location.href); if (!this.android) return this.copier(); location.href = `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=${u.protocol.slice(0, -1)};action=android.intent.action.VIEW;package=com.android.chrome;end`; },
  async copier() { try { await navigator.clipboard.writeText(this.adresse); mot('Adresse copiée. Colle-la dans ' + (this.ios ? 'Safari' : 'Chrome') + '.', 6000); } catch { mot(this.adresse, 20000); } },
  expliquer(titre, suite = '') { volet(titre, [el('p', { class: 'dit' }, 'Le Souffleur est ouvert dans la fenêtre d’une autre appli, qui bloque les fichiers et le micro. Dans ' + (this.ios ? 'Safari' : 'Chrome') + ', tout marche.'), el('p', { class: 'adresse' }, this.adresse.replace(/^https?:\/\//, '')), el('div', { class: 'pied' }, el('button', { class: this.android ? 'puce' : 'principal', onclick: () => this.copier() }, 'Copier l’adresse'), this.android ? el('button', { class: 'principal', onclick: () => this.chrome(suite) }, 'Ouvrir dans Chrome') : null)]); },
  /** déjà installée sur ce téléphone, alors qu'on la regarde dans Chrome */
  async chercher() { try { this.sue = (await navigator.getInstalledRelatedApps?.() || []).length > 0; } catch { this.sue = false; } montrerInstaller(); },
};

/* ── installer ──────────────────────────────────────────── */
let invite = null;
const montrerInstaller = () => { $('#b-installer').hidden = Maison.installee || Maison.ailleurs || Maison.sue && !invite; $('#ailleurs').hidden = !Maison.ailleurs; };
async function installer() {
  if (invite) { const i = invite; invite = null; i.prompt(); if ((await i.userChoice).outcome === 'accepted') { fermer(); mot('J’arrive parmi tes applis…', 8000); } return; }
  if (Maison.ailleurs) return Maison.expliquer('Installer Le Souffleur', '?installer'); const a = navigator.userAgent, chrome = Maison.nom === 'Chrome', ios = /iPhone|iPad/.test(a);
  volet('Installer Le Souffleur', [
    ios || !Maison.android || chrome ? el('ol', { class: 'pas' }, (ios ? ['Touche le bouton Partager de Safari.', 'Choisis « Sur l’écran d’accueil ».'] : Maison.android ? ['Touche ⋮, en haut à droite.', 'Choisis « Ajouter à l’écran d’accueil », puis « Installer ».'] : ['Ouvre cette page dans Chrome ou Edge.', 'Clique sur l’icône d’installation, au bout de la barre d’adresse.']).map(t => el('li', {}, t))) : el('p', { class: 'dit' }, 'L’installation passe par Chrome : un seul bouton à toucher.'),
    el('div', { class: 'pied' }, Maison.android && !chrome ? el('button', { class: 'principal', onclick: () => Maison.chrome('?installer') }, 'Continuer dans Chrome') : el('button', { class: 'principal', onclick: fermer }, 'D’accord'))]);
}
addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e; montrerInstaller(); if (/[?&]installer/.test(location.search) && $('#volet').hidden) volet('Installer Le Souffleur', [el('p', { class: 'dit' }, 'Son icône arrive parmi tes autres applis.'), el('div', { class: 'pied' }, el('button', { class: 'principal', onclick: installer }, 'Installer'))]); });
addEventListener('appinstalled', () => { invite = null; Maison.sue = true; montrerInstaller(); mot('Installée. Cherche Le Souffleur parmi tes applis.', 8000); });

/* ── choisir un fichier ─────────────────────────────────────
   Tous les fichiers sont proposés : avec une liste de formats, certains téléphones grisent les enregistrements.
   Le choix n'est oublié qu'au clic suivant : le vider trop tôt peut couper l'accès au fichier. */
const choixFini = () => { try { const v = sessionStorage.getItem('choix'); sessionStorage.removeItem('choix'); return v; } catch { return null; } };
let porte = 0;
function choisirFichiers() {
  const c = $('#fichiers'), n = ++porte, A = new AbortController(), ouverte = () => A.abort(), o = { signal: A.signal }; c.value = ''; try { sessionStorage.setItem('choix', '1'); } catch { /* rien */ }
  addEventListener('blur', ouverte, o); document.addEventListener('visibilitychange', ouverte, o); c.addEventListener('change', ouverte, o); c.addEventListener('cancel', ouverte, o); try { c.click(); } catch (x) { console.warn(x); }
  setTimeout(() => { if (A.signal.aborted || n !== porte || document.hidden || !document.hasFocus()) return ouverte(); ouverte(); choixFini(); porteFermee(); }, 2500);
}
/** on a touché « Importer » et rien ne s'est ouvert : on ne reste pas devant une porte fermée */
function porteFermee() {
  if (Maison.ailleurs) return Maison.expliquer('Les fichiers ne s’ouvrent pas ici');
  const c = el('input', { type: 'file', multiple: true, class: 'champ', 'aria-label': 'Choisir un enregistrement', onchange: e => { const F = [...e.target.files]; if (F.length) { fermer(); importer(F); } } });
  volet('Importer autrement', [c, window.showOpenFilePicker ? lien('ouvrir', 'Ouvrir mes fichiers', 'Une autre fenêtre du téléphone', async () => { try { const F = []; for (const h of await showOpenFilePicker({ multiple: true })) F.push(await h.getFile()); fermer(); importer(F); } catch (x) { if (x.name !== 'AbortError') echecImport(raisonImport(x, { size: 1 }), x); } }) : null, Maison.installee ? lien('partager', 'Depuis le dictaphone', 'Touche Partager, puis Le Souffleur', fermer) : null, Maison.android && Maison.nom !== 'Chrome' ? lien('installer', 'Ouvrir dans Chrome', null, () => Maison.chrome()) : null]);
}
