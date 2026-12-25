// Bouton « Installer l'appli », commun aux applis du site.
// Dans la page : <script src="../commun/installer.js?v=1" data-nom="Nom de l'appli" data-sw></script> (dans <head>),
// puis un ou plusieurs <button type="button" data-installer hidden>Installer</button>.
// data-sw : enregistre aussi le sw.js de l'appli. Le bouton disparaît quand l'appli est ouverte depuis son icône.
// Si le navigateur propose l'installation, un toucher suffit ; sinon une fenêtre montre les gestes à faire.
(function () {
  "use strict";
  var moi = document.currentScript.dataset, invite = null, dlg = null, faite = false;
  var ua = navigator.userAgent;
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var mac = !ios && /Macintosh/.test(ua) && !/Chrome|Firefox|Edg\//.test(ua);
  var T = {
    fr: { titre: "Installer ", fermer: "D’accord",
      ios: ["Toucher <b>Partager</b>, le carré avec une flèche vers le haut.", "Choisir <b>Sur l’écran d’accueil</b>, puis <b>Ajouter</b>."],
      android: ["Toucher <b>⋮</b>, en haut à droite.", "Choisir <b>Ajouter à l’écran d’accueil</b>, puis <b>Installer</b>."],
      mac: ["Dans le menu <b>Fichier</b>, choisir <b>Ajouter au Dock</b>."],
      ordi: ["Ouvrir cette page dans <b>Chrome</b> ou <b>Edge</b>.", "Cliquer sur l’icône d’installation, au bout de la barre d’adresse."],
      noteIos: "Rien de tout ça à l’écran ? Ouvrir d’abord cette page dans Safari.", noteAndroid: "Rien de tout ça à l’écran ? Ouvrir d’abord cette page dans Chrome. Si l’appli est déjà installée, elle est rangée parmi les applis du téléphone." },
    de: { titre: "Installieren: ", fermer: "OK",
      ios: ["Auf <b>Teilen</b> tippen, das Quadrat mit dem Pfeil nach oben.", "<b>Zum Home-Bildschirm</b> wählen, dann <b>Hinzufügen</b>."],
      android: ["Oben rechts auf <b>⋮</b> tippen.", "<b>Zum Startbildschirm hinzufügen</b> wählen, dann <b>Installieren</b>."],
      mac: ["Im Menü <b>Ablage</b> die Option <b>Zum Dock hinzufügen</b> wählen."],
      ordi: ["Diese Seite in <b>Chrome</b> oder <b>Edge</b> öffnen.", "Auf das Installationssymbol am Ende der Adressleiste klicken."],
      noteIos: "Nichts davon zu sehen? Diese Seite zuerst in Safari öffnen.", noteAndroid: "Nichts davon zu sehen? Diese Seite zuerst in Chrome öffnen. Ist die App schon installiert, liegt sie bei den Apps auf dem Telefon." },
    en: { titre: "Install ", fermer: "OK",
      ios: ["Tap <b>Share</b>, the square with an arrow pointing up.", "Choose <b>Add to Home Screen</b>, then <b>Add</b>."],
      android: ["Tap <b>⋮</b> at the top right.", "Choose <b>Add to Home screen</b>, then <b>Install</b>."],
      mac: ["In the <b>File</b> menu, choose <b>Add to Dock</b>."],
      ordi: ["Open this page in <b>Chrome</b> or <b>Edge</b>.", "Click the install icon at the end of the address bar."],
      noteIos: "Can’t see any of this? Open this page in Safari first.", noteAndroid: "Can’t see any of this? Open this page in Chrome first. If the app is already installed, you’ll find it among the apps on your phone." }
  };
  var cache = document.createElement("style"); cache.textContent = "[data-installer][hidden]{display:none!important}"; document.head.appendChild(cache);
  function installee() { return faite || matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }
  function montrer() { document.querySelectorAll("[data-installer]").forEach(function (b) { b.hidden = installee(); }); }
  function gestes() {
    var t = T[document.documentElement.lang] || T.fr, quoi = ios ? "ios" : /Android/.test(ua) ? "android" : mac ? "mac" : "ordi", note = ios ? t.noteIos : quoi === "android" ? t.noteAndroid : "";
    if (!dlg) {
      var s = document.createElement("style");
      s.textContent = "#inst-aide{border:0;border-radius:22px;background:#fff;color:#1b2433;width:min(420px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;padding:22px;font:18px/1.45 system-ui,-apple-system,'Segoe UI',sans-serif;text-align:left}#inst-aide::backdrop{background:#000a}#inst-aide h2{font:700 23px/1.2 system-ui,-apple-system,'Segoe UI',sans-serif;margin:0 0 12px;color:inherit;letter-spacing:0;text-transform:none}#inst-aide ol{margin:0;padding:0 0 0 26px;list-style:decimal}#inst-aide li{margin:0 0 10px;padding:0;border:0}#inst-aide p{margin:12px 0 0;font-size:16px;color:#4d5768}#inst-aide button{display:block;width:100%;min-height:52px;margin:18px 0 0;border:0;border-radius:26px;background:#1b2433;color:#fff;font:600 18px system-ui,-apple-system,'Segoe UI',sans-serif;cursor:pointer}";
      document.head.appendChild(s); dlg = document.createElement("dialog"); dlg.id = "inst-aide"; dlg.setAttribute("aria-labelledby", "inst-titre");
      dlg.onclick = function (e) { if (e.target === dlg || e.target.closest("button")) dlg.close(); };
      document.body.appendChild(dlg);
    }
    dlg.innerHTML = '<h2 id="inst-titre"></h2><ol>' + t[quoi].map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ol>" + (note ? "<p>" + note + "</p>" : "") + '<button type="button">' + t.fermer + "</button>";
    dlg.querySelector("h2").textContent = t.titre + (moi.nom || document.title);
    dlg.showModal();
  }
  function ouvrir() {
    if (!invite) { gestes(); return; }
    var i = invite; invite = null; i.prompt();
  }
  window.INSTALLER = { ouvrir: ouvrir, installee: installee };
  addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); invite = e; });
  addEventListener("appinstalled", function () { faite = true; invite = null; montrer(); });
  document.addEventListener("click", function (e) { if (e.target.closest && e.target.closest("[data-installer]")) ouvrir(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", montrer); else montrer();
  if (moi.sw !== undefined && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
