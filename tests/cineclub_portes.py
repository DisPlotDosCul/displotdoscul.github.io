"""Idée 99 et demande de Licia (17 décembre) : en haut le titre et ses 8 ampoules ; dessous Mon carnet, Mon compte, Réglages ;
la recherche sur toute une ligne ; deux grandes portes côte à côte, la communauté à gauche et les films à droite ; la boîte à idées.
Tout le reste est derrière une porte ; Retour ramène aux deux portes ; un pont mène à la communauté."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import ready, errors_on


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        for width, height in [(390, 860), (1200, 900)]:
            context = browser.new_context(service_workers="block", viewport={"width": width, "height": height})
            context.add_init_script("window.__portes = 1;")
            cf.install_routes(context)
            page = context.new_page()
            errors = errors_on(page)
            ready(page)
            # Les deux portes, et seulement l'essentiel autour.
            assert page.locator("#porteFilm").is_visible() and page.locator("#porteCom").is_visible()
            for sel in ["#q", "#ccMe", "#aab", "#ideeW .idb"]:
                assert page.locator(sel).is_visible(), sel
            for sel in ["#soir", "#toc", "#dice", "#podB", "#ccMbr", "#ccXp", "#topStats", "#ccFoot"]:
                assert page.locator(sel).is_hidden(), sel
            assert page.locator(".nbulbs i").count() == 8
            if width > 1000:
                # Idée 18 (choix de Licia) : sur ordinateur, le curseur clignote dans la recherche dès l'arrivée, sans faire défiler.
                page.wait_for_function("document.activeElement && document.activeElement.id === 'q'", timeout=8000)
                assert page.evaluate("scrollY") == 0
            com, film = page.locator("#porteCom").bounding_box(), page.locator("#porteFilm").bounding_box()
            assert abs(com["y"] - film["y"]) < 2 and com["x"] < film["x"], (com, film)
            assert page.locator("#ideeW").bounding_box()["y"] > com["y"]
            # 17 décembre (Licia) : la porte s'ouvre d'abord sur un ciel étoilé, puis on entre.
            page.evaluate("window.__snkFixe = 0")
            page.locator("#porteFilm").click()
            assert "ouvre" in (page.locator("#porteFilm").get_attribute("class") or "")
            assert page.locator("#portes").is_visible(), "on voit la porte s'ouvrir avant d'entrer"
            # Voir un film : tout le côté films apparaît, avec un pont vers la communauté ; Mon carnet est le premier carré.
            page.locator("#sqRow #drToggle").wait_for()
            page.evaluate("window.__snkFixe = 1")
            assert page.locator("#sqRow #ccCarnet").is_visible()
            assert page.locator("#toc").is_visible() and page.locator("#portes").is_hidden()
            # 17 décembre (Licia) : « Communauté » en haut, à gauche de Mon compte, avec sa flèche vers la gauche,
            # juste sous celle de la recherche.
            pc, me = page.locator("#topRow #pontCom").bounding_box(), page.locator("#ccMe").bounding_box()
            assert pc and pc["x"] + pc["width"] <= me["x"] + 1 and abs(pc["y"] - me["y"]) < 4, (pc, me)
            assert page.locator("#pontCom .c-fl").is_visible() and page.locator("#pontFilm").is_hidden()
            fa, fb = page.locator("#pontCom .c-fl").bounding_box(), page.locator(".qwrap .q-fl").bounding_box()
            assert abs(fa["x"] - fb["x"]) < 14, (fa, fb)
            # Retour : on revient aux deux portes.
            page.go_back()
            page.locator("#porteFilm").wait_for()
            assert page.locator("#sqRow").is_hidden()
            # Une recherche depuis les portes montre les résultats.
            page.locator("#q").fill("Matrix")
            page.wait_for_selector('#main .film[data-id="matrix-1999"]')
            page.locator("#qx").click()
            page.locator("#porteFilm").wait_for()
            # Voir la communauté ouvre la Communauté.
            page.locator("#porteCom").click()
            page.locator("#msheet").wait_for(state="visible")
            assert not errors, errors
            if width < 500:
                page.keyboard.press("Escape")
            print(f"{width} px : deux portes, côté films, pont, retour, recherche, communauté : OK", flush=True)
            context.close()
        browser.close()


if __name__ == "__main__":
    run()
