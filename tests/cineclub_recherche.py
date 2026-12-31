"""Recherche (5 décembre 2026) : un film se retrouve par son titre original ou sa traduction, petites affiches dans les
suggestions de la barre de recherche, suggestions pendant l'ajout d'un film, compositeur sur la fiche.
Le faux TMDB répond à la place du vrai : aucun accès réseau."""
import json
import re
from pathlib import Path
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

from cineclub_fixture import ROOT, catalogue_fixture, install_routes
from cineclub_interface import errors_on, ready

SHOTS = Path("/tmp/verif/shots")

# Ce que « TMDB » répond à search/multi, selon ce qu'on tape.
MOCK = {
    # Un titre que le carnet ne connaît pas : TMDB reconnaît « Les Affranchis » (même année, titre français identique).
    "zzgoodfellas": [{"media_type": "movie", "id": 769, "title": "Les Affranchis", "original_title": "Zzgoodfellas",
                      "release_date": "1990-09-12", "poster_path": "/zzaffranchis.jpg"}],
    # Un film absent du carnet, entouré d'une personne (ignorée) et d'une série.
    "zzfakefilm": [{"media_type": "person", "id": 1, "name": "Zzfakefilm Person"},
                   {"media_type": "movie", "id": 12345, "title": "Zzfakefilm", "original_title": "Zzfakefilm Original",
                    "release_date": "2020-05-01", "poster_path": "/zzfake.jpg"},
                   {"media_type": "tv", "id": 777, "name": "Zzfakefilm, la série", "original_name": "Zzfakefilm, la série",
                    "first_air_date": "2019-01-01", "poster_path": "/zzserie.jpg"}],
    # Un autre film absent, pour les suggestions du formulaire d'ajout (le premier est déjà ajouté à ce moment).
    "zzautrefilm": [{"media_type": "movie", "id": 22222, "title": "Zzautrefilm", "original_title": "Zzautrefilm Original",
                     "release_date": "2018-02-02", "poster_path": "/zzautre.jpg"},
                    {"media_type": "tv", "id": 888, "name": "Zzautrefilm, la série", "original_name": "Zzautrefilm, la série",
                     "first_air_date": "2017-01-01", "poster_path": "/zzserie2.jpg"}],
}
DETAIL = {"id": 12345, "title": "Zzfakefilm", "original_title": "Zzfakefilm Original", "release_date": "2020-05-01", "runtime": 95,
          "overview": "Un résumé du faux film.", "poster_path": "/zzfake.jpg", "production_countries": [{"name": "France"}],
          "credits": {"crew": [{"job": "Director", "name": "Jeanne Test"}, {"job": "Original Music Composer", "name": "Marc Musique"}]},
          "external_ids": {"imdb_id": "tt0000002"}, "images": {}}


def faux_tmdb(calls):
    def handler(route):
        url = route.request.url
        calls.append(url)
        path = urlparse(url).path
        if path.endswith("/search/multi"):
            query = parse_qs(urlparse(url).query).get("query", [""])[0].lower()
            route.fulfill(content_type="application/json", body=json.dumps({"results": MOCK.get(query, [])}))
        elif re.search(r"/movie/12345$", path):
            route.fulfill(content_type="application/json", body=json.dumps(DETAIL))
        else:
            route.fulfill(content_type="application/json", body='{"results":[]}')
    return handler


def donnees():
    """Les nouvelles clés de complements.json ne parlent que de films qui existent, avec un format sûr."""
    comp = json.loads((ROOT / "carnet-de-films/complements.json").read_text())
    fixture = catalogue_fixture()
    ids = {f["id"] for f in fixture["films"]["s01-test"]["films"]}
    ids |= {f["id"] for s in comp["sections"].values() for f in s.get("films", [])} | set(comp["fiches"])
    for cle in ("titres", "affiches", "compositeurs"):
        assert comp[cle], cle
        inconnus = set(comp[cle]) - ids
        assert not inconnus, (cle, sorted(inconnus)[:10])
    assert len(comp["affiches"]) >= 1100, len(comp["affiches"])
    assert all(re.fullmatch(r"/[A-Za-z0-9_-]+\.(jpg|png)", p) for p in comp["affiches"].values())
    assert all(isinstance(v, list) and 1 <= len(v) <= 3 and all(isinstance(x, str) and x.strip() for x in v) for v in comp["titres"].values())
    assert all(isinstance(v, list) and 1 <= len(v) <= 3 and all(isinstance(x, str) and x.strip() for x in v) for v in comp["compositeurs"].values())
    assert comp["titres"]["les-affranchis-1990"] == ["GoodFellas"], comp["titres"]["les-affranchis-1990"]
    assert "Spirited Away" in comp["titres"]["le-voyage-de-chihiro-2001"]
    assert comp["compositeurs"]["shining-1980"] == ["Wendy Carlos", "Rachel Elkind"]
    return comp


def suggestions(page):
    return page.locator("#qSug button")


def taper(page, texte):
    page.locator("#q").fill("")
    page.locator("#q").click()
    page.keyboard.type(texte, delay=15)


def run():
    donnees()
    SHOTS.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        for device, width, height in [("telephone", 360, 800), ("ordinateur", 1100, 900)]:
            context = browser.new_context(service_workers="block", viewport={"width": width, "height": height}, has_touch=device == "telephone")
            context.add_init_script("window.__fixtureDeny = [];")  # règles publiées : le film ajouté entre directement dans la base
            unexpected = install_routes(context, fixture=catalogue_fixture())
            calls = []
            context.route(re.compile(r"https://api\.themoviedb\.org/.*"), faux_tmdb(calls))
            page = context.new_page()
            errors = errors_on(page)
            ready(page)
            assert page.evaluate("CC.filmInfo('les-affranchis-1990') && CC.filmInfo('le-voyage-de-chihiro-2001')")

            # 1. Le titre original trouve le film du carnet, sans réseau : la ligne montre le titre du carnet, l'autre titre en petit.
            taper(page, "goodfel")
            ligne = page.locator('#qSug [data-qsug="les-affranchis-1990"]')
            ligne.wait_for()
            assert ligne.locator("span").inner_text() == "Les Affranchis"
            assert "GoodFellas" in ligne.locator("small").inner_text() and "1990" in ligne.locator("small").inner_text()
            assert "GoodFellas" not in " ".join(page.locator("#qSug button span").all_inner_texts()), "le titre affiché reste celui du carnet"
            # La petite affiche : elle vient des données du carnet, en petit.
            affiche = ligne.locator("img.qp")
            assert affiche.count() == 1 and "/t/p/w92/v4c6WMVqUlSJHMyjHNj72iTFGhm.jpg" in affiche.get_attribute("src")
            box = affiche.bounding_box()
            assert 20 <= box["width"] <= 34 and 30 <= box["height"] <= 50, box
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            # Mesurées d'un seul coup : la liste peut se redessiner entre deux mesures.
            hauteurs = suggestions(page).evaluate_all("L => L.map(b => b.getBoundingClientRect().height)")
            assert hauteurs and all(h >= 40 for h in hauteurs), hauteurs
            if device == "telephone":
                page.screenshot(path=SHOTS / "recherche-titre-original.png", animations="disabled")
            ligne.click()
            page.wait_for_function("document.querySelector('#q').value === 'Les Affranchis'")
            assert page.locator('#main .film[data-id="les-affranchis-1990"]').first.is_visible()
            assert not page.locator('#main .film[data-id="les-affranchis-1990"] .mus').count(), "pas de compositeur connu : pas de ligne"

            # 2. La traduction (du français vers l'anglais et l'inverse) : la liste aussi suit.
            taper(page, "Spirited Away")
            page.wait_for_function("document.querySelector('#main .film[data-id=\"le-voyage-de-chihiro-2001\"]')")
            assert page.locator('#qSug [data-qsug="le-voyage-de-chihiro-2001"] span').inner_text() == "Le Voyage de Chihiro"
            taper(page, "Nineteen Eighty")
            page.locator('#qSug [data-qsug="1984-1984"]').wait_for()
            taper(page, "Ferris")
            suggestions(page).first.wait_for()
            assert page.locator("#qSug button span").count() >= 1

            # 3. Le carnet ne connaît pas encore ce titre : TMDB reconnaît le film, qui apparaît et s'apprend pour la prochaine fois.
            taper(page, "zzgoodfellas")
            page.locator('#qSug [data-qsug="les-affranchis-1990"]').wait_for(timeout=5000)
            assert "Zzgoodfellas" in page.locator('#qSug [data-qsug="les-affranchis-1990"] small').inner_text()
            page.wait_for_function("document.querySelector('#main .film[data-id=\"les-affranchis-1990\"]')")
            assert "Zzgoodfellas" in page.evaluate("localStorage.getItem('carnetTitresV1')")
            page.locator("#qx").click()
            taper(page, "zzgoodf")
            page.locator('#qSug [data-qsug="les-affranchis-1990"]').wait_for(timeout=3000)  # appris : plus besoin du réseau

            # 4. Un film absent du carnet : TMDB le propose avec son affiche, un geste l'ajoute (le choix évite une nouvelle recherche).
            taper(page, "zzfakefilm")
            nouveau = page.locator("#qSug [data-qnew]")
            nouveau.first.wait_for(timeout=5000)
            assert nouveau.count() == 2, "le film et la série, pas la personne"
            assert "Pas dans le carnet" in nouveau.first.locator("small").inner_text() and "Zzfakefilm Original" in nouveau.first.locator("small").inner_text()
            assert "/t/p/w92/zzfake.jpg" in nouveau.first.locator("img.qp").get_attribute("src")
            if device == "telephone":
                page.screenshot(path=SHOTS / "recherche-pas-dans-le-carnet.png", animations="disabled")
            nouveau.first.click()
            titre = page.locator("form[data-addform] [name=titre]")
            titre.wait_for()
            assert titre.input_value() == "Zzfakefilm" and page.locator("form[data-addform] [name=annee]").input_value() == "2020"
            avant = len([u for u in calls if "/search/movie" in u])
            page.locator("form[data-addform] button[type=submit]").click()
            page.wait_for_function("((__fixture.ajouts || {})['zzfakefilm-2020'] || {}).uid === 'test-membre'")
            page.wait_for_function("!!(((__fixture.ajouts || {})['zzfakefilm-2020'] || {}).tmdb || {}).id", timeout=8000)
            tm = page.evaluate("__fixture.ajouts['zzfakefilm-2020'].tmdb")
            assert tm["id"] == 12345 and tm["mus"] == ["Marc Musique"] and tm["d"] == "Jeanne Test" and tm["poster"] == "/zzfake.jpg", tm
            assert len([u for u in calls if "/search/movie" in u]) == avant, "le film choisi ne se cherche pas une seconde fois"
            # Et sa fiche montre son compositeur.
            page.wait_for_function("document.querySelector('#main .film[data-id=\"zzfakefilm-2020\"] .mus')")
            assert page.locator('#main .film[data-id="zzfakefilm-2020"] .mus').first.inner_text() == "♪ Musique : Marc Musique"

            # 5. Suggestions pendant l'ajout d'un film (idée 33) : on écrit le titre, TMDB propose, un toucher remplit titre et année.
            page.locator("#qx").click()
            page.locator("#q").fill("Zzzz rien du tout")
            page.locator("[data-addq]").first.click()
            titre = page.locator("form[data-addform] [name=titre]")
            titre.fill("")
            titre.type("Zzautrefilm", delay=20)
            choix = page.locator("form[data-addform] .addsug button")
            choix.first.wait_for(timeout=5000)
            assert choix.count() == 2
            assert "/t/p/w92/zzautre.jpg" in choix.first.locator("img.qp").get_attribute("src")
            assert "2018" in choix.first.locator("small").inner_text()
            if device == "telephone":
                page.screenshot(path=SHOTS / "ajout-suggestions.png", animations="disabled")
            choix.first.click()
            assert titre.input_value() == "Zzautrefilm" and page.locator("form[data-addform] [name=annee]").input_value() == "2018"
            assert page.locator("form[data-addform] .addsug button").count() == 0
            # Un film déjà dans le carnet : la suggestion le dit, et la toucher l'ouvre au lieu de l'ajouter en double.
            titre.fill("")
            titre.type("zzgoodfellas", delay=20)
            dedans = page.locator("form[data-addform] .addsug button")
            dedans.first.wait_for(timeout=5000)
            assert "Déjà dans le carnet" in dedans.first.locator("small").inner_text()
            dedans.first.click()
            page.wait_for_function("document.querySelector('#q').value === 'Les Affranchis'")
            assert page.locator("form[data-addform]").count() == 0

            # 6. Le compositeur sur la fiche (idée 34).
            taper(page, "Shining")
            page.locator('#main .film[data-id="shining-1980"]').first.wait_for()
            assert page.locator('#main .film[data-id="shining-1980"] .mus').first.inner_text() == "♪ Musique : Wendy Carlos et Rachel Elkind"
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
            assert not errors, errors
            assert not unexpected, unexpected
            context.close()
        browser.close()
    print("Recherche : titres originaux, affiches, suggestions d'ajout et compositeur : OK")


if __name__ == "__main__":
    run()
