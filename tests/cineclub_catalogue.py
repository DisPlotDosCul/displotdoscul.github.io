"""Idées du 5 décembre : synopsis partout, John Hughes, thèmes « Le quatrième mur » et « Pour enfants, mais traumatisants »,
une ligne sur la manière de chaque réalisateur, et aucun doublon quand un film des compléments existe déjà dans la base."""
import csv
import json
import re
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import ready, errors_on

ROOT = cf.ROOT
COMP = json.loads((ROOT / "carnet-de-films/complements.json").read_text(encoding="utf-8"))
with (ROOT / "donnees/catalogue-films.csv").open(encoding="utf-8") as stream:
    CSV = {row["identifiant"]: row for row in csv.DictReader(stream, delimiter=";")}


def synopsis(fid):
    return ((COMP["fiches"].get(fid) or {}).get("p") or CSV.get(fid, {}).get("résumé") or "").strip()


def data_checks():
    ids = set(CSV)
    for section in COMP["sections"].values():
        ids |= {film["id"] for film in section.get("films", [])}
    # Tous les films ont un synopsis (idées 19 et 20) : plus de note de liste à sa place.
    missing = sorted(fid for fid in ids if not synopsis(fid))
    assert not missing, f"films sans synopsis : {missing[:10]}"
    # Le Feu follet n'est pas un film de la Nouvelle Vague (idée 17).
    assert COMP["corrections"]["le-feu-follet-1963"]["mv"] == "modernite-europeenne"
    # Les films ajoutés ont une fiche complète et cinq pondérations de goûts qui font dix.
    for fid in ("the-breakfast-club-1985", "bambi-1942", "pierrot-le-fou-1965", "fleabag-serie-2016", "gremlins-1984"):
        fiche = COMP["fiches"][fid]
        assert fiche["p"] and fiche["duree"] and fiche["mv"] and fiche["k"] and fiche["th"], fid
        weights = COMP["familles"][fid]
        assert re.fullmatch(r"\d{5}", weights) and sum(map(int, weights)) == 10, (fid, weights)
    # Les lignes de « Par réalisateurs » : une phrase courte par cinéaste.
    assert len(COMP["realisateurs"]) >= 150 and all(len(text) <= 90 for text in COMP["realisateurs"].values())
    # Chaque sous-catégorie ne cite que des films de sa liste.
    for sid in ("s60-john-hughes", "s61-quatrieme-mur", "s62-enfants-traumatisants"):
        section = COMP["sections"][sid]
        listed = {film["id"] for film in section["films"]}
        for part in section.get("parties", []):
            assert set(part["ids"]) <= listed, (sid, part["titre"])
    print("données : synopsis partout, fiches complètes, réalisateurs : OK", flush=True)


def chips(page):
    return [re.sub(r"\s+", " ", text).strip() for text in page.locator(".sx-open .sx-c").all_inner_texts()]


def open_section(page, tile, sid):
    """Ouvre la catégorie (si ce n'est pas déjà fait) puis déplie la liste, sans la refermer si elle est ouverte."""
    target = page.locator(f'[data-sx="{sid}"]')
    if not target.is_visible():
        page.locator(f'[data-tile="{tile}"]').click()
    if target.get_attribute("aria-expanded") != "true":
        target.click()
    page.locator(f'[data-sx="{sid}"][aria-expanded="true"]').wait_for()
    page.locator(".sx-open .sx-c").first.wait_for()


def run():
    data_checks()
    fixture = cf.catalogue_fixture()
    # Un film déjà présent dans la base sous un autre identifiant (même titre, même année).
    fixture["films"]["s01-test"]["films"].append({"id": "ferris-bueller-s-day-off-1986", "t": "La Folle Journée de Ferris Bueller", "y": 1986, "d": "John Hughes", "r": ""})
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        for width in (360, 1100):
            context = browser.new_context(service_workers="block", viewport={"width": width, "height": 800}, has_touch=width < 600, is_mobile=width < 600)
            unexpected = cf.install_routes(context, fixture)
            page = context.new_page()
            errors = errors_on(page)
            ready(page)
            page.wait_for_timeout(800)

            # Aucun doublon : le film des compléments prend l'identifiant de la base.
            assert page.evaluate("!!CC.filmInfo('ferris-bueller-s-day-off-1986')")
            assert page.evaluate("!CC.filmInfo('la-folle-journee-de-ferris-bueller-1986')"), "film en double"

            # « Le quatrième mur » : trois sous-catégories, seize films ; Ferris Bueller y est avec la fiche des compléments.
            open_section(page, "themes", "s61-quatrieme-mur")
            assert chips(page) == ["Il te regarde dans les yeux 9", "Le film sait qu'il est un film 4", "Tu es complice 3", "Toute la liste 16"], chips(page)
            page.locator(".sx-open .sx-c").first.click()
            ferris = page.locator('.film[data-id="ferris-bueller-s-day-off-1986"]')
            ferris.wait_for(state="attached")
            assert ferris.locator(".why").inner_text().startswith("Ferris, lycéen de Chicago")
            assert "te renvoie chez toi" in ferris.locator(".why + .ctx").inner_text()
            assert page.locator('.film[data-id="fleabag-serie-2016"]').count() == 1

            # « Pour enfants, mais traumatisants » : quatre sous-catégories, dix-sept films dont Maman, j'ai raté l'avion.
            open_section(page, "themes", "s62-enfants-traumatisants")
            assert chips(page) == ["Seul face à des adultes dangereux 4", "Une mort qu'on n'oublie pas 4", "Des mondes qui basculent 6", "Mignon… puis sanglant 3", "Toute la liste 17"], chips(page)
            page.locator(".sx-open .sx-c").first.click()
            assert page.locator('.film[data-id="maman-j-ai-rate-l-avion-1990"]').count() == 1
            assert page.locator('.film[data-id="coraline-2009"]').count() == 1

            # John Hughes : ses films sont dans « Par réalisateurs », avec une ligne sur sa manière ; chaque fiche a son synopsis.
            open_section(page, "realisateurs", "real-amerique-nord")
            hughes = page.locator(".sx-open .sx-c", has_text="John Hughes")
            assert hughes.count() == 1 and re.search(r"\b5\b", hughes.inner_text()), hughes.all_inner_texts()
            hughes.click()
            page.wait_for_selector('.film[data-id="the-breakfast-club-1985"]', state="attached")
            assert page.locator(".subp-a").first.inner_text() == COMP["realisateurs"]["john hughes"]
            for fid in ("the-breakfast-club-1985", "seize-bougies-pour-sam-1984", "oncle-buck-1989", "un-ticket-pour-deux-1987"):
                card = page.locator(f'.film[data-id="{fid}"]')
                assert card.count() == 1, fid
                assert card.locator(".why").inner_text().strip() == synopsis(fid), fid
            # Les Coen : quatorze films et la ligne sur leur manière.
            page.locator(".sx-open .sx-c", has_text="Coen").first.click()
            page.wait_for_selector('.film[data-id="fargo-1996"]', state="attached")
            assert page.locator(".subp-a").first.inner_text() == COMP["realisateurs"]["joel et ethan coen"]
            assert page.locator(".film").count() >= 14

            # Pearl et American Psycho : le synopsis d'abord, puis la note de la liste en plus petit (idées 19 et 20), sans doublon.
            for fid, part in (("pearl-2022", "Sourires forcés"), ("american-psycho-2000", "Manipulateurs")):
                open_section(page, "themes", "s58-sourire-non-duchenne")
                page.locator(".sx-open .sx-c", has_text=part).first.click()
                card = page.locator(f'.film[data-id="{fid}"]')
                card.wait_for(state="attached")
                assert card.locator(".why").inner_text().strip() == synopsis(fid), fid
                note = card.locator(".why + .ctx")
                assert note.count() == 1 and note.inner_text().strip() != card.locator(".why").inner_text().strip(), fid
                order = card.evaluate("e => [...e.querySelectorAll('.why, .why + .ctx')].map(x => x.className)")
                assert order == ["why", "ctx"], order

            assert not errors and not unexpected, (errors, unexpected)
            print(f"{width} px : thèmes, John Hughes, réalisateurs, synopsis, aucun doublon : OK", flush=True)
            context.close()
        browser.close()


if __name__ == "__main__":
    run()
