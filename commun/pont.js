// Pont commun aux applis nées dans Claude (Bulles d'idées, Carnet SPM) : il fournit sur le site ce que Claude fournissait.
// Dictée : reconnaissance vocale du navigateur. Base en ligne : Firebase, même compte que le Ciné-club, seulement si on l'active.
// Chaque page garde d'abord tout sur l'appareil ; rien ne part en ligne tant que « Sauvegarder en ligne » n'a pas été touché.
(function () {
  "use strict";
  var APP = document.currentScript.dataset.app, CLE = APP + ".enligne", SDK = "https://www.gstatic.com/firebasejs/10.14.1/firebase-";
  var CFG = { apiKey: "AIzaSyAjvzP8i2UYZxJqfJUygmCq1jo3sSoVZys", authDomain: "cineclub-displotdoscul.firebaseapp.com", projectId: "cineclub-displotdoscul",
    storageBucket: "cineclub-displotdoscul.firebasestorage.app", messagingSenderId: "638647051579", appId: "1:638647051579:web:32ea9cf25fb3ece88e431e" };
  var D = null, invite = null, dlg = null, fb = null;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  function $(id) { return document.getElementById(id); }

  // ---------- Firebase, chargé seulement au besoin ----------
  function script(n) { return new Promise(function (ok, ko) { var s = document.createElement("script"); s.src = SDK + n + "-compat.js"; s.onload = ok; s.onerror = ko; document.head.appendChild(s); }); }
  function charger() {
    if (!fb) fb = script("app").then(function () { return Promise.all([script("auth"), script("firestore")]); }).then(function () { if (!firebase.apps.length) firebase.initializeApp(CFG); return firebase; });
    fb.catch(function () { fb = null; }); return fb;
  }
  function compte() { return charger().then(function (f) { return new Promise(function (ok) { var off = f.auth().onAuthStateChanged(function (u) { off(); ok(u); }); }); }); }
  // Une personne, un compte : si un autre compte est connecté, les données de cet appareil ne partent pas chez lui.
  var session = null;
  function ouvrirSession() { if (!session) session = ls(CLE) ? compte().then(function (u) { return u && u.uid === ls(CLE) ? u : null; }).catch(function () { return null; }) : Promise.resolve(null); return session; }
  function garde(p) { return p.catch(function (e) { throw { code: e.code === "permission-denied" ? "not_granted" : e.code === "resource-exhausted" ? "quota_exceeded" : e.code, message: e.message }; }); }
  function chemin(p) { return p.replace(/^data\//, APP + "/"); }
  function docu(d) { return { get: function () { return garde(d.get()); }, set: function (v) { return garde(d.set(v)); }, "delete": function () { return garde(d.delete()); }, onSnapshot: function (f, e) { return d.onSnapshot(f, e || function () {}); } }; }
  function base(fs) { return { doc: function (p) { return docu(fs.doc(chemin(p))); }, collection: function (p) { var c = fs.collection(chemin(p)); return { doc: function (i) { return docu(c.doc(i)); }, onSnapshot: function (f, e) { return c.onSnapshot({ includeMetadataChanges: false }, f, e || function () {}); } }; } }; }

  // ---------- Dictée ----------
  function dictee() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return null;
    var mobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
    var P = [], F = [], S = [], veut = false, actif = false, rec = null, fige = 0, vides = 0, secours = 0;
    function dire(L, x) { L.forEach(function (f) { f(x); }); }
    function fin(r) { clearTimeout(fige); clearTimeout(secours); veut = false; rec = null; if (actif) { actif = false; dire(S, { state: "idle", reason: r }); } }
    function lancer(langue, ok, ko) {
      var r = rec = new SR(), texte = "", lu = 0, t0 = Date.now(), raison = "", parti = false;
      r.lang = langue; r.interimResults = true; r.continuous = !mobile; r.maxAlternatives = 1;
      r.onstart = function () { if (!actif) { actif = true; dire(S, { state: "listening" }); } if (ok) { ok(); ok = ko = null; } };
      r.onresult = function (e) {
        var i, t, tout = ""; clearTimeout(fige); vides = 0; parti = true;
        for (i = mobile ? 0 : lu; i < e.results.length; i++) {
          t = e.results[i][0].transcript;
          if (!mobile && e.results[i].isFinal) { lu = i + 1; tout = ""; dire(P, { text: "" }); dire(F, { text: " " + t.trim() }); }
          else tout = t.trim().indexOf(tout.trim()) === 0 ? t : tout + " " + t; // Android répète parfois le début de la phrase
        }
        texte = tout.trim(); if (!texte) return;
        dire(P, { text: " " + texte });
        // Sans mot nouveau pendant 1,3 seconde, on fige la phrase : sinon elle pourrait revenir dans l'idée suivante.
        fige = setTimeout(function () { try { r.stop(); } catch (x) {} }, 1300);
      };
      r.onerror = function (e) {
        var m = { "not-allowed": "not_granted", "service-not-allowed": "not_granted", "audio-capture": "unavailable", "language-not-supported": "unavailable", network: "upstream_error" }[e.error];
        if (m) { raison = m; veut = false; if (ko) { ko({ code: m }); ok = ko = null; actif = true; } }
      };
      r.onend = function () {
        clearTimeout(fige); if (rec !== r) return;
        if (texte) { dire(P, { text: "" }); dire(F, { text: " " + texte }); texte = ""; }
        if (!parti && Date.now() - t0 < 400 && ++vides > 4) { raison = "unavailable"; veut = false; }
        if (veut && !document.hidden) setTimeout(function () { if (veut) { try { lancer(langue); } catch (x) { fin("unavailable"); } } }, 60); else fin(raison || "stopped");
      };
      r.start();
    }
    document.addEventListener("visibilitychange", function () { if (document.hidden && actif) api.stop(); });
    var api = {
      start: function (o) { if (rec) return Promise.resolve(); veut = true; vides = 0; var l = o && o.language || "fr"; if (l === "fr") l = "fr-FR"; return new Promise(function (ok, ko) { try { lancer(l, ok, ko); } catch (e) { rec = null; veut = false; ko(e); } }); },
      stop: function () { veut = false; if (!rec) { fin("stopped"); return Promise.resolve(); } try { rec.stop(); } catch (e) {} clearTimeout(secours); secours = setTimeout(function () { fin("stopped"); }, 2000); return Promise.resolve(); },
      active: function () { return actif; }, onPartial: function (f) { P.push(f); }, onFinal: function (f) { F.push(f); }, onState: function (f) { S.push(f); }
    };
    return api;
  }

  function enregistrer(nom, blob) { var a = document.createElement("a"), u = URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob], { type: "text/plain;charset=utf-8" })); a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 20000); return Promise.resolve(); }
  window.claude = { use: function (n) {
    if (n === "dictation") return Promise.resolve(dictee());
    if (n === "downloads") return Promise.resolve({ save: function (o) { return enregistrer(o.filename, o.data); } });
    if (n === "db" || n === "user") return ouvrirSession().then(function (u) { return !u ? null : n === "db" ? base(firebase.firestore()) : { id: function () { return Promise.resolve(u.uid); } }; });
    return Promise.resolve(null);
  } };

  // ---------- Fenêtre « Mes données » ----------
  function dit(t) { $("ptMsg").textContent = t; }
  function dessiner() {
    var on = !!ls(CLE); $("ptLigne").textContent = on ? "Ne plus sauvegarder en ligne" : "Sauvegarder en ligne"; $("ptEtat").textContent = on ? "Sauvegarde en ligne activée." : "Tout est gardé sur cet appareil seulement.";
    $("ptInst").hidden = matchMedia("(display-mode: standalone)").matches || navigator.standalone || !(invite || /iPhone|iPad/.test(navigator.userAgent));
    if (on) ouvrirSession().then(function (u) { if (!u) $("ptEtat").textContent = "Sauvegarde en ligne en pause : connexion à refaire."; if (!u) $("ptLigne").textContent = "Se reconnecter"; });
  }
  function enLigne() {
    if (ls(CLE) && $("ptLigne").textContent !== "Se reconnecter") { ls(CLE, null); location.reload(); return; }
    dit("Connexion…");
    charger().then(function (f) {
      var u = f.auth().currentUser, p = new f.auth.GoogleAuthProvider();
      return u ? u : f.auth().signInWithPopup(p).then(function (r) { return r.user; });
    }).then(function (u) {
      return firebase.firestore().doc(APP + "/users/" + u.uid + "/essai").get({ source: "server" }).then(function () { ls(CLE, u.uid); location.reload(); });
    }).catch(function (e) {
      var c = e && e.code || "";
      dit(/popup-blocked|operation-not-supported/.test(c) ? "La fenêtre Google a été bloquée. Connecte-toi d’abord sur La Clairière, puis reviens ici." : /popup-closed|cancelled-popup/.test(c) ? "Connexion annulée." :
        c === "permission-denied" ? (APP === "spm" ? "Refusé : la sauvegarde en ligne du carnet est réservée à l’administratrice du site, et il faut que les règles Firebase soient publiées. Tes données restent sur cet appareil." : "Refusé : les règles Firebase du site ne sont pas encore publiées. Tes idées restent sur cet appareil.") : "La connexion n’a pas marché" + (c ? " (" + c + ")" : "") + ".");
    });
  }
  function importer(t) { var o; try { o = JSON.parse(t); } catch (e) { dit("Je ne reconnais pas ces données."); return; } if (!o || o.app !== APP) { dit("Ces données ne viennent pas de cette appli."); return; } dit(D.importer(o) + "."); $("ptTexte").value = ""; }
  function fenetre() {
    var st = document.createElement("style");
    st.textContent = "#pt{border:0;border-radius:22px;background:#fff;color:#1d1430;width:min(460px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;padding:22px;font-size:17px;line-height:1.4}#pt::backdrop{background:#000a}#pt h2{margin:0 0 4px;font-size:24px;color:inherit;letter-spacing:0;text-transform:none}#pt p{margin:0 0 12px;color:inherit;font-size:16px}#pt button,#pt label{display:flex;align-items:center;justify-content:center;width:100%;min-height:52px;border:0;border-radius:26px;background:#ece7f4;color:#1d1430;font:inherit;font-weight:600;margin:8px 0 0;padding:6px 16px;cursor:pointer}#pt button.f{background:#1d1430;color:#fff}#pt textarea#ptTexte{width:100%;height:68px;min-height:0;border:2px solid #b9b0c9;border-radius:14px;padding:10px;font:inherit;font-size:16px;margin-top:20px;background:#fff;color:#1d1430;display:block}#pt input{position:absolute;opacity:0;width:1px;height:1px}#pt :focus-visible,#pt label:focus-within{outline:3px solid #7b4fe0;outline-offset:2px}#ptMsg{min-height:24px;margin:12px 0 0!important;font-weight:600}#pt [hidden]{display:none}#pt .x{background:none;text-decoration:underline;text-underline-offset:4px;font-weight:500}#pt a{color:inherit}";
    document.head.appendChild(st); dlg = document.createElement("dialog"); dlg.id = "pt"; dlg.setAttribute("aria-labelledby", "ptT");
    dlg.innerHTML = '<h2 id="ptT">Mes données</h2><p id="ptEtat"></p><button type="button" id="ptInst" class="f">Installer l’appli</button><button type="button" id="ptLigne" class="f"></button><button type="button" id="ptDl">Télécharger une copie</button><textarea id="ptTexte" aria-label="Données à coller" placeholder="Colle ici les données copiées dans Claude"></textarea><button type="button" id="ptCol">Ajouter ce que j’ai collé</button><label>Ajouter depuis une copie<input type="file" id="ptFic" accept=".json,application/json,text/plain"></label><p id="ptMsg" role="status"></p><button type="button" class="x" id="ptX">Fermer</button><p style="text-align:center;margin:0"><a href="../a-propos/#confidentialite">Confidentialité</a> · <a href="../">Toutes les applis</a></p>';
    document.body.appendChild(dlg);
    $("ptX").onclick = function () { dlg.close(); }; dlg.onclick = function (e) { if (e.target === dlg) dlg.close(); };
    $("ptLigne").onclick = enLigne; $("ptCol").onclick = function () { importer($("ptTexte").value); };
    $("ptDl").onclick = function () { var o = D.exporter(); o.app = APP; enregistrer(APP + "-" + new Date().toISOString().slice(0, 10) + ".json", new Blob([JSON.stringify(o)], { type: "application/json" })); dit("Copie téléchargée."); };
    $("ptFic").onchange = function (e) { var f = e.target.files[0]; if (f) f.text().then(importer); e.target.value = ""; };
    $("ptInst").onclick = function () { if (invite) { invite.prompt(); invite = null; dessiner(); } else dit("Dans Safari : Partager, puis « Sur l’écran d’accueil »."); };
  }
  window.PONT = { brancher: function (d) { D = d; }, ouvrir: function () { if (!dlg) fenetre(); dit(""); dessiner(); dlg.showModal(); } };
  addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); invite = e; if (dlg && dlg.open) dessiner(); });
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
