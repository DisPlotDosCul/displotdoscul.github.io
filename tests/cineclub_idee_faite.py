"""Une idée marquée « faite » : la carte le dit, et la personne qui l'a proposée est prévenue à sa prochaine visite (17 décembre)."""
import time
from datetime import datetime, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import errors_on, ready


def now():
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def idee(uid, statut="", fait=""):
    return {"kind": "amelio", "texte": "Un bouton pour revenir à l'accueil", "nom": "Un bouton pour revenir à l'accueil", "type": "amelio",
            "prenom": "Camille", "uid": uid, "ajout": "2026-12-14T16:08:29.898Z", "statut": statut, "fait": fait, "source": "carnet", "films": "", "tech": ""}


def page_for(browser, fixture, admin=False):
    c = browser.new_context(service_workers="block", viewport={"width": 360, "height": 780}, has_touch=True)
    c.add_init_script("window.__fixtureDeny = [];")
    unexpected = cf.install_routes(c, fixture=fixture)
    if admin:
        html = (cf.ROOT / "carnet-de-films/index.html").read_text().replace(
            "CC.admin = !!(u && u.emailVerified && uh[1] === ADMIN_SHA);", "CC.admin = true;")
        c.route("https://cineclub.test/carnet-de-films/", lambda r: r.fulfill(content_type="text/html", body=html))
    p = c.new_page()
    return c, p, errors_on(p), unexpected


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])

        # Licia marque l'idée de Camille « faite ».
        fx = cf.catalogue_fixture()
        fx["profils"]["test-membre"].update(pid="licia", pseudo="Licia")
        fx["idees"] = {"i1": idee("test-autre")}
        c, p, errors, unexpected = page_for(browser, fx, admin=True)
        ready(p)
        p.locator("#ideeW .idb").first.click()
        p.locator('#toc [data-idok="i1"][data-to="faite"]').click()
        p.wait_for_function("__fixture.idees.i1.statut === 'faite' && /^20/.test(__fixture.idees.i1.fait)")
        assert "Faite par l’administratrice" in p.locator("#toc").inner_text()
        assert p.locator('#toc [data-idok="i1"][data-to="faite"]').get_attribute("aria-pressed") == "true"
        # Deuxième toucher : remise en attente.
        p.locator('#toc [data-idok="i1"][data-to="faite"]').click()
        p.wait_for_function("__fixture.idees.i1.statut === '' && __fixture.idees.i1.fait === ''")
        assert not errors and not unexpected, (errors, unexpected)
        c.close()

        # La personne qui l'a proposée : un petit mot à sa visite, une seule fois.
        fx = cf.catalogue_fixture()
        fx["idees"] = {"i1": idee("test-membre", "faite", now())}
        c, p, errors, unexpected = page_for(browser, fx)
        ready(p)
        p.wait_for_function("() => /Ton idée est en ligne/.test(document.getElementById('toast').textContent) && !document.getElementById('toast').hidden", timeout=15000)
        assert "revenir à l'accueil" in p.locator("#toast").inner_text()
        p.evaluate("document.getElementById('toast').hidden = true; document.getElementById('toast').textContent = ''")
        ready(p)
        time.sleep(4)
        assert "Ton idée" not in p.locator("#toast").inner_text(), "le mot n'apparaît qu'une fois"
        assert not errors and not unexpected, (errors, unexpected)
        c.close()
        browser.close()
    print("Idée faite : statut, carte et mot à la personne qui l'a proposée : OK")


if __name__ == "__main__":
    run()
