"""31 décembre (révision de tout le site) : l'arrivée d'une personne sans compte. Elle voit les deux portes ; la communauté, le carnet
et le podium lui disent à quoi sert un compte ; la visite guidée ne reste pas par-dessus ce qu'elle touche. Et aussi : les raccourcis
de l'appli, Sésame dans la barre du bas, les petits carrés sur une ligne, l'aperçu du lien partagé."""
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import errors_on

ADRESSE = "https://cineclub.test/carnet-de-films/"
# Ce que les règles de la base refusent sans compte (firestore.rules).
REFUS = ["profils", "carnets", "ajouts", "commentaires", "commentairesPrives", "messages", "chat", "prives", "masques", "signalements"]


def arrive(page, hash_=""):
    page.goto(ADRESSE + hash_, wait_until="networkidle")
    page.wait_for_function("window.CC && CC.auth && CC.filmInfo && CC.filmInfo('matrix-1999')")
    cf.passer_rideau(page)
    page.locator("#intro").wait_for(state="hidden")


def visiteur(browser, width=390, height=844, visite=False):
    context = browser.new_context(service_workers="block", viewport={"width": width, "height": height}, has_touch=True, is_mobile=True)
    context.add_init_script("window.__portes = 1; window.__fixtureVisiteur = 1; window.__fixtureDeny = %s;" % json.dumps(REFUS))
    cf.install_routes(context)
    context.add_init_script("localStorage.removeItem('ccUid');" + ("" if visite else "localStorage.setItem('ccGuideV2','1');"))
    page = context.new_page()
    return context, page, errors_on(page)


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        # La visite guidée commence toute seule ; toucher un bouton de la page la referme.
        context, page, errors = visiteur(browser, visite=True)
        arrive(page)
        page.locator("#ccGuide [data-gnext]").wait_for()
        assert "Deux portes" in page.locator("#ccGuide").inner_text()
        com, film = page.locator("#porteCom").bounding_box(), page.locator("#porteFilm").bounding_box()
        assert com and film and abs(com["y"] - film["y"]) < 2 and com["x"] < film["x"], (com, film)
        # La porte de la communauté explique le compte, et la visite ne reste pas par-dessus.
        page.locator("#porteCom").click()
        page.locator("#lsheet #ccGoogle").wait_for()
        assert page.locator("#ccGuide").is_hidden()
        assert "La communauté" in page.locator("#lsheetBody h3").inner_text() and "gratuit" in page.locator("#lsheetBody").inner_text()
        page.locator("#lsheet [data-ccclose]").first.click()
        # « Se connecter » garde le titre simple.
        page.locator("#ccMe").click()
        assert page.locator("#lsheetBody h3").inner_text() == "Entrer au Ciné-club"
        page.locator("#lsheet [data-ccclose]").first.click()
        # Côté films : le pont vers la communauté, une phrase à la place de la jauge, Express qui marche sans compte.
        page.locator("#porteFilm").click()
        page.locator("#sqRow #drToggle").wait_for()
        assert page.locator("#pontCom").is_visible() and page.locator("#prog").is_hidden()
        assert "sans compte" in page.locator("#tsInv").inner_text()
        page.locator("#ccCarnet").click()
        assert "Ton carnet" in page.locator("#lsheetBody h3").inner_text()
        page.locator("#lsheet [data-ccclose]").first.click()
        page.locator("#podB").click()
        assert page.locator("#podTg").is_hidden()
        page.locator("[data-podlog]").click()
        assert "Ton podium" in page.locator("#lsheetBody h3").inner_text() and page.locator("#podSheet").is_hidden()
        page.locator("#lsheet [data-ccclose]").first.click()
        # Le carnet de l'administratrice reste ouvert à tous, par sa catégorie.
        assert page.locator('#toc [data-tile="carnet"]').is_visible()
        assert not errors, errors
        page.screenshot(path=str(cf.ROOT / "docs/captures/visiteur-telephone.png"))
        context.close()

        # Les raccourcis de l'appli installée ouvrent le bon endroit et ne restent pas dans l'adresse.
        raccourcis = json.loads((cf.ROOT / "carnet-de-films/manifest.webmanifest").read_text(encoding="utf-8"))["shortcuts"]
        assert [r["url"] for r in raccourcis] == ["./#express", "./#hasard", "./#films", "./#communaute"]
        for membre in (False, True):
            if membre:
                context = browser.new_context(service_workers="block", viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
                context.add_init_script("window.__portes = 1;")
                cf.install_routes(context); page = context.new_page(); errors = errors_on(page)
            else:
                context, page, errors = visiteur(browser)
            for hash_, attendu in [("#express", "#xp"), ("#hasard", "#rsheet"), ("#films", "#sqRow #drToggle"), ("#communaute", "#msheet" if membre else "#lsheet")]:
                page.goto(ADRESSE + "?" + hash_[1:] + hash_, wait_until="networkidle")
                page.wait_for_function("window.CC && CC.auth && CC.filmInfo && CC.filmInfo('matrix-1999')")
                cf.passer_rideau(page)
                page.locator(attendu).first.wait_for(state="visible")
                assert page.evaluate("location.hash") == "", hash_
            assert not errors, errors
            if membre:
                # Sésame, à sa place d'origine, se range dans la barre du bas, sans toucher ses boutons ; déplacé au doigt, il reste où on l'a mis.
                page.goto(ADRESSE + "?s#films", wait_until="networkidle"); cf.passer_rideau(page)
                page.locator('#toc [data-tile="themes"]').click()
                page.locator("#fabX").wait_for(state="visible")
                page.wait_for_function("document.getElementById('snk').classList.contains('niche')")
                b = page.evaluate("['navb','snkB','fabX'].map(i => { const r = document.getElementById(i).getBoundingClientRect(); return [r.left, r.right, r.bottom]; })")
                assert b[0][1] <= b[1][0] + 1 and b[1][1] <= b[2][0] + 1 and b[1][2] <= 844, b
                page.locator("#snkB").click()
                p = page.locator("#snkP").bounding_box()
                assert p["x"] >= 0 and p["x"] + p["width"] <= 391, p
                page.locator("#snkP [data-snkx]").click()
                page.evaluate("localStorage.setItem('ccSesamePosV1', JSON.stringify({c:'d', y:.4})); dispatchEvent(new Event('resize'))")
                assert not page.evaluate("document.getElementById('snk').classList.contains('niche')") and page.locator("#snkB").bounding_box()["x"] > 280
                # Les petits carrés : une seule ligne, vraiment carrés, même sur un téléphone de 320 points.
                for width in (320, 360, 390):
                    page.set_viewport_size({"width": width, "height": 700})
                    L = page.evaluate("[...document.querySelectorAll('#sqRow .sqb')].filter(b => b.offsetWidth).map(b => { const r = b.getBoundingClientRect(); return [r.top, r.width, r.height]; })")
                    assert len(L) == 5 and len({round(x[0]) for x in L}) == 1 and all(abs(x[1] - x[2]) < 1.5 for x in L), (width, L)
                    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
            context.close()
        # Arrivée par le QR code des flyers : le panneau « Installer l'appli » d'abord, la visite guidée une fois qu'il est refermé.
        context, page, errors = visiteur(browser, visite=True)
        arrive(page, "#installer")
        page.locator("#appPanel").wait_for()
        page.wait_for_timeout(1500)
        assert page.locator("#ccGuide").count() == 0 or page.locator("#ccGuide").is_hidden()
        page.locator("#appPanel [data-appx]").click()
        page.locator("#ccGuide [data-gnext]").wait_for()
        assert not errors, errors
        context.close()
        browser.close()

    # L'aperçu du lien partagé : une image du site, aux bonnes dimensions, assez légère pour WhatsApp (moins de 300 Ko).
    tete = (cf.ROOT / "carnet-de-films/index.html").read_text(encoding="utf-8").split("<style>")[0]
    image = re.search(r'property="og:image" content="https://displotdoscul\.github\.io/([^"]+)"', tete).group(1)
    data = (cf.ROOT / image).read_bytes()
    assert data[:2] == b"\xff\xd8" and len(data) < 300_000
    i = 2
    while data[i + 1] not in (0xC0, 0xC2):
        i += 2 + int.from_bytes(data[i + 2:i + 4], "big")
    assert (int.from_bytes(data[i + 7:i + 9], "big"), int.from_bytes(data[i + 5:i + 7], "big")) == (1200, 630)
    print("Visiteur sans compte : deux portes, connexion expliquée, visite qui se referme, raccourcis, Sésame, petits carrés, aperçu du lien : OK", flush=True)


if __name__ == "__main__":
    run()
