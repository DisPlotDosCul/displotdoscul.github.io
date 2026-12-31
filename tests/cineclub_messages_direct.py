"""Notes du 31 décembre : un message reçu pendant qu'on est sur le site s'affiche tout de suite (bandeau), le duel accepte le titre
d'origine comme le titre de l'appli, et le bouton « Reprendre » n'est plus du côté des films."""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import errors_on, ready

DM = "([i,u,t]) => __fixturePut('prives', i, {from:u, to:CC.uid, texte:t, ajout:new Date().toISOString(), lu:false, film:'', titre:'', annee:''})"


def run(captures=None):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        for large in (400, 1280):
            fx = cf.catalogue_fixture()
            fx["prives"] = {"vieux": {"from": "test-autre", "to": "test-membre", "texte": "Un ancien message", "ajout": "2026-12-01T10:00:00.000Z", "lu": False, "film": "", "titre": "", "annee": ""}}
            c = browser.new_context(service_workers="block", viewport={"width": large, "height": 860}, has_touch=large < 500)
            c.add_init_script("window.__fixtureDeny = []; localStorage.setItem('ccRepriseV1', JSON.stringify({id:'s22-nouveau-mer', t:'Mer'}));")
            unexpected = cf.install_routes(c, fx)
            p = c.new_page(); errors = errors_on(p); ready(p)
            p.wait_for_timeout(300)
            assert p.locator(".reprise").count() == 0 and "Reprendre" not in p.locator("#toc").inner_text()
            assert not p.locator("#ccAlerte").is_visible(), "rien pour un message déjà là à l'ouverture"
            assert "1" in p.locator("#pontCom .cn-p").inner_text()

            # ---- Un message privé arrive : bandeau et pastille, puis la conversation d'un toucher.
            p.evaluate(DM, ["n1", "test-autre", "Tu as vu le dernier Miyazaki ?"])
            p.locator("#ccAlerte").wait_for(state="visible")
            t = p.locator("#ccAlerte").inner_text()
            assert "Camille" in t and "t'a écrit" in t and "Miyazaki" in t, t
            assert "2" in p.locator("#pontCom .cn-p").inner_text()
            p.wait_for_timeout(400)
            b = p.locator("#ccAlerte").bounding_box()
            assert b["x"] >= 0 and b["x"] + b["width"] <= large and b["y"] >= 0, b
            if captures:
                p.screenshot(path=f"{captures}/alerte-{large}.png")
            p.locator("#ccAlerte .ala-b").click()
            p.locator("#chatList").wait_for()
            assert "Miyazaki" in p.locator("#chatList").inner_text() and not p.locator("#ccAlerte").is_visible()
            # ---- Dans la conversation ouverte : le message s'ajoute, sans bandeau.
            p.evaluate(DM, ["n2", "test-autre", "Et le nouveau Lynch ?"])
            p.wait_for_function("() => document.querySelector('#chatList').innerText.includes('Lynch')")
            p.wait_for_timeout(200)
            assert not p.locator("#ccAlerte").is_visible()
            # ---- Un conseil arrive ; la croix ferme le bandeau.
            p.evaluate("CC.closeChat && CC.closeChat()")
            p.evaluate("__fixturePut('messages','c1',{from:'test-autre',to:CC.uid,film:'matrix-1999',titre:'Matrix',annee:1999,mot:'',type:'film',ajout:new Date().toISOString(),lu:false})")
            p.locator("#ccAlerte").wait_for(state="visible")
            assert "t'a conseillé un film" in p.locator("#ccAlerte").inner_text()
            p.locator("#ccAlerte .ala-x").click()
            assert not p.locator("#ccAlerte").is_visible()
            # ---- Retour après une longue pause : la connexion est relancée une fois ; rien après un simple coup d'œil ailleurs.
            n = p.evaluate("""async () => {
              const f = firebase.firestore(); let n = []; f.disableNetwork = () => { n.push('off'); return Promise.resolve(); }; f.enableNetwork = () => { n.push('on'); return Promise.resolve(); };
              let cache = false, t = 0; const now = Date.now; Date.now = () => now() + t;
              Object.defineProperty(document, 'hidden', { configurable:true, get:() => cache });
              const va = v => { cache = v; document.dispatchEvent(new Event('visibilitychange')); };
              va(true); t += 5000; va(false); await 0; const court = n.length;
              va(true); t += 90000; va(false); await new Promise(r => setTimeout(r, 20)); Date.now = now; return [court, n];
            }""")
            assert n == [0, ["off", "on"]], n

            # ---- Titres d'origine : recherche, puis duel.
            tr = lambda q: [x["id"] for x in p.evaluate("q => CC.searchFilms(q, 5)", q)]
            assert tr("catch me if")[0] == "arrete-moi-si-tu-peux-2002" and tr("Arrête-moi si")[0] == "arrete-moi-si-tu-peux-2002"
            assert tr("Matrix")[0] == "matrix-1999"
            assert tr("千と千尋")[:1] == ["le-voyage-de-chihiro-2001"], tr("千と千尋")
            assert tr("한국어없음") == []
            p.evaluate("CC.duelStart('test-autre')")
            p.locator("[data-duelgo]").click()
            p.locator("#duelQ").fill("catch me if")
            s = p.locator('#duelSug [data-duelp="arrete-moi-si-tu-peux-2002"]'); s.wait_for()
            assert "Catch Me If You Can" in s.inner_text()
            if captures:
                p.screenshot(path=f"{captures}/duel-{large}.png")
            # ---- Titre dans une autre langue (ici l'espagnol) : TMDB le reconnaît.
            c.route("**/api.themoviedb.org/3/search/multi**", lambda r: r.fulfill(json={"results": [{"media_type": "movie", "id": 640, "title": "Arrête-moi si tu peux", "original_title": "Catch Me If You Can", "release_date": "2002-12-25"}]}))
            p.locator("#duelQ").fill("atrapame si puedes")
            s.wait_for()
            assert not errors and not unexpected, (errors, unexpected)
            c.close()
        browser.close()
    print("Messages en direct, titres d'origine dans le duel, « Reprendre » retiré : OK")


if __name__ == "__main__":
    run(sys.argv[1] if len(sys.argv) > 1 else None)
