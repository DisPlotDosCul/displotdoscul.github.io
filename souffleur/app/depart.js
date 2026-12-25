/* ── c'est parti ────────────────────────────────────────── */
livre.addEventListener('click', e => {
  if (livre.dataset.glisse) return; const c = s => e.target.closest(s); let b;
  if (b = c('[data-lire]')) { const i = b.dataset.lire; return lect.on && R.lu === i ? lireOuPause() : lire(i); }
  if (b = c('[data-essai]')) return essai(b.dataset.essai);
  if (b = c('button[data-qui]')) return P.livrets?.[b.dataset.qui] && !OUVERTS[b.dataset.qui] ? monLivret() : ouvrirPerso(b.dataset.qui);
  if (c('.secret')) return monLivret();
  if (!R.edition) return;
  if (c('[data-titre]')) return ouvrirTitre();
  if (b = c('.phr')) return ouvrirPhrase(b.dataset.i);
  if (b = c('.did,.scn')) return ouvrirTexte(b.dataset.i);
  if (b = c('h3[data-qui]')) return ouvrirPerso(b.dataset.qui);
});
$('#b-menu').onclick = menu; $('#b-lire').onclick = lireOuPause; $('#voile').onclick = fermer;
$('#b-prec').onclick = () => aller(cur - pas()); $('#b-suiv').onclick = () => aller(cur + pas()); $('#b-debut').onclick = () => { arreter(); R.lu = null; aller(0); };
$('#b-edit').onclick = () => editer(true); $('#b-fini').onclick = () => editer(false);
$('#b-doute').onclick = () => { const V = aVerifier(); V.length ? ouvrirPhrase((V.find(x => !!trou(x) === !!trou(V[0]) && ou[x.i] >= cur) || V[0]).i, true) : editer(false); };
$('#langue').onclick = e => { const v = e.target.dataset.v; if (!v || v === R.langue) return; R.langue = v; etatLangue(); reglages.garder({ langue: v }); if (lect.on) lire(R.lu); };
function etatLangue() { for (const b of $('#langue').children) b.setAttribute('aria-checked', String(b.dataset.v === R.langue)); }
/* Tous les fichiers sont proposés : avec une liste de formats, certains téléphones grisent les enregistrements.
   Le choix n'est oublié qu'au clic suivant : le vider trop tôt peut couper l'accès au fichier. */
const choisirFichiers = () => { const c = $('#fichiers'); c.value = ''; try { sessionStorage.setItem('choix', '1'); } catch { } c.click(); }, choixFini = () => { try { const v = sessionStorage.getItem('choix'); sessionStorage.removeItem('choix'); return v; } catch { return null; } };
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
$('#b-cle').append(ic('cadenas', 26)); $('#b-reglages').append(ic('reglages', 26)); $('#b-quitter-table').append(ic('prec', 26)); $('.serrure').append(ic('cadenas', 30));
$('#b-cle').onclick = () => { Garde.fermer(); mot('Fermé à clé.'); }; $('#b-reglages').onclick = ouvrirReglages; $('#sous-cle').onclick = coffreOuvert; $('#b-retour').onclick = $('#b-quitter-table').onclick = () => allerVue('accueil');
$('#b-importer').onclick = choisirFichiers; $('#b-micro').onclick = () => Micro.preparer(); $('#b-soiree').onclick = () => Soiree.nouvelle();
$('#table .arriver').onclick = () => Soiree.arriver(); $('#b-rideau').onclick = () => Soiree.commencer(); $('#b-suspendre').onclick = () => { Copiste.arreter(); mot('Je finis la phrase en cours…', 30000); }; $('#b-fond').onclick = () => { allerVue('accueil'); mot('J’écris en coulisses. Laisse l’appli ouverte.'); }; $('#nuit').onclick = () => Micro.reveiller();
addEventListener('beforeunload', e => { if (Micro.actif || Copiste.id) e.preventDefault(); });
Object.assign(R, { t: reglages.lire().t || 0, langue: reglages.lire().langue || 'vo' });
$('#b-installer').append(ic('installer', 24), 'Installer l’appli'); $('#b-installer').onclick = installer; montrerInstaller();
if (/[?&]partage/.test(location.search)) { try { sessionStorage.setItem('appli', '1'); } catch { } montrerInstaller(); recevoirPartage().then(F => { history.replaceState(history.state, '', './'); F.length ? importer(F) : echecImport('Rien n’est arrivé. Réessaie de partager l’enregistrement.'); }).catch(x => echecImport('Le partage n’a pas marché. Essaie le bouton Importer.', x)); } else recevoirPartage().catch(() => 0);
if (choixFini()) echecImport('Le téléphone a refermé l’appli pendant que tu choisissais le fichier. Ferme les autres applis, puis réessaie.');
etatLangue(); Bibli.montrer(); document.fonts?.ready.then(() => reObs.observe($('#plateau'))); (window.requestIdleCallback || setTimeout)(() => { chargerDemo(); });
/* installable, disponible sans réseau, et isolée des autres pages : le calcul peut alors utiliser tous les cœurs */
if (isSecureContext) navigator.serviceWorker?.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { if (!crossOriginIsolated && navigator.serviceWorker.controller == null && !sessionStorage.getItem('relance') && performance.now() < 15000 && $('#volet').hidden && vueActuelle === 'accueil') { sessionStorage.setItem('relance', '1'); setTimeout(() => location.reload(), 60); } }).catch(() => 0);
