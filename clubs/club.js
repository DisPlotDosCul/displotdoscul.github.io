// Moteur commun de La Clairière (musiques) et du Chapiteau (spectacles) : conseils entre amis, sur le modèle du Ciné-club.
// Même projet Firebase que le Ciné-club : même compte, même pseudo, mêmes amis, mêmes blocages, mêmes signalements.
// Chaque page définit window.CLUB (textes, recherche, présentation des cartes) avant de charger ce fichier.
(function(){
  "use strict";
  var C = window.CLUB;
  var CFG = { apiKey:"AIzaSyAjvzP8i2UYZxJqfJUygmCq1jo3sSoVZys", authDomain:"cineclub-displotdoscul.firebaseapp.com", projectId:"cineclub-displotdoscul",
    storageBucket:"cineclub-displotdoscul.firebasestorage.app", messagingSenderId:"638647051579", appId:"1:638647051579:web:32ea9cf25fb3ece88e431e" };
  var $ = function(id){ return document.getElementById(id); };
  var esc = C.esc = function(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c]; }); };
  var url = C.url = function(u){ u = String(u || "").trim(); return /^https:\/\/[^\s"'<>]+$/i.test(u) ? u : ""; };
  var norm = C.norm = function(s){ return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };
  function ls(k, v){ try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) {} return null; }
  var ONGLETS = C.onglets, tab = ls(C.id + "Onglet");
  if (!ONGLETS.some(function(o){ return o[0] === tab; })) tab = ONGLETS[0][0];
  var S = C.S = { uid:"", moi:null, profils:{}, recos:{}, avis:{}, masques:{}, etat:"charge", filtre:"tous", qui:"", passes:false };
  var auth = null, fs = null, Q = [{}, {}, {}], AQ = [{}, {}, {}], vu = ls(C.id + "Vu") || new Date().toISOString(), choix = null;
  if (!ls(C.id + "Vu")) ls(C.id + "Vu", vu);

  function nom(u){ return u === S.uid ? "Toi" : (S.profils[u] && S.profils[u].pseudo) || "Un membre"; }
  function amis(){ return ((S.moi || {}).amis || []).filter(function(u){ return S.profils[u]; }); }
  function bloque(u){ return ((S.moi || {}).bloques || []).indexOf(u) >= 0 || (u !== S.uid && (S.profils[u] || {}).bulle); }
  // À qui on peut conseiller : mêmes réglages que dans le Ciné-club (bulle, blocage, « qui peut m'envoyer des conseils »).
  function joignable(u){ var p = S.profils[u] || {}, r = p.recoit || "tous"; return u !== S.uid && !p.bulle && !bloque(u) && (p.bloques || []).indexOf(S.uid) < 0 && (r === "tous" || (r === "amis" && (p.amis || []).indexOf(S.uid) >= 0)); }
  function quand(iso){ var m = Math.round((Date.now() - Date.parse(iso)) / 6e4); if (isNaN(m)) return ""; if (m < 2) return "à l’instant"; if (m < 60) return "il y a " + m + " min"; if (m < 1440) return "il y a " + Math.round(m / 60) + " h"; if (m < 43200) return "il y a " + Math.round(m / 1440) + " j"; return new Date(iso).toLocaleDateString("fr-FR", { day:"numeric", month:"short", year:"numeric" }); }
  var tt = 0; function dit(t){ var n = $("dit"), f = $("feuille"); (f.open ? f : document.body).appendChild(n); n.textContent = t; n.hidden = false; clearTimeout(tt); tt = setTimeout(function(){ n.hidden = true; }, 3800); } C.dit = dit;
  function liste(){ return Object.keys(S.recos).map(function(k){ return S.recos[k]; }).filter(function(r){ return !bloque(r.uid) && !S.masques[C.col + "_" + r.id]; }).sort(function(a, b){ return String(b.ajout).localeCompare(String(a.ajout)); }); }
  function avisDe(id){ return Object.keys(S.avis).map(function(k){ return S.avis[k]; }).filter(function(a){ return a.reco === id && !bloque(a.uid); }); }
  function monAvis(id){ return S.avis[id + "__" + S.uid] || {}; }

  // ---------- Affichage ----------
  function carte(r){
    var m = monAvis(r.id), A = avisDe(r.id), moi = r.uid === S.uid, neuf = !moi && r.ajout > vu && r.vis !== "moi";
    var tete = r.vis === "moi" ? "Gardé pour toi" : moi ? "Ton conseil" + (r.vis === "tous" ? "" : r.vis === "amis" ? " à tes amis" : " à " + r.lect.map(nom).join(", ")) : "<button type=\"button\" class=\"qui\" data-qui=\"" + esc(r.uid) + "\">" + esc(nom(r.uid)) + "</button> " + (r.vis === "qqn" ? "te conseille" : "conseille");
    var bt = r.vis === "moi" ? "" : moi ? "" : '<div class="votes">' + C.votes.map(function(v){ return '<button type="button" data-vote="' + v[0] + '" aria-pressed="' + (m.v === v[0]) + '">' + v[1] + "</button>"; }).join("") + "</div>";
    var env = r.vis === "moi" || moi ? "" : '<button type="button" class="env" data-envie aria-pressed="' + !!m.e + '">' + (m.e ? "✓ " : "+ ") + C.envie + "</button>";
    var res = C.votes.concat([["_e", C.envieNoms]]).map(function(v){ var L = A.filter(function(a){ return v[0] === "_e" ? a.e : a.v === v[0]; }); return L.length ? "<li><b>" + (v[2] || v[1]) + "</b> " + L.map(function(a){ return esc(nom(a.uid)); }).join(", ") + "</li>" : ""; }).join("");
    var mots = A.filter(function(a){ return a.mot; }).map(function(a){ return "<li>" + '<b>' + esc(nom(a.uid)) + "</b> " + esc(a.mot) + "</li>"; }).join("");
    return '<article class="c' + (neuf ? " neuf" : "") + '" data-id="' + esc(r.id) + '"><p class="tete"><span>' + tete + "</span><small>" + (neuf ? "Nouveau · " : "") + quand(r.ajout) + "</small></p>" +
      C.corps(r) + (r.mot ? '<p class="mot">' + esc(r.mot).replace(/ ([?!:;»])/g, "\u00a0$1") + "</p>" : "") +
      bt + '<div class="pied">' + env + (r.vis === "moi" ? "" : '<button type="button" data-rep>Répondre</button>') +
      (moi ? '<button type="button" data-ote>' + (r.vis === "moi" ? "Retirer" : "Supprimer") + "</button>" : '<button type="button" data-signale aria-label="Signaler">⚑</button>') + "</div>" +
      (res || mots ? '<ul class="avis">' + res + mots + "</ul>" : "") + "</article>";
  }
  function porte(){
    if (S.etat === "charge") return '<p class="vide">Un instant…</p>';
    if (S.etat === "panne") return '<div class="vide"><p>' + (S.uid ? "La connexion a marché, mais les données n’arrivent pas." : "La page n’arrive pas à joindre le serveur. Vérifie le réseau, ou un bloqueur de publicités.") + (S.code ? " (" + esc(S.code) + ")" : "") + '</p><button type="button" class="gros" onclick="location.reload()">Réessayer</button></div>';
    if (!S.uid && S.mail) return '<form class="vide porte" id="colleF"><h2>Regarde tes e-mails</h2><p>Un lien est parti à <b>' + esc(S.mail) + "</b> (regarde aussi les indésirables). Touche-le sur cet appareil.</p>" + (S.aide ? '<p id="aide" role="alert">' + esc(S.aide) + "</p>" : "") + '<label for="lienrecu">Il s’ouvre ailleurs ? Copie-le et colle-le ici</label><input id="lienrecu" type="text" inputmode="url" autocomplete="off" required><button class="gros">Entrer</button><button type="button" class="lien" data-retour>Changer d’adresse</button></form>';
    if (!S.uid) return '<form class="vide porte" id="entre"><h2>Entrer</h2><p>Le même compte que le Ciné-club.</p>' + (S.aide ? '<p id="aide" role="alert">' + esc(S.aide) + "</p>" : "") + '<button type="button" class="gros" data-google>Continuer avec Google</button><p>ou</p><label for="mail">Recevoir un lien par e-mail</label><input id="mail" type="email" autocomplete="email" placeholder="toi@exemple.fr" required><button class="gros creux">Envoyer le lien</button></form>';
    if (!S.moi) return '<form class="vide porte" id="pseudoF"><h2>Ton prénom ou pseudo</h2><label for="pseudo">C’est le nom que verront tes amis</label><input id="pseudo" maxlength="30" autocomplete="nickname" required><button class="gros">Entrer</button></form>';
    if (S.etat === "ferme") return '<div class="vide"><h2>Connexion réussie</h2><p>Il reste une étape côté administratrice : publier les règles de la base dans Firebase. Les conseils s’ouvriront aussitôt.</p></div>';
    return "";
  }
  function fil(){
    var p = porte(); if (p) return p;
    var L = liste().filter(function(r){ return r.vis !== "moi"; }), A = amis();
    if (S.qui) L = L.filter(function(r){ return r.uid === S.qui; });
    else if (S.filtre === "moi") L = L.filter(function(r){ return r.uid !== S.uid && r.vis === "qqn"; });
    else if (S.filtre === "amis") L = L.filter(function(r){ return A.indexOf(r.uid) >= 0; });
    var vieux = C.passe ? L.filter(C.passe) : []; if (C.passe && !S.passes) L = L.filter(function(r){ return !C.passe(r); });
    S.file = L;
    var h = S.qui ? '<div class="filtres"><button type="button" data-filtre="tous">← Tout le fil</button><b>' + esc(nom(S.qui)) + "</b></div>"
      : '<div class="filtres">' + [["tous", "Tout"], ["moi", "Pour moi"], ["amis", "Mes amis"]].map(function(f){ return '<button type="button" data-filtre="' + f[0] + '" aria-pressed="' + (S.filtre === f[0]) + '">' + f[1] + "</button>"; }).join("") + (C.enTeteFil ? C.enTeteFil(L) : "") + "</div>";
    h += L.length ? '<div class="pile">' + L.map(carte).join("") + "</div>" : '<div class="vide"><h2>' + (S.filtre === "moi" ? "Rien pour toi pour l’instant" : S.filtre === "amis" && !A.length ? "Pas encore d’amis ici" : C.videTitre) + "</h2><p>" + (S.filtre === "amis" && !A.length ? "Les demandes d’ami se font dans le Ciné-club, onglet Communauté." : C.videTexte) + "</p></div>";
    if (vieux.length) h += '<button type="button" class="lien" data-passes>' + (S.passes ? "Cacher les spectacles passés" : "Voir aussi les spectacles passés (" + vieux.length + ")") + "</button>";
    return h;
  }
  function maListe(){
    var p = porte(); if (p) return p;
    var L = liste().filter(function(r){ return r.vis === "moi" ? r.uid === S.uid : monAvis(r.id).e; });
    S.file = L;
    return L.length ? '<div class="pile">' + L.map(carte).join("") + "</div>" : '<div class="vide"><h2>Ta liste est vide</h2><p>' + C.videListe + "</p></div>";
  }
  function membres(){
    var p = porte(); if (p) return p;
    var A = amis(), L = Object.keys(S.profils).filter(function(u){ return S.profils[u].pseudo && !bloque(u); }), n = {};
    liste().forEach(function(r){ if (r.vis !== "moi") n[r.uid] = (n[r.uid] || 0) + 1; });
    L.sort(function(a, b){ return (A.indexOf(b) >= 0) - (A.indexOf(a) >= 0) || (n[b] || 0) - (n[a] || 0) || nom(a).localeCompare(nom(b)); });
    return '<ul class="gens">' + L.map(function(u){ return '<li><button type="button" data-qui="' + esc(u) + '"><i aria-hidden="true">' + esc((S.profils[u].pseudo || "?")[0]) + "</i><b>" + esc(S.profils[u].pseudo) + (u === S.uid ? " (toi)" : "") + "</b><small>" + (A.indexOf(u) >= 0 ? "ami · " : "") + (n[u] ? n[u] + " conseil" + (n[u] > 1 ? "s" : "") : "pas encore de conseil") + "</small></button></li>"; }).join("") + "</ul>" +
      '<div class="rang"><button type="button" class="gros" data-invite>Inviter un ami</button><a class="gros creux" href="../carnet-de-films/">Gérer mes amis (Ciné-club)</a><button type="button" class="lien" data-sortir>Me déconnecter</button></div>';
  }
  function peint(){
    var n = liste().filter(function(r){ return r.uid !== S.uid && r.ajout > vu && r.vis !== "moi"; }).length;
    $("nav").innerHTML = ONGLETS.map(function(o){ return '<button type="button" data-tab="' + o[0] + '"' + (o[0] === tab ? ' aria-current="page"' : "") + ">" + o[1] + (o[0] === "fil" && n && tab !== "fil" ? " <em>" + n + "</em>" : "") + "</button>"; }).join("");
    var v = $("vue"), a = document.activeElement;
    if (a && v.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { attente = true; return; }
    if (tab === "affiche") { C.affiche(v); return; }
    v.innerHTML = tab === "fil" ? fil() : tab === "liste" ? maListe() : membres();
    if (C.apres) C.apres();
  }
  var attente = false; C.peint = peint;
  document.addEventListener("focusout", function(){ setTimeout(function(){ if (attente) { attente = false; peint(); } }, 150); });
  function va(t){ tab = t; ls(C.id + "Onglet", t); if (t === "fil") setTimeout(function(){ ls(C.id + "Vu", new Date().toISOString()); }, 1500); peint(); var y = $("nav").offsetTop; if (scrollY > y) scrollTo(0, y); }

  // ---------- Conseiller ----------
  var T = 0, cherche = 0, dernier = [];
  function ouvre(h){ var f = $("feuille"); $("feuilleIn").innerHTML = h; if (!f.open) f.showModal(); f.scrollTop = 0; }
  function ferme(){ if ($("feuille").open) $("feuille").close(); choix = null; }
  C.conseille = function(it){
    if (it) { choix = it; return composer(); }
    ouvre('<h2>' + C.demande + '</h2><input id="q" type="search" placeholder="' + esc(C.exemple) + '" autocomplete="off" aria-label="Chercher"><div id="res"></div><button type="button" class="lien" data-main>Pas trouvé ? L’ajouter à la main</button>');
    $("q").focus();
  };
  function chercher(q){
    clearTimeout(T); var n = ++cherche, r = $("res");
    if (q.trim().length < 2) { r.innerHTML = ""; return; }
    if (url(q)) { r.innerHTML = '<button type="button" class="r" data-mainlien><span><b>Utiliser ce lien</b><small>' + esc(q.trim()) + "</small></span></button>"; return; }
    T = setTimeout(function(){ r.innerHTML = '<p class="vide">Je cherche…</p>';
      C.chercher(q.trim()).then(function(L){ if (n !== cherche || !$("res")) return; dernier = L;
        $("res").innerHTML = L.length ? L.map(function(x, i){ return '<button type="button" class="r" data-r="' + i + '">' + (url(x.img) ? '<img alt="" loading="lazy" referrerpolicy="no-referrer" src="' + esc(x.img) + '">' : "") + "<span><b>" + esc(x.titre) + "</b><small>" + esc(C.sous(x)) + "</small></span></button>"; }).join("") : '<p class="vide">Rien trouvé avec ces mots.</p>';
      }, function(){ if (n === cherche && $("res")) $("res").innerHTML = '<p class="vide">La recherche ne répond pas. Tu peux l’ajouter à la main.</p>'; });
    }, 320);
  }
  function main(lien){
    ouvre('<form id="mainF"><h2>Ajouter à la main</h2>' + C.champs.map(function(c){ return '<label for="m-' + c[0] + '">' + c[1] + '</label><input id="m-' + c[0] + '" type="' + (c[2] || "text") + '"' + (c[3] ? " required" : "") + (c[2] === "url" ? ' pattern="https://.+" placeholder="https://"' : ' maxlength="200"') + (c[0] === "lien" && lien ? ' value="' + esc(lien) + '"' : "") + ">"; }).join("") + '<button class="gros">Continuer</button></form>');
  }
  function composer(){
    var pr = porte(); if (pr) { ouvre(pr); return; }
    var A = amis(), G = Object.keys(S.profils).filter(joignable).sort(function(a, b){ return (A.indexOf(b) >= 0) - (A.indexOf(a) >= 0) || nom(a).localeCompare(nom(b)); }), bulle = S.moi.bulle;
    var ch = function(v, t, on){ return '<label class="p"><input type="radio" name="vis" value="' + v + '"' + (on ? " checked" : "") + "><span>" + t + "</span></label>"; };
    ouvre('<form id="compF"><div class="apercu">' + C.corps(choix, true) + '</div><label for="mot">Ton mot</label><textarea id="mot" rows="3" maxlength="500" placeholder="' + esc(C.exempleMot) + '"></textarea><fieldset><legend>Pour qui ?</legend><div class="ps">' +
      (bulle ? "" : ch("tous", "Tout le club", true) + (A.length ? ch("amis", "Mes amis") : "") + (G.length ? ch("qqn", "Quelqu’un") : "")) + ch("moi", "Juste moi", bulle) + '</div><div class="ps" id="gens" hidden>' +
      G.map(function(u){ return '<label class="p"><input type="checkbox" name="u" value="' + esc(u) + '"><span>' + esc(nom(u)) + "</span></label>"; }).join("") + '</div></fieldset><button class="gros" id="go">Conseiller</button></form>');
  }
  var CLES = ["titre", "par", "img", "lien", "ref", "genre", "lieu", "ville", "debut", "fin", "prix"];
  function envoie(){
    var vis = (document.querySelector("[name=vis]:checked") || {}).value || "moi", lect = vis === "amis" ? amis().filter(function(u){ return !bloque(u); }) : vis === "qqn" ? [].map.call(document.querySelectorAll("[name=u]:checked"), function(x){ return x.value; }) : [];
    if (vis === "qqn" && !lect.length) { dit("Choisis au moins une personne."); return; }
    var o = { uid:S.uid, vis:vis, lect:lect, mot:$("mot").value.trim().slice(0, 500), ajout:new Date().toISOString() };
    CLES.forEach(function(k){ o[k] = String(choix[k] || "").slice(0, k === "img" || k === "lien" ? 600 : 200); }); o.img = url(o.img); o.lien = url(o.lien);
    $("go").disabled = true;
    fs.collection(C.col).add(o).then(function(){ ferme(); dit(vis === "moi" ? "C’est dans ta liste." : "C’est parti."); va(vis === "moi" ? "liste" : "fil"); }, function(){ if ($("go")) $("go").disabled = false; dit("Pas envoyé, réessaie dans un instant."); });
  }
  function note(id, ch){
    var r = S.recos[id], m = monAvis(id), o = { uid:S.uid, reco:id, vis:r.vis, lect:r.vis === "tous" ? [] : r.lect.concat([r.uid]), v:m.v || "", e:!!m.e, mot:m.mot || "", ajout:new Date().toISOString() };
    for (var k in ch) o[k] = ch[k];
    S.avis[id + "__" + S.uid] = o; peint();
    return fs.collection(C.avis).doc(id + "__" + S.uid).set(o).catch(function(){ dit("Pas enregistré, réessaie dans un instant."); });
  }
  function partage(){
    var u = location.origin + location.pathname, t = C.invitation;
    if (navigator.share) navigator.share({ title:C.nom, text:t, url:u }).catch(function(){});
    else navigator.clipboard.writeText(t + " " + u).then(function(){ dit("Lien copié."); }, function(){ dit(u); });
  }

  // ---------- Gestes ----------
  document.addEventListener("click", function(e){
    var b = e.target.closest("button,[data-ferme]"); if (!b) return; var D = b.dataset, art = b.closest("article"), id = art && art.dataset.id, r = id && S.recos[id];
    if (D.tab) { S.qui = ""; va(D.tab); }
    else if (D.conseille !== undefined) C.conseille();
    else if (D.ferme !== undefined) ferme();
    else if (D.filtre) { S.qui = ""; S.filtre = D.filtre; peint(); }
    else if (D.qui) { S.qui = D.qui; va("fil"); }
    else if (D.passes !== undefined) { S.passes = !S.passes; peint(); }
    else if (D.invite !== undefined) partage();
    else if (D.sortir !== undefined) auth.signOut();
    else if (D.google !== undefined) google();
    else if (D.retour !== undefined) { S.mail = ""; S.aide = ""; peint(); }
    else if (D.r) { C.conseille(dernier[+D.r]); }
    else if (D.main !== undefined) main();
    else if (D.mainlien !== undefined) main($("q").value.trim());
    else if (D.vote && r) note(id, { v:monAvis(id).v === D.vote ? "" : D.vote });
    else if (D.envie !== undefined && r) note(id, { e:!monAvis(id).e });
    else if (D.rep !== undefined && r) ouvre('<form id="repF" data-id="' + esc(id) + '"><h2>Répondre</h2><textarea id="rep" rows="4" maxlength="500" aria-label="Ta réponse">' + esc(monAvis(id).mot || "") + '</textarea><button class="gros">Envoyer</button></form>');
    else if (D.ote !== undefined && r) { if (!D.sur) { D.sur = 1; b.textContent = "Confirmer"; return; } fs.collection(C.col).doc(id).delete().catch(function(){ dit("Pas supprimé, réessaie."); }); }
    else if (D.signale !== undefined && r) ouvre('<form id="sigF" data-id="' + esc(id) + '"><h2>Signaler ce conseil</h2><p>' + esc(nom(r.uid)) + " : « " + esc(r.titre) + ' »</p><label class="p"><input type="checkbox" id="blk"><span>Ne plus rien voir de ' + esc(nom(r.uid)) + '</span></label><button class="gros">Signaler</button></form>');
    else if (C.clic) C.clic(b, r || null);
  });
  document.addEventListener("input", function(e){ if (e.target.id === "q") chercher(e.target.value); });
  document.addEventListener("change", function(e){ if (e.target.name === "vis") { $("gens").hidden = e.target.value !== "qqn"; $("go").textContent = e.target.value === "moi" ? "Garder" : "Conseiller"; } });
  document.addEventListener("submit", function(e){
    e.preventDefault(); var f = e.target;
    if (f.id === "mainF") { var o = {}; C.champs.forEach(function(c){ o[c[0]] = $("m-" + c[0]).value.trim(); }); choix = C.manuel ? C.manuel(o) : o; composer(); }
    else if (f.id === "compF") envoie();
    else if (f.id === "repF") { var t = $("rep").value.trim(), i = f.dataset.id; ferme(); if (S.recos[i].uid === S.uid || t || monAvis(i).mot) note(i, { mot:t }); }
    else if (f.id === "sigF") { var r = S.recos[f.dataset.id], blk = $("blk").checked; fs.collection("signalements").add({ uid:S.uid, type:C.col, cible:r.id, auteur:r.uid, extrait:(r.titre + " : " + r.mot).slice(0, 140), ajout:new Date().toISOString() }).then(function(){ return blk ? fs.collection("profils").doc(S.uid).update({ bloques:firebase.firestore.FieldValue.arrayUnion(r.uid) }) : null; }).then(function(){ ferme(); dit("Merci, c’est signalé."); }, function(){ dit("Pas envoyé, réessaie."); }); }
    else if (f.id === "entre") lien($("mail").value.trim());
    else if (f.id === "colleF") colle($("lienrecu").value);
    else if (f.id === "pseudoF") pseudo($("pseudo").value.trim().replace(/\s+/g, " ").slice(0, 30));
  });
  $("feuille").addEventListener("click", function(e){ if (e.target === this) ferme(); });

  // ---------- Compte (celui du Ciné-club) ----------
  // Pas de signInWithRedirect : le site et authDomain sont deux domaines différents, et les navigateurs récents (stockage cloisonné)
  // perdent alors la connexion au retour, sans erreur. Si la fenêtre est bloquée, on le dit et on propose l'e-mail.
  function google(){
    S.aide = ""; var p = new firebase.auth.GoogleAuthProvider();
    auth.signInWithPopup(p).catch(function(e){
      var c = (e && e.code) || "";
      if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return;
      aide(c === "auth/popup-blocked" || c === "auth/operation-not-supported-in-this-environment" ? "Ton navigateur a bloqué la fenêtre Google. Autorise les fenêtres pour ce site, ou passe par l’e-mail juste en dessous."
        : c === "auth/network-request-failed" ? "Google n’a pas répondu. Vérifie le réseau, ou un bloqueur de publicités."
        : "La connexion Google n’a pas marché. Passe par l’e-mail juste en dessous. (" + c.replace("auth/", "") + ")");
    });
  }
  function aide(t){ S.aide = t; peint(); var n = $("aide"); if (n) n.scrollIntoView({ block:"center" }); else dit(t); }
  // Le lien reçu s'ouvre parfois dans le navigateur de la messagerie, où la page d'origine ne voit pas la connexion : on peut le coller ici.
  function colle(u){
    u = u.trim(); if (!auth.isSignInWithEmailLink(u)) { aide("Ce n’est pas le lien de connexion : dans l’e-mail, reste appuyé sur le lien, puis « Copier l’adresse du lien »."); return; }
    auth.signInWithEmailLink(S.mail || ls("ccEmail") || "", u).then(function(){ ls("ccEmail", null); }, function(e){ aide(e && e.code === "auth/invalid-email" ? "L’adresse ne correspond pas à celle qui a reçu le lien." : "Ce lien a déjà servi ou a expiré : demande un nouveau lien."); });
  }
  function lien(m){ dit("Envoi du lien…"); auth.sendSignInLinkToEmail(m, { url:location.origin + location.pathname, handleCodeInApp:true }).then(function(){ ls("ccEmail", m); S.mail = m; S.aide = ""; peint(); dit("C’est envoyé à " + m + "."); }, function(e){ var c = (e && e.code) || ""; aide(c === "auth/invalid-email" ? "Cette adresse n’est pas valide." : c === "auth/quota-exceeded" || c === "auth/too-many-requests" ? "Trop d’envois aujourd’hui : essaie avec Google, ou demain." : "Le lien n’a pas pu partir. (" + c.replace("auth/", "") + ")"); }); }
  function pseudo(p){
    if (!p) return; p = p[0].toUpperCase() + p.slice(1);
    if (Object.keys(S.profils).some(function(u){ return norm(S.profils[u].pseudo || "") === norm(p); })) { dit("Ce pseudo est déjà pris : choisis-en un un peu différent."); return; }
    var pid = "m_" + S.uid; fs.collection("profils").doc(S.uid).set({ pseudo:p, pid:pid, slug:pid, rep:{}, liste:{}, cree:new Date().toISOString() }).catch(function(){ dit("Pas enregistré, réessaie."); });
  }
  var ecoute = false;
  function ecouter(){
    if (ecoute) return; ecoute = true;
    var fusion = function(a){ return Object.assign({}, a[0], a[1], a[2]); };
    var suivre = function(col, tas, cle){ [["vis", "==", "tous"], ["lect", "array-contains", S.uid], ["uid", "==", S.uid]].forEach(function(q, i){
      fs.collection(col).where(q[0], q[1], q[2]).onSnapshot(function(s){ var m = {}; s.docs.forEach(function(x){ m[x.id] = Object.assign({ lect:[] }, x.data(), { id:x.id }); }); tas[i] = m; S[cle] = fusion(tas); if (S.etat === "charge" || S.etat === "ferme") S.etat = "pret"; peint(); },
        function(e){ if (cle === "recos") { S.code = (e && e.code) || ""; S.etat = S.code === "permission-denied" ? "ferme" : "panne"; peint(); } }); }); };
    suivre(C.col, Q, "recos"); suivre(C.avis, AQ, "avis");
    fs.collection("masques").onSnapshot(function(s){ S.masques = {}; s.docs.forEach(function(x){ S.masques[x.id] = 1; }); peint(); }, function(){});
  }
  function demarre(){
    if (!window.firebase || !firebase.initializeApp) { S.etat = "panne"; peint(); return; }
    firebase.initializeApp(CFG); auth = firebase.auth(); fs = firebase.firestore(); auth.languageCode = "fr";
    try { fs.enablePersistence({ synchronizeTabs:true }).catch(function(){}); } catch (e) {}
    var L = Promise.resolve();
    if (auth.isSignInWithEmailLink(location.href)) { var m = ls("ccEmail") || prompt("Pour terminer la connexion, écris ton adresse e-mail :") || ""; L = (m ? auth.signInWithEmailLink(m.trim(), location.href).then(function(){ ls("ccEmail", null); }, function(){ dit("Ce lien ne marche plus : demande un nouveau lien."); }) : L).then(function(){ history.replaceState(null, "", location.pathname); }); }
    L.then(function(){ var prem = true; auth.onAuthStateChanged(function(u){
      if (!prem) { if ((u ? u.uid : "") !== S.uid) location.reload(); return; } prem = false;
      S.uid = u ? u.uid : ""; if (!u) { S.etat = "pret"; peint(); return; }
      fs.collection("profils").onSnapshot(function(s){ var P = {}; s.docs.forEach(function(x){ P[x.id] = x.data() || {}; }); S.profils = P; S.moi = P[S.uid] || null; if (S.moi) ecouter(); else if (!s.metadata || !s.metadata.fromCache) S.etat = "pret"; peint(); }, function(e){ S.code = (e && e.code) || ""; S.etat = "panne"; peint(); });
    }); });
  }
  peint(); demarre();
  setTimeout(function(){ if (S.etat === "charge") { S.etat = "panne"; peint(); } }, 20000);
  if (tab === "fil") va("fil");
})();
