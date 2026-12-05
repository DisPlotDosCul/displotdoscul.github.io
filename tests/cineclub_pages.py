"""Quitter une page ouverte (idée 31, 5 décembre 2026) : Mon compte, film au hasard, Express, Boussole, Ciel, Dérive,
« Ajouter plusieurs films », « Départager mes films » et « Films qui me ressemblent » se referment avec leur bouton « Fermer », avec Échap et avec le bouton Retour du téléphone, sans quitter le Ciné-club,
et sans laisser d'étape en trop dans l'historique."""
from pathlib import Path

from playwright.sync_api import sync_playwright

from cineclub_fixture import catalogue_fixture, install_routes
from cineclub_interface import errors_on, ready

# nom : (boutons à toucher pour l'ouvrir, élément de la page, bouton qui la ferme)
PAGES = {
    "Mon compte": (["#ccMe"], "#lsheet", "#lsheet [data-ccclose]"),
    "Film au hasard": (["#dice"], "#rsheet", "#rsClose"),
    "Express": (["#ccXp"], "#xp", "#xp [data-xpclose]"),
    "Boussole": (["#ccMoreB", "#ccQuiz"], "#qzPanel", "#qzPanel [data-qzclose]"),
    "Ciel": (["#ccMoreB", "#skyToggle"], "#sky", "#skyClose"),
    "Dérive": (["#ccMoreB", "#drToggle"], "#drift", "#drClose"),
    "Ajouter plusieurs films": (["#ccMoreB", "#ccQuiz", "#qzPanel [data-qzlot]"], "#lotPanel", "#lotPanel [data-lotclose]"),
    "Départager mes films": (["#ccMoreB", "#ccQuiz", "#qzPanel [data-qzduel]"], "#duelPanel", "#duelPanel [data-duelclose]"),
    "Films qui me ressemblent": (["#ccMoreB", "#ccQuiz", "#qzPanel [data-qzvie]"], "#viePanel", "#viePanel [data-vieclose]"),
}


def ouvrir(page, etapes, cible):
    for sel in etapes:
        if sel == "#ccMoreB":
            if page.locator("#ccMore").is_hidden():
                page.locator("#ccMoreB").click()
            continue
        page.locator(sel).click()
    page.locator(cible).wait_for(state="visible")


def fermee(page, cible):
    return page.evaluate("s => { const e = document.querySelector(s); return !e || e.hidden || getComputedStyle(e).display === 'none'; }", cible)


def attendre_fermee(page, cible):
    page.wait_for_function("s => { const e = document.querySelector(s); return !e || e.hidden || getComputedStyle(e).display === 'none'; }", arg=cible, timeout=4000)


def etat(page):
    return page.evaluate("({ cc: !!(history.state && history.state.cc), lay: (history.state || {}).lay || '', i: (history.state || {}).i })")


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        for device, width, height in [("telephone", 390, 800), ("ordinateur", 1100, 900)]:
            context = browser.new_context(service_workers="block", viewport={"width": width, "height": height}, has_touch=device == "telephone")
            unexpected = install_routes(context, fixture=catalogue_fixture())
            page = context.new_page()
            errors = errors_on(page)
            ready(page)
            adresse = page.url
            base = etat(page)
            assert base["cc"] and not base["lay"], base
            for nom, (etapes, cible, bouton) in PAGES.items():
                # Un bouton « Fermer » visible, assez grand pour le doigt.
                ouvrir(page, etapes, cible)
                assert page.locator(bouton).first.is_visible(), nom
                box = page.locator(bouton).first.bounding_box()
                assert box["height"] >= 34 and box["width"] >= 44, (nom, box)
                assert etat(page)["lay"], (nom, "la page ouverte prend une étape de l'historique")
                # Échap ferme.
                page.keyboard.press("Escape")
                attendre_fermee(page, cible)
                page.wait_for_timeout(150)
                assert etat(page) == base, (nom, "Échap", etat(page), base)
                # Le bouton Retour du téléphone ferme, sans changer d'écran.
                ouvrir(page, etapes, cible)
                page.go_back()
                attendre_fermee(page, cible)
                page.wait_for_timeout(150)
                assert page.url == adresse and etat(page) == base, (nom, "Retour", etat(page), base)
                # Le bouton « Fermer » ferme aussi, et ne laisse pas d'étape : un Retour de plus ne rouvre rien.
                ouvrir(page, etapes, cible)
                page.locator(bouton).first.click()
                attendre_fermee(page, cible)
                page.wait_for_timeout(250)
                assert etat(page) == base, (nom, "Fermer", etat(page), base)
                if nom in ("Mon compte", "Dérive"):
                    # Un Retour de plus reste dans le Ciné-club (message « appuyez encore pour le quitter »), sans rouvrir la page.
                    # Deux Retours à moins de 4 secondes le quittent : on laisse passer le délai.
                    page.wait_for_timeout(4200)
                    page.go_back()
                    page.wait_for_timeout(250)
                    assert fermee(page, cible), (nom, "un Retour de plus ne rouvre pas la page")
                    assert page.url == adresse and page.locator("#toast").is_visible()
                    page.wait_for_timeout(4200)
            # Deux pages l'une sur l'autre (Ciel puis un film) : Retour referme d'abord le film, puis le ciel.
            ouvrir(page, PAGES["Ciel"][0], "#sky")
            page.evaluate("document.getElementById('rsheet').hidden = false")
            page.wait_for_timeout(100)
            assert [x for x in page.evaluate("LAY ? LAY.stack : []")] == ["sky", "rsheet"] if page.evaluate("typeof LAY !== 'undefined'") else True
            page.go_back()
            page.wait_for_timeout(250)
            assert page.locator("#rsheet").is_hidden() and page.locator("#sky").is_visible()
            page.go_back()
            attendre_fermee(page, "#sky")
            assert page.url == adresse
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert not errors, errors
            assert not unexpected, unexpected
            context.close()
            print(f"{device} : Fermer, Échap et Retour pour {len(PAGES)} pages, sans étape en trop : OK")
        browser.close()


if __name__ == "__main__":
    run()
