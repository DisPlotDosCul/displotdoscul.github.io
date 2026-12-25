// @ts-check
// Bouton « Installer l'appli » : bandeau sous l'en-tête (masquable) et rappel permanent dans À propos.
import { estInstallee, proposerInstallation, gestesInstallation, quandInstallee } from "../platform/web.js";
import { installationMasquee, masquerInstallation } from "../storage/preferences.js";

/** @param {string} id */
const parId = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** Montre ou cache ce qui parle d'installation, selon l'endroit où l'appli est ouverte. */
export function montrerInstallation() {
  const installee = estInstallee();
  parId("installer").hidden = installee || installationMasquee();
  document.querySelectorAll("[data-installation]").forEach((e) => { /** @type {HTMLElement} */ (e).hidden = installee; });
}

function installer() {
  if (proposerInstallation()) return;
  const { gestes, note } = gestesInstallation();
  parId("aide-installer-gestes").replaceChildren(...gestes.map((g) => { const li = document.createElement("li"); li.textContent = g; return li; }));
  parId("aide-installer-note").textContent = note;
  /** @type {HTMLDialogElement} */ (parId("aide-installer")).showModal();
}

export function brancherInstallation() {
  parId("installer-oui").addEventListener("click", installer);
  parId("installer-non").addEventListener("click", () => { masquerInstallation(); montrerInstallation(); });
  parId("aide-installer-fermer").addEventListener("click", () => /** @type {HTMLDialogElement} */ (parId("aide-installer")).close());
  // Le bouton d'À propos est recréé à chaque affichage de la page.
  parId("vue").addEventListener("click", (e) => { if (/** @type {HTMLElement} */ (e.target).closest("[data-installer]")) installer(); });
  quandInstallee(montrerInstallation);
  montrerInstallation();
}
