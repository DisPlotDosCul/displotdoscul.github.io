"""Le Souffleur : livre, code, chiffrement, copies protégées, soirée, nombre de personnes, hors connexion.
Lancer : python3 -m http.server 8123 (à la racine), puis python3 tests/souffleur.py [dossier de captures] [--ecoute]
Avec --ecoute, les modèles sont vraiment téléchargés (660 Mo) et la scène d'exemple est transcrite. Voix et textes inventés."""
import json, math, struct, sys, tempfile, os, time, wave
from playwright.sync_api import sync_playwright
A = [a for a in sys.argv[1:] if not a.startswith("--")]; DOS = A[0] if A else None; ECOUTE = "--ecoute" in sys.argv; U = "http://localhost:8123/souffleur/"
ko = []
def v(n, c, d=""):
    print(("ok    " if c else "ÉCHEC ") + n, d if not c else "", flush=True); c or ko.append(n)
T = tempfile.mkdtemp(); SON, TXT = T + "/diner.wav", T + "/diner.vtt"
with wave.open(SON, "wb") as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(16000); w.writeframes(b"".join(struct.pack("<h", int(9000 * math.sin(i * (.08 if (i // 16000) % 2 else .05)) * (i % 16000 < 12000))) for i in range(16000 * 23)))
open(TXT, "w").write("WEBVTT\n\n00:00:00.000 --> 00:00:00.700\n<v Ana>Bonjour la compagnie.\n\n00:00:01.000 --> 00:00:01.700\n<v Luis>¿Dónde está la sal?\n\n00:00:02.000 --> 00:00:02.700\n<v Ana>Elle est devant toi.\n\n00:00:06.000 --> 00:00:06.700\n<v Zoé>Un secret très bien gardé.\n")
CODE = "trois petits chats"
with sync_playwright() as p:
    C = p.chromium.launch_persistent_context(T + "/profil", executable_path=os.environ.get("CHROME"), args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"], viewport={"width": 392, "height": 760}, device_scale_factor=1.5, has_touch=True, locale="fr-FR", accept_downloads=True)
    g = C.pages[0]; er = []; ext = []; g.on("pageerror", lambda e: er.append(str(e))); g.on("request", lambda r: r.url.startswith(("http://localhost:8123/", "blob:", "data:")) or ext.append(r.url)); g.set_default_timeout(30000)
    cap = lambda n: DOS and g.screenshot(path=f"{DOS}/souffleur-{n}.png")
    def coder(c=CODE): g.fill(".champ.code", c); g.keyboard.press("Enter"); g.wait_for_timeout(1300)
    g.goto(U); g.wait_for_timeout(3500); cap("accueil"); v("isolée des autres pages (tous les cœurs disponibles)", g.evaluate("crossOriginIsolated")); v("un exemple attend", g.locator(".couverture").count() == 1)
    # ---- le livre
    g.click(".couverture"); g.wait_for_timeout(900); cap("titre"); v("sept personnages, sept têtes", g.locator(".pers .tete").count() == 7); n = g.evaluate("pages.length"); g.click("#b-suiv"); g.wait_for_timeout(1000); cap("scene"); v("la page tourne", g.evaluate("cur") == 1 and n > 5, n)
    v("une tête devant chaque tirade", g.evaluate("[...document.querySelectorAll('.page h3.nom')].every(x=>x.querySelector('img.tete'))")); v("l'espagnol est traduit en italique", g.evaluate("getComputedStyle(document.querySelector('.phr .vf')).fontStyle") == "italic")
    g.click(".phr .son >> nth=1"); g.wait_for_timeout(700); v("lecture depuis une phrase", g.evaluate("lect.on&&R.lu") == "p02", g.evaluate("R.lu")); g.wait_for_timeout(3500); v("la lecture continue seule", g.evaluate("lect.on&&R.lu") not in ("p02", False), g.evaluate("R.lu")); g.click("#b-lire")
    g.click("#langue [data-v=vf]"); v("lecture en français au choix, en haut à droite", g.evaluate("R.langue") == "vf"); g.click("#langue [data-v=vo]"); g.click("#b-menu"); g.click("text=Qui est qui"); v("le nombre de personnes est affiché", g.inner_text(".compte b") == "7"); g.evaluate("fermer()"); g.click("#b-retour")
    # ---- le code et le coffre
    g.set_input_files("#fichiers", [SON, TXT]); g.wait_for_selector(".champ.code"); g.fill(".champ.code", "1234"); g.keyboard.press("Enter"); v("code trop court refusé", "Trop court" in g.inner_text("#volet")); g.fill(".champ.code", "111111"); g.keyboard.press("Enter"); v("code trop simple refusé", "facile" in g.inner_text("#volet")); g.fill(".champ.code", CODE); g.keyboard.press("Enter"); g.wait_for_timeout(200); coder()
    for _ in range(40):
        if g.evaluate("vueActuelle") == "livre": break
        g.wait_for_timeout(250)
    g.wait_for_timeout(1500); cap("qui"); v("texte et son ouverts ensemble", g.evaluate("Object.values(P.qui).map(q=>q.n).join()") == "Ana,Luis,Zoé" and g.evaluate("Math.round(REC.duree)") == 23, g.evaluate("JSON.stringify(P.qui)")[:200]); v("langue reconnue phrase par phrase", g.evaluate("P.l.filter(l=>l.k==='r').map(l=>l.l).join()") == "fr,es,fr,fr")
    brut = """async()=>{ const d=new TextDecoder('latin1'); let t=JSON.stringify(localStorage); for(const k of await coffre.cles('')){ const v=await coffre.lire(k); t+=k; for(const x of Object.values(v)) t+=ArrayBuffer.isView(x)?d.decode(x):JSON.stringify(x); } return t; }"""
    b = g.evaluate(brut); v("rien de lisible dans l'appareil", len(b) > 5e5 and not any(m in b for m in ("Bonjour", "Zo\u00c3\u00a9", "secret", "diner")), len(b))
    g.evaluate("fermer()"); g.click("#b-edit"); g.evaluate("aller(1)"); g.wait_for_timeout(900); g.click(".phr .vo >> nth=0"); g.wait_for_timeout(500); cap("corriger"); g.fill("#champ-piece", "Bonsoir, tout le monde."); g.wait_for_timeout(150); v("réécrire la pièce ne touche pas à la transcription", g.evaluate("[P.l.find(l=>l.k==='r').o,tx(P.l.find(l=>l.k==='r')).o].join('|')") == "Bonjour la compagnie.|Bonsoir, tout le monde."); g.evaluate("fermer()"); g.click("#b-fini"); g.wait_for_timeout(700)
    # ---- le nombre de personnes, avec des empreintes inventées
    g.evaluate("""async()=>{ const e=k=>{const a=new Float32Array(512); a[k]=1; a[k+100]=.2; return a.map(v=>v/Math.hypot(1,.2))}; const L=P.l.filter(l=>l.k==='r'); L.forEach((l,i)=>l.n=i); P.voix=L.map(l=>l.p); await coffre.garder('v/'+P.id,[0,1,0,2].map((k,i)=>({a:L[i].a,b:L[i].b,d:1,e:e(k)}))); distribution(); }"""); g.wait_for_timeout(200)
    g.click(".pas .rond >> nth=0"); g.wait_for_timeout(500); v("une personne de moins : deux voix réunies", g.inner_text(".compte b") == "2"); g.click(".pas .rond >> nth=1"); g.wait_for_timeout(500); v("une personne de plus : elles se séparent", g.inner_text(".compte b") == "3" and g.evaluate("new Set(P.l.filter(l=>l.k==='r').map(l=>l.p)).size") == 3); g.evaluate("fermer()")
    # ---- les mots gardés pour soi
    g.evaluate("""async()=>{ const l=P.l.find(l=>(l.o||'').includes('secret')), c=await secret.creer('le code de zoé'); P.livrets={[l.p]:{cles:c,boite:await secret.fermer(c,{[l.i]:{o:l.o,l:'fr'}})}}; l.o=''; l.sec=1; delete l.t; misenpage(); sauver(); }"""); g.wait_for_timeout(900); v("personne ne lit ce que Zoé garde", "secret" not in g.evaluate("JSON.stringify(P)")); g.click("#b-menu"); g.click("text=Mon livret"); coder(CODE); v("le code de l'hôte n'ouvre pas son livret", "pas ce code" in g.inner_text("#volet")); coder("le code de zoé"); v("le sien l'ouvre", g.evaluate("P.l.some(l=>l.sec&&l.o.includes('secret'))")); g.evaluate("sauver()"); g.wait_for_timeout(900); v("ouvert ne veut pas dire sauvegardé", g.evaluate("coffre.sortir('p/'+P.id).then(p=>!JSON.stringify(p.l).includes('secret'))"))
    # ---- copie protégée
    g.evaluate("fermer(); copieProtegee()"); g.fill(".champ.code", "copie pour Ana")
    with g.expect_download() as d: g.click("text=Faire la copie")
    f = T + "/copie.souffleur"; d.value.save_as(f); t = open(f, "rb").read(); v("copie illisible sans son code", len(t) > 5e5 and b"Bonjour" not in t and b"Ana" not in t, len(t)); g.click("#b-retour"); g.wait_for_timeout(500); v("livret refermé en sortant", g.evaluate("Object.keys(OUVERTS).length") == 0); g.set_input_files("#fichiers", f); g.wait_for_selector(".champ.code"); coder("mauvais code"); v("mauvais code refusé", "pas ce code" in g.inner_text("#volet")); coder("copie pour Ana"); g.wait_for_timeout(1500); v("copie rouverte, son compris", g.evaluate("vueActuelle==='livre'&&P.titre==='diner'&&REC.la")); g.click("#b-retour"); g.wait_for_timeout(300)
    # ---- le micro et la soirée
    g.evaluate("Micro.preparer()"); g.wait_for_timeout(1500); cap("micro"); g.locator("#micro .actions .principal").click(); g.wait_for_timeout(4200); g.click("text=Terminer"); g.click(".pied .principal"); g.wait_for_selector(".puces-langues"); v("enregistrement rangé", g.evaluate("Bibli.L[0].duree") > 3, g.evaluate("Bibli.L[0].duree")); g.evaluate("fermer()"); g.click("#b-soiree"); g.wait_for_selector(".arriver"); g.click(".arriver"); g.fill(".champ.grand", "Zoé"); g.click(".pied .principal"); g.wait_for_timeout(600); g.click("text=Au hasard"); g.click("text=Garder cette tête"); g.wait_for_selector(".grande-phrase"); v("chacun dit son accord en s'inscrivant", "Zoé" in g.inner_text(".grande-phrase") and "accord" in g.inner_text(".grande-phrase")); cap("voix"); g.evaluate("fermer()"); g.wait_for_timeout(300); v("inscription abandonnée : rien n'est gardé", g.evaluate("Soiree.gens.length") == 0)
    # ---- fermer, rouvrir, sans réseau
    g.evaluate("allerVue('accueil')"); g.click("#b-cle"); g.wait_for_timeout(700); v("fermé : plus rien en mémoire", g.evaluate("!coffre.ouvert&&!P.l.length&&!REC.la&&!Bibli.L.length")); C.set_offline(True); g.reload(); g.wait_for_timeout(1500); v("s'ouvre sans réseau", g.locator("#sous-cle").is_visible()); g.click("#sous-cle"); coder(); v("les pièces sont toujours là", g.evaluate("Bibli.L.length") >= 3); cap("bibliotheque"); C.set_offline(False)
    for w, h in ((360, 640), (820, 1180), (1366, 768)):
        g.set_viewport_size({"width": w, "height": h}); g.evaluate("ouvrirDemo()"); g.wait_for_timeout(900); v(f"rien ne dépasse en {w} × {h}", g.evaluate("document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.page>.corps')].every(c=>c.scrollHeight<=c.clientHeight+2)")); cap(f"livre-{w}")
    m = g.evaluate("fetch('manifest.webmanifest').then(r=>r.json())"); v("installable", m["display"] == "standalone" and len(m["icons"]) == 2); v("aucun appel vers l'extérieur", not ext, ext[:3]); v("aucune erreur", not er, er[:3])
    # ---- vraie écoute, sur la scène inventée
    if ECOUTE:
        g.set_viewport_size({"width": 392, "height": 760}); g.evaluate("allerVue('accueil')"); g.set_input_files("#fichiers", os.path.join(os.path.dirname(os.path.abspath(__file__)), "../souffleur/demo/enregistrement.mp3")); g.wait_for_selector(".puces-langues"); g.click(".pied .principal"); t = time.time()
        while time.time() - t < 2400 and g.evaluate("vueActuelle") == "ecriture": g.wait_for_timeout(2000)
        g.wait_for_timeout(1500); dit = g.evaluate("P.l.filter(l=>l.k==='r').map(l=>l.o).join(' ')").lower().replace("’", "'"); cap("ecrite"); v("sept personnes entendues", g.inner_text(".compte b") in ("6", "7", "8"), g.inner_text(".compte b")); attendus = ["il s'est arrêté", "por qué no se abre la puerta", "excellente question", "personne ne les regarde", "quelqu'un derrière", "miedo a la oscuridad", "le nom d'une ville", "mon train est parti", "qué ha dicho", "cómo se llama usted", "on ne me l'avait jamais demandé"]; r = [a for a in attendus if a in dit]; v(f"phrases retrouvées : {len(r)} sur {len(attendus)} en {round(time.time() - t)} s", len(r) >= 9, [a for a in attendus if a not in r]); v("aucun enregistrement envoyé", all("huggingface.co" in u or ".hf.co" in u for u in ext), ext[:3])
    C.close()
print("\n" + ("TOUT VA BIEN" if not ko else f"{len(ko)} ÉCHEC(S) : " + ", ".join(ko))); sys.exit(bool(ko))
