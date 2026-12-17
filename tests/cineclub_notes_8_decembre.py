"""Notes du 8 décembre 2026 (partie rapide) : Mon carnet en haut, Mon compte à côté des Réglages, taille du texte,
« Affiner ma boussole », cinéaste cliquable, ajouter des films depuis une playlist, avis de recherche dans le bon ordre,
merci après un ajout, nouveaux thèmes et courants K-drama / Korean Boys Love, doublon masqué."""
import json
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

import cineclub_fixture as cf
from cineclub_interface import errors_on, ready


def run():
    comp = json.loads((cf.ROOT / "carnet-de-films/complements.json").read_text())
    assert "the-eight-sense-2023" in comp["ajouts_masques"], "le doublon de The Eight Sense est masqué"
    assert {s["id"] for s in comp["mouvements_ajouts"]["asie"]} == {"k-drama", "kbl"}
    for sid in ("s63-second-degre", "s64-desert", "s65-policier", "s66-surnaturel"):
        assert comp["sections"][sid]["famille"] == "themes" and len(comp["sections"][sid]["films"]) >= 15, sid
    assert any(p["titre"] == "Musique acoustique" for p in comp["sections"]["s04-musique"]["parties"])

    fx = cf.catalogue_fixture()
    fx["films"]["fiches-1"]["mouvements"].append({"id": "asie", "label": "Cinéma d'Asie", "sous": [{"id": "coree", "label": "Nouveau cinéma coréen", "aide": ""}]})
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        context = browser.new_context(service_workers="block", viewport={"width": 360, "height": 900}, has_touch=True)
        context.add_init_script("window.__fixtureDeny = [];")
        cf.install_routes(context, fx)
        page = context.new_page()
        errors = errors_on(page)
        ready(page)
        assert page.evaluate("document.documentElement.classList.contains('th-neon')"), "un nouvel arrivant commence en néon"

        # Taille du texte dans les Réglages.
        page.locator("#aab").click()
        page.locator("#tzPlus").click()
        assert page.evaluate("document.documentElement.style.zoom") == "1.1"
        page.locator("#tzMoins").click()
        assert page.evaluate("document.documentElement.style.zoom") == ""
        page.locator("#aab").click()

        # Mon carnet en haut ; Mon compte ne chevauche pas « ← Retour ».
        page.locator("#ccCarnet").click()
        page.wait_for_selector("[data-affiner]")
        back, me = page.locator("#topBack").bounding_box(), page.locator("#ccMe").bounding_box()
        assert me["x"] >= back["x"] + back["width"] or me["y"] >= back["y"] + back["height"], (back, me)

        # Affiner ma boussole ouvre « Départager mes films ».
        page.locator("[data-affiner]").click()
        page.locator("#duelPanel").wait_for(state="visible")
        page.keyboard.press("Escape")

        # Une playlist : on y ajoute un film en tapant son titre.
        page.locator("[data-mplc]").click()
        page.locator("[data-mplnew]").click()
        page.locator("#mplNewIn").fill("Soirées pluie")
        page.keyboard.press("Enter")
        page.locator("[data-mpadd]").first.click()
        page.locator(".mpa-in").type("matr", delay=30)
        page.locator('[data-mpapick="matrix-1999"]').click()
        page.wait_for_function("document.querySelector('[data-mpapick=\"matrix-1999\"]')?.getAttribute('aria-pressed') === 'true'")

        # Le cinéaste d'une fiche se touche pour voir ses autres films.
        page.locator('#main .film[data-id="matrix-1999"] .qgo').first.click()
        page.wait_for_function("document.getElementById('q').value === 'Lana et Lilly Wachowski'")

        # Avis de recherche : le texte d'abord, « Je ne sais pas » parmi les choix.
        page.evaluate("CC.openAvis()")
        page.locator("#avTxt").wait_for(state="visible")
        order = page.evaluate("[...document.querySelectorAll('.avf #avTxt, .avf [data-avk], .avf [data-avsend]')].map(e => e.id || e.dataset.avk || 'publier')")
        assert order[0] == "avTxt" and order[-1] == "publier" and "quelque chose" in order, order
        page.locator("#avTxt").fill("Une femme se perd dans un désert de sel, elle parle à un cactus.")
        page.locator("[data-avsend]").click()
        page.locator(".av-ok").wait_for(state="visible")

        # Merci après un ajout.
        page.evaluate("ccMerci('Gerry')")
        page.locator(".cc-merci").wait_for(state="visible")
        assert "Gerry" in page.locator(".cc-merci").inner_text()

        # Courants : K-drama et Korean Boys Love dans « Cinéma d'Asie ».
        page.keyboard.press("Escape")
        time.sleep(.3)
        page.goto(page.url.split("#")[0])
        ready(page)
        page.locator('[data-tile="mouvements"]').click()
        page.locator('[data-sx="asie"], [data-m1="asie"]').first.click()
        txt = page.locator("#drill").inner_text()
        assert "K-drama" in txt and "Korean Boys Love" in txt, txt[:300]
        # Idée 96 : une courte description du courant, et « Les courants en bref » pour toute la période.
        page.locator('#drill [data-showsel]').first.click()
        page.wait_for_selector("#main details.vue-a")
        page.locator("#main details.vue-a summary").click()
        assert "séries coréennes" in page.locator("#main details.vue-a").inner_text()
        page.locator('#main .vue-mv[data-m2="k-drama"]').click()
        page.wait_for_function("() => (document.querySelector('#main p.vue-a') || {}).textContent && document.querySelector('#main .vue-t').textContent.includes('K-drama')")
        assert "romance" in page.locator("#main p.vue-a").inner_text()
        # Idée 115 : la vieille science-fiction qui a vu juste.
        page.goto(page.url.split("#")[0])
        ready(page)
        page.locator("#q").fill("Metropolis")
        page.wait_for_selector('#main .film[data-id="metropolis-1927"]')
        assert not errors, errors
        print("Notes du 8 décembre : Mon carnet, Mon compte, taille du texte, boussole, playlist, liens, avis, merci, courants : OK", flush=True)
        browser.close()


if __name__ == "__main__":
    run()
