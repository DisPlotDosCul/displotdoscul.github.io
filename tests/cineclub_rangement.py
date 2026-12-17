"""Ordre des catégories (idée 8, 5 décembre 2026) : l'ordre choisi par Licia ne se perd plus.
Il est gardé sur l'appareil tant que la base ne l'a pas confirmé, s'affiche tout de suite, repart tout seul à l'ouverture suivante,
se renvoie avec « Réessayer », résiste à un rechargement des données pendant les 700 ms avant l'envoi, et cède la place à un ordre
plus récent enregistré depuis un autre appareil. Écritures uniquement fictives."""
import json
from pathlib import Path

from playwright.sync_api import sync_playwright

from cineclub_fixture import ROOT, catalogue_fixture, install_routes
from cineclub_interface import errors_on, ready

CLE = "carnetRangEnAttenteV1"


def contexte(browser, fixture=None, avant=""):
    context = browser.new_context(service_workers="block", viewport={"width": 360, "height": 800}, has_touch=True, is_mobile=True)
    unexpected = install_routes(context, fixture=fixture or catalogue_fixture())
    html = (ROOT / "carnet-de-films/index.html").read_text().replace("CC.admin = !!(u && u.emailVerified && uh[1] === ADMIN_SHA);", "CC.admin = true;")
    context.route("https://cineclub.test/carnet-de-films/", lambda r: r.fulfill(content_type="text/html", body=html))
    context.add_init_script("localStorage.getItem('carnetAmbianceV1') || localStorage.setItem('carnetAmbianceV1','crep');" + avant)
    return context, unexpected


def ouvrir(context, refuse=False):
    page = context.new_page()
    if refuse:
        page.add_init_script("window.__fixtureRefuse = ['films/rangement'];")
    errors = errors_on(page)
    ready(page)
    return page, errors


def tuiles(page):
    return page.locator("#toc .minis [data-tile]").evaluate_all("bs => bs.map(b => b.dataset.tile)")


def ranger(page):
    page.locator("#aab").click()
    page.locator("#ccRanger").wait_for(state="visible")
    page.locator("#ccRanger").click()
    page.locator(".rg [data-rgf]").first.wait_for()
    return page.locator('.rg [data-rgf][data-dir="1"]').evaluate_all("bs => bs.map(b => b.dataset.rgf)")


def en_attente(page):
    return page.evaluate("k => JSON.parse(localStorage.getItem(k) || 'null')", CLE)


def attendre_ecriture(page, timeout=5000):
    page.wait_for_function("__fixtureWrites.some(w => w.collection === 'films' && w.id === 'rangement')", timeout=timeout)
    return page.evaluate("__fixture.films.rangement")


def echange(liste, i):
    """La liste après avoir fait descendre le i-ème élément d'un cran."""
    out = list(liste)
    out[i], out[i + 1] = out[i + 1], out[i]
    return out


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])

        # ── 1. L'enregistrement est refusé : l'ordre reste en attente, visible, et se réessaie à la main ─────────────────────
        context, unexpected = contexte(browser)
        page, errors = ouvrir(context, refuse=True)
        familles = ranger(page)
        assert len(familles) >= 5, familles
        assert page.locator("#rgSt").inner_text() == "", "rien à dire avant un changement"
        page.locator('.rg [data-rgf][data-dir="1"]').first.click()
        voulu = echange(familles, 0)
        page.wait_for_function("document.querySelector('#rgSt').textContent.includes('Pas encore enregistré')", timeout=4000)
        assert page.locator("#rgSt [data-rgretry]").is_visible()
        attente = en_attente(page)
        assert attente["familles"][:len(voulu)] == voulu and attente["maj"], attente
        assert tuiles(page)[:len(voulu)] == voulu, "l'ordre s'affiche tout de suite, même refusé"
        assert not page.evaluate("(__fixture.films || {}).rangement"), "rien n'a été écrit"
        # La base accepte de nouveau : « Réessayer » l'enregistre, et le message passe à « Enregistré ».
        page.evaluate("window.__fixtureRefuse = []")
        page.locator("#rgSt [data-rgretry]").click()
        saved = attendre_ecriture(page)
        assert saved["familles"][:len(voulu)] == voulu and saved["maj"] == attente["maj"], saved
        page.wait_for_function("document.querySelector('#rgSt').textContent.includes('Enregistré pour tout le monde')")
        assert en_attente(page) is None, "plus rien en attente"
        assert page.locator("#rgSt [data-rgretry]").count() == 0

        # ── 2. Un rechargement des données pendant les 700 ms avant l'envoi ne fait pas perdre le changement ───────────────
        page.evaluate("window.__fixtureWrites.length = 0")
        page.locator('.rg [data-rgf][data-dir="1"]').nth(2).click()
        page.evaluate("CC.hooks.forEach(h => { try { h(); } catch (e) {} })")  # ce que fait l'appli quand des profils ou des films arrivent
        voulu2 = echange(voulu, 2)
        assert tuiles(page)[:len(voulu2)] == voulu2, "le changement reste affiché après le rechargement des données"
        saved = attendre_ecriture(page)
        assert saved["familles"][:len(voulu2)] == voulu2, saved["familles"]
        assert en_attente(page) is None
        assert not errors and not unexpected, (errors, unexpected)
        context.close()

        # ── 3. Refus, puis fermeture : à l'ouverture suivante, l'ordre s'affiche et repart tout seul ─────────────────────
        context, unexpected = contexte(browser)
        page, errors = ouvrir(context, refuse=True)
        familles = ranger(page)
        page.locator('.rg [data-rgf][data-dir="1"]').nth(1).click()
        voulu = echange(familles, 1)
        page.wait_for_function("document.querySelector('#rgSt').textContent.includes('Pas encore enregistré')", timeout=4000)
        assert en_attente(page)["familles"][:len(voulu)] == voulu
        page.close()
        page, errors = ouvrir(context)  # nouvel appareil ouvert plus tard : même navigateur, la base accepte
        assert tuiles(page)[:len(voulu)] == voulu, "l'ordre en attente s'affiche dès l'ouverture"
        saved = attendre_ecriture(page, timeout=20000)
        assert saved["familles"][:len(voulu)] == voulu
        page.wait_for_function("k => !localStorage.getItem(k)", arg=CLE)
        assert not errors and not unexpected, (errors, unexpected)
        context.close()

        # ── 4. Un ordre plus récent, enregistré depuis un autre appareil, passe devant l'ordre resté en attente ──────────────
        autre = list(reversed(familles))
        fixture = catalogue_fixture()
        fixture["films"]["rangement"] = {"familles": autre, "maj": "2026-12-05T12:00:00.000Z"}
        ancien = json.dumps({"familles": familles, "listes": {}, "maj": "2026-12-01T08:00:00.000Z"})
        context, unexpected = contexte(browser, fixture=fixture, avant="localStorage.setItem(%s, %s);" % (json.dumps(CLE), json.dumps(ancien)))
        page, errors = ouvrir(context)
        page.wait_for_function("k => !localStorage.getItem(k)", arg=CLE)
        assert [t for t in tuiles(page) if t in autre][:len(autre)] == [t for t in autre if t in tuiles(page)], tuiles(page)
        page.wait_for_timeout(5500)
        assert not page.evaluate("__fixtureWrites.some(w => w.collection === 'films' && w.id === 'rangement')"), "l'ancien ordre n'écrase pas le nouveau"
        assert not errors and not unexpected, (errors, unexpected)
        context.close()
        browser.close()
    print("Ordre des catégories : refus visible, « Réessayer », renvoi automatique, rechargement des données, ordre plus récent d'un autre appareil : OK")


if __name__ == "__main__":
    run()
