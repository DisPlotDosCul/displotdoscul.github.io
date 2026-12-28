/* ── c'est parti ────────────────────────────────────────── */
/* tout bouton répond au doigt, tout de suite, même si ce qu'il lance prend du temps */
addEventListener('pointerdown', e => { const b = e.target.closest?.('button,summary,label.accord'); if (!b || b.disabled) return; const t = Date.now(); b.classList.add('touche'); const fin = () => { removeEventListener('pointerup', fin, true); removeEventListener('pointercancel', fin, true); setTimeout(() => b.classList.remove('touche'), Math.max(0, 170 - (Date.now() - t))); }; addEventListener('pointerup', fin, true); addEventListener('pointercancel', fin, true); }, { capture: true, passive: true });
livre.addEventListener('click', e => {
  if (livre.dataset.glisse) return; const c = s => e.target.closest(s); let b;
  if (b = c('[data-lire]')) { const i = b.dataset.lire; return lect.on && R.lu === i ? lireOuPause() : lire(i); }
  if (b = c('[data-essai]')) return Ecoute.lancer(b, () => essai(b.dataset.essai));
  if (b = c('button[data-qui]')) return gardeMots(b.dataset.qui) ? questionDe(b.dataset.qui) : ouvrirPerso(b.dataset.qui);
  if (b = c('.secret')) return questionDe(ligne(b.dataset.i).p);
  if (!R.edition) return;
  if (c('[data-titre]')) return ouvrirTitre();
  if (b = c('.phr')) { R.reprise = lect.on ? R.lu : null; return ouvrirPhrase(b.dataset.i); } /* on écoutait : la lecture reprendra au même endroit */
  if (b = c('.did,.scn')) return ouvrirTexte(b.dataset.i);
  if (b = c('h3[data-qui]')) return ouvrirPerso(b.dataset.qui);
});
$('#b-menu').onclick = menu; $('#b-lire').onclick = lireOuPause; $('#voile').onclick = fermer;
$('#b-prec').onclick = () => aller(cur - pas()); $('#b-suiv').onclick = () => aller(cur + pas()); $('#b-debut').onclick = () => { arreter(); R.lu = null; aller(0); };
$('#b-vitesse').textContent = enFois(ALLURE.v); $('#b-vitesse').onclick = () => changerVitesse(VITESSES[(VITESSES.indexOf(ALLURE.v) + 1) % VITESSES.length]); $('#b-edit').onclick = () => editer(true); $('#b-fini').onclick = () => editer(false);
$('#b-doute').onclick = () => { const V = aVerifier(); if (!V.length && plusLoin()) return verifierPlus(); !Utiles.dansOrdre() && Utiles.suivante(null) ? ouvrirPhrase(Utiles.suivante(null).i, true) : V.length ? ouvrirPhrase((V.find(x => !!trou(x) === !!trou(V[0]) && ou[x.i] >= cur) || V[0]).i, true) : editer(false); };
$('#langue').onclick = e => { const v = e.target.dataset.v; if (!v || v === R.langue) return; R.langue = v; etatLangue(); reglages.garder({ langue: v }); if (lect.on) lire(R.lu); };
function etatLangue() { for (const b of $('#langue').children) b.setAttribute('aria-checked', String(b.dataset.v === R.langue)); }
$('#fichiers').onchange = e => { choixFini(); importer([...e.target.files]); }; $('#fichiers').addEventListener('cancel', choixFini);
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); if (e.dataTransfer?.files.length) importer(e.dataTransfer.files); });
addEventListener('keydown', e => {
  const ecrit = e.target.closest?.('input,textarea,select');
  if (e.key === 'Escape') return !$('#volet').hidden ? fermer() : vueActuelle !== 'livre' ? null : R.edition ? editer(false) : arreter();
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && $('#b-bon')) return $('#b-bon').click();
  if (ecrit || e.altKey || vueActuelle !== 'livre') return; if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); return annuler(); } if (e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowRight' || e.key === 'PageDown') aller(cur + pas()); else if (e.key === 'ArrowLeft' || e.key === 'PageUp') aller(cur - pas()); else if (e.key === 'Home') aller(0);
  else if (e.key === ' ' && !e.target.closest?.('button')) { e.preventDefault(); lireOuPause(); } else if (e.key === 'e') editer(!R.edition);
});
let reT; const reObs = new ResizeObserver(() => { clearTimeout(reT); reT = setTimeout(() => { if (vueActuelle !== 'livre') return; if (F) F.finir(); const i = choisi || R.lu || [...livre.querySelectorAll('.page>.corps>.phr')][0]?.dataset.i; misenpage(cur ? i : null); if (choisi) visible(choisi); }, 120); });

/* accueil, micro, soirée */
$('#b-reglages').append(ic('reglages', 26)); for (const b of ['#b-quitter-table', '#b-quitter-micro', '#b-quitter-ecriture']) { $(b).append(ic('prec', 26)); $(b).onclick = () => allerVue('accueil'); } $('.serrure').append(ic('cadenas', 30));
$('#b-reglages').onclick = ouvrirReglages; $('#sous-cle').onclick = coffreOuvert; $('#b-retour').onclick = () => allerVue('accueil'); $('#temoin').onclick = () => allerVue('micro');
$('#b-importer').onclick = choisirFichiers; $('#b-impro').onclick = () => Soiree.nouvelle('impro'); $('#b-soiree').onclick = () => Soiree.nouvelle('soiree');
$('#table .arriver').onclick = () => Soiree.arriver(); $('#b-rideau').onclick = () => Soiree.commencer(); $('#b-sans').onclick = () => Soiree.sansInscription(); $('#b-fenetre').onclick = () => Fenetre.ouvrir(); $('#b-suspendre').onclick = () => Plumes.suspendre(); $('#suivre').onclick = () => allerVue('ecriture'); $('#b-fond').onclick = () => { if (Plumes.f?.refaire) return P.id === Plumes.f.id && P.l.length ? allerVue('livre') : ouvrirPiece(Plumes.f.id); allerVue('accueil'); mot('J’écris en coulisses. Tu peux changer d’appli ou éteindre l’écran.', 6000); }; $('#nuit').onclick = () => Micro.reveiller();
addEventListener('beforeunload', e => { if (Micro.actif) e.preventDefault(); });
Object.assign(R, { t: reglages.lire().t || 0, langue: reglages.lire().langue || 'vo' });
$('#b-voute').append(ic('cadenas', 24), document.createTextNode('')); $('#b-voute').onclick = () => Voute.toucher(); $('#b-installer').append(ic('installer', 24), 'Installer l’appli'); $('#b-installer').onclick = installer; $('#ailleurs').append(ic('ouvrir', 26), el('span', {}, el('b', {}, 'Ouvre-moi dans ' + (Maison.ios ? 'Safari' : 'Chrome')), 'Cette fenêtre appartient à une autre appli : elle bloque les fichiers et le micro.')); $('#ailleurs').onclick = () => Maison.expliquer('Ouvrir dans ' + (Maison.ios ? 'Safari' : 'Chrome')); montrerInstaller(); Maison.chercher();
if (/[?&]partage/.test(location.search)) { try { sessionStorage.setItem('appli', '1'); } catch { } montrerInstaller(); recevoirPartage().then(F => { history.replaceState(history.state, '', './'); F.length ? importer(F) : echecImport('Rien n’est arrivé. Réessaie de partager l’enregistrement.'); }).catch(x => echecImport('Le partage n’a pas marché. Essaie le bouton Importer.', x)); } else recevoirPartage().catch(() => 0);
if (choixFini()) echecImport('Le téléphone a refermé l’appli pendant que tu choisissais le fichier. Ferme les autres applis, puis réessaie.');
etatLangue(); Bibli.montrer(); ouvrirCoffre(); document.fonts?.ready.then(() => reObs.observe($('#plateau'))); (window.requestIdleCallback || setTimeout)(() => { chargerDemo(); });
/* installable, disponible sans réseau, et isolée des autres pages : le calcul peut alors utiliser tous les cœurs */
if (isSecureContext) navigator.serviceWorker?.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { if (!crossOriginIsolated && navigator.serviceWorker.controller == null && !sessionStorage.getItem('relance') && performance.now() < 15000 && $('#volet').hidden && vueActuelle === 'accueil') { sessionStorage.setItem('relance', '1'); setTimeout(() => location.reload(), 60); } }).catch(() => 0);
