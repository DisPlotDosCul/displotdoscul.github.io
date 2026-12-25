// @ts-check
// Ce qui dépend de l'endroit où l'appli tourne (navigateur ou, plus tard, Capacitor).
// Pour l'emballer en appli native, on écrira platform/capacitor.js avec les mêmes fonctions.

/** Enregistre le service worker, qui garde l'appli et ses données pour le hors-ligne. */
export function activerHorsLigne() {
  // Sous Capacitor les fichiers sont déjà sur le téléphone : pas de service worker.
  if (/** @type {any} */ (window).Capacitor) return;
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("sw.js", { scope: "./" }).catch(() => {});
}
