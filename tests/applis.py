"""Bulles d'idées, Carnet SPM et Beethoven sur le site : dictée du navigateur, sauvegarde en ligne, import, hors connexion.
Lancer : python3 -m http.server 8123 (à la racine), puis python3 tests/applis.py [dossier de captures]"""
import json, sys
from playwright.sync_api import sync_playwright
U = "http://localhost:8123/"; DOS = sys.argv[1] if len(sys.argv) > 1 else None
# Fausse reconnaissance vocale : imite un téléphone (phrase par phrase, texte provisoire puis définitif).
VOIX = """window.SR_N=0;window.SpeechRecognition=window.webkitSpeechRecognition=class{start(){SR_N++;window.R=this;this.L=[];setTimeout(()=>this.onstart&&this.onstart(),10)}
stop(){if(this.fini)return;this.fini=1;setTimeout(()=>this.onend&&this.onend(),30)}dis(t,f){const x=[{transcript:t}];x.isFinal=!!f;this.onresult({results:[x],resultIndex:0});if(f)this.stop()}refuse(){this.onerror({error:'not-allowed'});this.stop()}};"""
# Faux Firebase : une base en mémoire gardée dans sessionStorage, avec ou sans droit d'accès.
FB = """(()=>{const K='fausse',lire=()=>JSON.parse(sessionStorage.getItem(K)||'{}'),S=[];const ecrire=o=>{sessionStorage.setItem(K,JSON.stringify(o));S.forEach(f=>f())};
const refuse=()=>sessionStorage.getItem('refus')?Promise.reject({code:'permission-denied'}):null;
const docu=p=>({get:()=>refuse()||Promise.resolve({exists:p in lire(),data:()=>lire()[p]}),set:v=>{const r=refuse();if(r)return r;const o=lire();o[p]=v;ecrire(o);return Promise.resolve()},delete:()=>{const o=lire();delete o[p];ecrire(o);return Promise.resolve()},onSnapshot:(f)=>{const g=()=>f({exists:p in lire(),data:()=>lire()[p],metadata:{fromCache:false}});S.push(g);setTimeout(g,5)}});
const col=p=>({doc:i=>docu(p+'/'+i),onSnapshot:(a,f)=>{const g=()=>{const o=lire(),d=Object.keys(o).filter(k=>k.startsWith(p+'/')&&!k.slice(p.length+1).includes('/')).map(k=>({id:k.slice(p.length+1),data:()=>o[k]}));f({docs:d,empty:!d.length,metadata:{fromCache:false},docChanges:()=>[]})};S.push(g);setTimeout(g,5)}});
const moi={uid:'u1'};let u=sessionStorage.getItem('co')?moi:null;const auth=()=>({get currentUser(){return u},onAuthStateChanged:f=>{setTimeout(()=>f(u),5);return()=>{}},signInWithPopup:()=>{u=moi;sessionStorage.setItem('co','1');return Promise.resolve({user:u})}});auth.GoogleAuthProvider=class{};
window.firebase={apps:[],initializeApp(){this.apps.push(1)},auth,firestore:()=>({doc:docu,collection:col})}})();"""
ko = []
def v(n, c, d=""):
    print(("ok    " if c else "ÉCHEC ") + n, d if not c else "");  c or ko.append(n)
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(voix=VOIX, **k):
        c = b.new_context(viewport=k.get("t", {"width": 390, "height": 780}), device_scale_factor=1.3, has_touch=True, accept_downloads=True, service_workers="block" if not k.get("sw") else "allow",
            user_agent="Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36")
        if not k.get("sw"): c.route("https://www.gstatic.com/firebasejs/**", lambda r: r.fulfill(body=FB if "-app-" in r.request.url else "", content_type="text/javascript"))
        g = c.new_page(); g.er = []; g.on("pageerror", lambda e: g.er.append(str(e))); voix and g.add_init_script(voix); return g
    cap = lambda g, n: DOS and g.screenshot(path=f"{DOS}/s-{n}.png")
    # ---- Bulles
    g = page(); g.goto(U + "bulles/"); g.wait_for_timeout(500); cap(g, "b0"); g.click("#vok"); g.wait_for_timeout(200)
    v("le micro démarre", g.get_attribute("#stage", "data-m") == "voice")
    g.evaluate("R.dis('savon méduse')"); v("le texte provisoire s'affiche", "avon méduse" in g.inner_text("#words"), g.inner_text("#words")); cap(g, "b1")
    g.evaluate("R.dis('savon méduse géant',true)"); g.wait_for_timeout(300); g.evaluate("R.dis('qui fond hop',true)"); g.wait_for_timeout(400)
    v("deux phrases font une idée, « hop » la ferme", g.inner_text("#count") == "1", g.inner_text("#count"))
    g.evaluate("R.dis('une phrase sans fin')"); g.wait_for_timeout(5600); v("phrase jamais terminée : gardée une seule fois", g.inner_text("#count") == "2", g.inner_text("#count"))
    g.evaluate("R.dis('dernier mot')"); g.click("#mic"); g.wait_for_timeout(400); v("couper garde la phrase en cours", g.inner_text("#count") == "3" and g.get_attribute("#stage", "data-m") == "idle", g.inner_text("#count"))
    n = g.evaluate("SR_N"); g.wait_for_timeout(400); v("le micro est bien coupé", g.evaluate("SR_N") == n)
    g.click("#open"); t = g.locator(".i .t").all_inner_texts(); v("textes", t == ["Dernier mot", "Une phrase sans fin", "Savon méduse géant qui fond"], t)
    g.click("#data"); g.wait_for_timeout(150); cap(g, "b2"); v("rien en ligne par défaut", "cet appareil seulement" in g.inner_text("#ptEtat") and not g.evaluate("!!window.firebase"))
    with g.expect_download() as dl: g.click("#ptDl")
    copie = open(dl.value.path()).read(); v("copie téléchargée", len(json.loads(copie)["ideas"]) == 3)
    g.evaluate("sessionStorage.setItem('refus','1')"); g.click("#ptLigne"); g.wait_for_timeout(300); v("règles non publiées : message clair", "règles Firebase" in g.inner_text("#ptMsg"), g.inner_text("#ptMsg"))
    g.evaluate("sessionStorage.removeItem('refus')"); g.click("#ptLigne"); g.wait_for_timeout(1200); o = g.evaluate("JSON.parse(sessionStorage.getItem('fausse')||'{}')")
    v("idées envoyées dans l'espace du compte", sum(k.startswith("bulles/users/u1/") for k in o) >= 3, list(o)); v("aucune erreur (bulles)", not g.er, g.er)
    g = page(); g.goto(U + "bulles/#idees"); g.click("#data"); g.fill("#ptTexte", copie); g.click("#ptCol"); v("import collé", "3 idées" in g.inner_text("#ptMsg"), g.inner_text("#ptMsg")); g.click("#ptCol"); g.fill("#ptTexte", '{"app":"spm"}'); g.click("#ptCol"); v("import d'une autre appli refusé", "ne viennent pas" in g.inner_text("#ptMsg"))
    g = page(); g.goto(U + "bulles/"); g.click("#vok"); g.evaluate("R.refuse()"); g.wait_for_timeout(300); g.click("#mic"); g.wait_for_timeout(200); v("micro refusé : on écrit", g.get_attribute("#stage", "data-m") == "type")
    g = page("delete window.SpeechRecognition;delete window.webkitSpeechRecognition;"); g.goto(U + "bulles/"); g.click("#vok"); g.wait_for_timeout(200); v("pas de reconnaissance : on écrit", g.get_attribute("#stage", "data-m") == "type")
    # ---- Carnet SPM
    g = page(); g.goto(U + "spm/"); g.wait_for_timeout(400); g.click("#flow button >> nth=3"); g.click("[data-item=i1] [data-v='4']"); g.wait_for_timeout(200); cap(g, "s0")
    v("aucun prénom dans le carnet public", "Licia" not in g.content())
    g.click("#data"); cap(g, "s1")
    with g.expect_download() as dl: g.click("#ptDl")
    copie = open(dl.value.path()).read(); j = json.loads(copie); v("le jour est dans la copie", list(j["days"].values())[0]["s"] == {"i1": 4}, copie[:200])
    g.evaluate("sessionStorage.setItem('refus','1')"); g.click("#ptLigne"); g.wait_for_timeout(300); v("santé : sauvegarde réservée", "réservée" in g.inner_text("#ptMsg"), g.inner_text("#ptMsg"))
    g.evaluate("sessionStorage.removeItem('refus')"); g.click("#ptLigne"); g.wait_for_timeout(1200); o = g.evaluate("JSON.parse(sessionStorage.getItem('fausse')||'{}')"); v("jour envoyé", any(k.startswith("spm/users/u1/spm/days/") for k in o), list(o))
    g.click("#tab-sequence"); g.wait_for_timeout(500); cap(g, "s2"); v("aucune erreur (spm)", not g.er, g.er)
    g = page(); g.goto(U + "spm/"); g.click("#data"); j["days"]["2026-11-01"] = {"s": {"i1": 99, "i2": 3}, "flow": 9, "note": "<b>x</b>"}; g.fill("#ptTexte", json.dumps(j)); g.click("#ptCol"); v("import du carnet, valeurs bornées", "2 jours" in g.inner_text("#ptMsg") and g.evaluate("JSON.parse(localStorage['spm.days'])['2026-11-01']")["s"] == {"i2": 3}, g.inner_text("#ptMsg"))
    # ---- Beethoven, largeurs, installation et hors connexion
    g = page(sw=True); g.goto(U + "beethoven/"); g.wait_for_timeout(1500); cap(g, "v0"); v("Beethoven s'affiche", g.inner_text("#all").startswith("1 sur 16")); v("aucune erreur (Beethoven)", not g.er, g.er)
    for d in ("bulles", "spm", "beethoven"):
        g = page(sw=True); g.goto(U + d + "/"); g.evaluate("navigator.serviceWorker.ready"); g.wait_for_timeout(700); m = g.evaluate("fetch('manifest.webmanifest').then(r=>r.json())"); v(d + " installable", m["display"] == "standalone" and all(g.evaluate("u=>fetch(u).then(r=>r.ok)", i["src"]) for i in m["icons"]))
        g.context.set_offline(True); g.reload(); g.wait_for_timeout(400); v(d + " s'ouvre sans réseau", len(g.inner_text("body")) > 40); g.context.set_offline(False)
        for w in (320, 360, 1200):
            g.set_viewport_size({"width": w, "height": 740}); g.wait_for_timeout(120); s = g.evaluate("document.documentElement.scrollWidth"); v(f"{d} {w} px", s <= w, s)
print(len(ko), "échec(s)", ko); sys.exit(1 if ko else 0)
