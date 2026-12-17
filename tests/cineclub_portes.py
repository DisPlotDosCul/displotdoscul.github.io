"""Idée 99 : l'accueil n'a plus que la recherche, Mon compte, Mon carnet, Réglages et deux portes, « Voir un film » et
« Voir la communauté ». Tout le reste est derrière une porte ; Retour ramène aux deux portes ; un pont mène à la communauté."""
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
            for sel in ["#q", "#ccMe", "#ccCarnet", "#aab"]:
                assert page.locator(sel).is_visible(), sel
            for sel in ["#soir", "#toc", "#dice", "#podB", "#ccMbr", "#ccXp"]:
                assert page.locator(sel).is_hidden(), sel
            # Voir un film : tout le côté films apparaît, avec un pont vers la communauté.
            page.locator("#porteFilm").click()
            page.locator("#soir").wait_for()
            assert page.locator("#toc").is_visible() and page.locator("#portes").is_hidden()
            assert page.locator("#pontFilm").is_visible()
            # Retour : on revient aux deux portes.
            page.go_back()
            page.locator("#porteFilm").wait_for()
            assert page.locator("#soir").is_hidden()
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
