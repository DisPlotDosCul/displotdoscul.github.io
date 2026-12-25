/* Une pièce reçue s'ouvre dans l'appli : la page partagée (un fichier sur le téléphone) l'envoie ici, directement de fenêtre à fenêtre, sans passer par internet.
   On la dépose là où arrivent les fichiers partagés ; l'appli la vérifie, garde seulement ce qui a la bonne forme, et efface cette copie. */
const dire = t => document.querySelector('p').textContent = t;
let recu = false; const attente = setTimeout(() => { if (!recu) dire('Rien n’est arrivé. Dans Le Souffleur, touche Importer et choisis le fichier reçu.'); }, 6000);
addEventListener('message', async e => {
  const d = e.data; if (recu || e.source !== opener || typeof d?.souffleur !== 'string' || d.souffleur.length > 3e8 || !d.souffleur.includes('id="souffleur"')) return; recu = true; clearTimeout(attente);
  try { const c = await caches.open('partage-souffleur'); await c.put('./partage/0', new Response(new Blob([d.souffleur], { type: 'text/html' }), { headers: { 'X-Nom': encodeURIComponent(String(d.nom || 'piece').slice(0, 80) + '.html'), 'Content-Type': 'text/html' } })); location.replace('./?partage'); } catch (x) { console.error(x); dire('Il n’y a pas assez de place sur cet appareil.'); }
});
if (opener) opener.postMessage('souffleur-pret', '*'); else dire('Ouvre cette page depuis une pièce reçue.');
