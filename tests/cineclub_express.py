"""Idée 28 : Express propose d'abord les films que le plus de monde a vus (trois niveaux de notoriété), pour récolter vite les
premières notes, et s'ouvre tout seul, une seule fois, pour un compte tout neuf (jamais pour un compte ancien ou qui a déjà des notes)."""
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import ready, errors_on

ROOT = cf.ROOT
SRC = (ROOT / "carnet-de-films/index.html").read_text(encoding="utf-8")


def iso(delta):
    return (datetime.now(timezone.utc) - delta).strftime("%Y-%m-%dT%H:%M:%S.000Z")


def tiers():
    """Les trois listes de notoriété, lues dans le code de la page."""
    body = re.search(r"NOTO_L = \{(.*?)\n  \};", SRC, re.S).group(1)
    parts = re.split(r"\n\s+([321]):\n", "\n" + body)
    out = {}
    for number, text in zip(parts[1::2], parts[2::2]):
        out[int(number)] = "".join(re.findall(r'"([^"]*)"', text)).split()
    return out


def new_member(created=None, notes=0):
    fixture = cf.catalogue_fixture()
    me = fixture["profils"]["test-membre"]
    me["rep"] = {}
    ids = [e["id"] for e in fixture["films"]["s01-test"]["films"]]
    for i in range(notes):
        me["rep"][ids[i]] = {"etat": "vu", "note10": 8}
    if created:
        me["cree"] = created
    return fixture


def open_page(browser, fixture, mobile=False):
    kw = dict(viewport={"width": 390, "height": 860}, has_touch=True, is_mobile=True) if mobile else dict(viewport={"width": 1100, "height": 800})
    context = browser.new_context(service_workers="block", **kw)
    unexpected = cf.install_routes(context, fixture=fixture)
    page = context.new_page()
    return context, page, errors_on(page), unexpected


def run():
    lists = tiers()
    flat = [i for t in (3, 2, 1) for i in lists[t]]
    assert len(lists[3]) >= 30 and len(lists[2]) >= 80 and len(lists[1]) >= 100, {t: len(v) for t, v in lists.items()}
    assert len(flat) == len(set(flat)), "un film ne peut être que dans un seul niveau"
    top = set(lists[3])
    known = top | set(lists[2])

    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])

        # ---- Compte tout neuf : Express s'ouvre seul, et les premiers films sont parmi les plus connus.
        context, page, errors, unexpected = open_page(browser, new_member(iso(timedelta(minutes=2))), mobile=True)
        ready(page)
        page.locator("#xp").wait_for(state="visible")
        assert page.locator("#xpTitle").inner_text() == "Express"
        missing = page.evaluate("ids => ids.filter(id => !CC.filmInfo(id))", flat)
        assert not missing, "films de la liste de notoriété absents du catalogue : %s" % missing
        asked = []
        boussole = 0
        for step in range(12):
            # Toutes les six réponses, une question de la Boussole (17 décembre) : on y répond, elle s'enregistre.
            if page.locator("#xpBody .xp-ask").count():
                assert "affiner ta boussole" in page.locator("#xpBody .xp-ask").inner_text().lower()
                page.locator('#xpBody [data-xpq="1"]').click()
                boussole += 1
            card = page.locator("#xpBody .xp-card:not(.xp-ask)")
            card.wait_for()
            asked.append(card.get_attribute("data-film"))
            page.locator('#xpBody .xp-small [data-xp="vu"]' if step % 3 else '#xpBody [data-xp="7"]').first.click()
            if page.locator("#xpBody .xp-reward").count():
                page.locator("#xpBody [data-xpgo]").click()
        assert len(set(asked)) == len(asked), asked
        assert boussole >= 1, "une question de la Boussole est posée dans Express"
        page.wait_for_function("() => CC.me.quiz && Object.values(CC.me.quiz).includes(1)")
        assert all(i in top for i in asked[:2]), ("les deux premiers films sont les plus connus", asked[:2])
        assert sum(i in top for i in asked[:4]) >= 3, asked[:4]
        assert sum(i in known for i in asked) >= 10, ("au moins dix des douze premiers films sont connus", [i for i in asked if i not in known])
        # Un film inconnu du grand public ne passe pas avant : aucun des douze n'est hors des listes.
        assert not [i for i in asked if i not in flat], asked
        page.locator("[data-xpclose]").click()
        page.locator("#xp").wait_for(state="hidden")
        # Il ne s'ouvre qu'une fois : après un rechargement, on reste sur le carnet.
        # (Le faux Firestore repart de zéro à chaque chargement : on lui rend l'état d'avant, comme le ferait la vraie base.)
        saved = page.evaluate("() => JSON.parse(JSON.stringify(__fixture))")
        context.add_init_script("window.__fixture = " + json.dumps(saved) + ";")
        page.reload(wait_until="networkidle")
        page.wait_for_function("window.CC && CC.me && CC.filmInfo && CC.filmInfo('matrix-1999')")
        if page.locator("#introX").is_visible():
            page.locator("#introX").click()
        page.locator("#intro").wait_for(state="hidden")
        page.wait_for_timeout(1200)
        assert page.locator("#xp").is_hidden(), "Express ne se rouvre pas tout seul une deuxième fois"
        # Le bouton Express, lui, marche toujours et recommence par les films les plus connus qui restent.
        page.locator("#ccXp").click()
        again = page.locator("#xpBody .xp-card").get_attribute("data-film")
        assert again in known and again not in asked, again
        assert not errors, errors
        assert not unexpected, unexpected
        context.close()

        # ---- Compte ancien, compte sans date, compte neuf mais déjà noté : jamais d'ouverture automatique.
        for label, fixture in [
            ("ancien", new_member(iso(timedelta(days=3)))),
            ("sans date", new_member(None)),
            ("neuf mais noté", new_member(iso(timedelta(minutes=5)), notes=4)),
        ]:
            context, page, errors, unexpected = open_page(browser, fixture)
            ready(page)
            page.wait_for_timeout(1200)
            assert page.locator("#xp").is_hidden(), "compte %s : Express ne s'ouvre pas tout seul" % label
            assert not errors, (label, errors)
            context.close()

        # ---- Les films connus d'abord, sur ordinateur aussi, et un membre qui dit « Pas vu » à tout : l'ordre continue de bouger.
        context, page, errors, unexpected = open_page(browser, new_member(iso(timedelta(minutes=1))))
        ready(page)
        page.locator("#xp").wait_for(state="visible")
        first = []
        for _ in range(8):
            if page.locator("#xpBody .xp-ask").count():
                page.locator("#xpBody [data-xpqskip]").click()                # « Passer » : on revient aux films
            card = page.locator("#xpBody .xp-card:not(.xp-ask)")
            card.wait_for()
            first.append(card.get_attribute("data-film"))
            page.locator('#xpBody [data-xp="pv"]').click()
            if page.locator("#xpBody .xp-reward").count():
                page.locator("#xpBody [data-xpgo]").click()
        assert len(set(first)) == 8, first
        assert sum(i in known for i in first) >= 7, [i for i in first if i not in known]
        assert not errors, errors
        context.close()
        browser.close()
    print("Express : films connus d'abord, ouverture unique pour un compte neuf.")


if __name__ == "__main__":
    run()
