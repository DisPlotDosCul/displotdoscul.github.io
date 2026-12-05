"""Idée 21 : « Départager mes films ». Deux films notés à 0,5 près : on choisit celui qu'on préfère, et leurs notes se rangent dans cet ordre
en bougeant d'un cheveu ; rien ne bouge quand l'ordre était déjà bon ; « Autant l'un que l'autre » les met à égalité ; « Annuler » remet les
notes d'avant ; un couple déjà posé ne revient pas, même après un rechargement."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import ready, errors_on

A, B = "shining-1980", "titanic-1997"


def tmdb(route):
    if "image.tmdb.org" in route.request.url:
        route.fulfill(content_type="image/png", body=cf.PIXEL_PNG)
    else:
        route.fulfill(content_type="application/json", body='{"results":[]}')


def new_page(browser, fixture=None, mobile=True, guest=False):
    kw = dict(viewport={"width": 390, "height": 860}, has_touch=True, is_mobile=True) if mobile else dict(viewport={"width": 1100, "height": 800})
    context = browser.new_context(service_workers="block", **kw)
    unexpected = cf.install_routes(context, fixture=fixture) if fixture is not None else cf.install_routes(context)
    context.route("**/api.themoviedb.org/**", tmdb)
    context.route("**/image.tmdb.org/**", tmdb)
    if guest:
        context.add_init_script("sessionStorage.setItem('carnetVueAmisV1', '1');")
    page = context.new_page()
    return context, page, errors_on(page), unexpected


def two(note_a, note_b):
    """Un membre qui n'a noté que deux films : le seul couple possible."""
    fixture = cf.catalogue_fixture()
    fixture["profils"]["test-membre"]["rep"] = {A: {"etat": "vu", "note10": note_a}, B: {"etat": "vu", "note10": note_b}}
    return fixture


def notes(page):
    return page.evaluate("() => Object.fromEntries(Object.entries(__fixture.profils['test-membre'].rep || {}).map(([k, v]) => [k, v.note10]))")


def open_duel(page):
    cf.open_more(page)
    page.locator("#ccQuiz").click()
    page.locator("#qzPanel [data-qzduel]").click()
    page.locator("#duelPanel").wait_for(state="visible")


def pick(page, film):
    page.locator('#duelPanel [data-duelpick="%s"]' % film).click()
    page.wait_for_function("() => /→|disaient déjà ça|Plus de duel/.test(document.querySelector('#duelPanel').innerText)")
    page.wait_for_timeout(250)


def case(browser, note_a, note_b, action, expect, label):
    """Un membre, deux films : on fait l'action et on vérifie les deux notes qui en sortent."""
    context, page, errors, unexpected = new_page(browser, two(note_a, note_b))
    ready(page)
    open_duel(page)
    assert page.locator("#duelPanel .du-c").count() == 2, label
    action(page)
    got = notes(page)
    assert got == expect, (label, got, expect)
    assert not errors, errors
    assert not unexpected, unexpected
    context.close()


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])

        # ---- Le préféré avait la plus petite note : les deux notes se croisent, chacune de la moitié du chemin (7,7 et 8 → 8 et 7,8).
        case(browser, 8, 7.7, lambda p: pick(p, B), {A: 7.8, B: 8}, "préféré à la plus petite note")
        # ---- L'ordre était déjà bon (écart de 0,4) : rien ne bouge.
        case(browser, 9, 8.6, lambda p: pick(p, A), {A: 9, B: 8.6}, "ordre déjà bon")
        # ---- Deux notes égales au maximum : le préféré garde 10, l'autre perd 0,2.
        case(browser, 10, 10, lambda p: pick(p, A), {A: 10, B: 9.8}, "égalité au maximum")
        # ---- Deux notes égales au minimum : le préféré gagne 0,2 sans passer sous 1.
        case(browser, 1, 1, lambda p: pick(p, B), {A: 1, B: 1.2}, "égalité au minimum")
        # ---- Écart d'un dixième dans le bon sens : l'écart est porté à 0,2.
        case(browser, 8.1, 8, lambda p: pick(p, A), {A: 8.2, B: 8}, "écart d'un dixième")
        # ---- Autant l'un que l'autre : les deux notes se rejoignent au milieu (8 et 7,7 → 7,9).
        case(browser, 8, 7.7, lambda p: (p.locator("#duelPanel [data-dueltie]").click(), p.wait_for_timeout(300)), {A: 7.9, B: 7.9}, "autant l'un que l'autre")
        # ---- Passer : aucune note ne change.
        case(browser, 8, 7.7, lambda p: (p.locator("#duelPanel [data-duelskip]").click(), p.wait_for_timeout(300)), {A: 8, B: 7.7}, "passer")

        # ---- Annuler, message, plus de duel, mémoire après rechargement, Échap et résumé à la fermeture.
        context, page, errors, unexpected = new_page(browser, two(8, 7.7))
        ready(page)
        open_duel(page)
        assert page.locator("#qzPanel").is_hidden(), "la Boussole laisse la place au duel"
        assert page.locator("#duelPanel .du-q").inner_text() == "Lequel préfères-tu ?"
        assert page.evaluate("document.activeElement && document.activeElement.className") == "du-c", "le premier choix a déjà le focus"
        assert page.locator("#duelPanel [data-duelundo]").count() == 0, "rien à annuler au début"
        pick(page, B)
        msg = page.locator("#duelPanel .du-sum").inner_text()
        assert "7,7 → 8" in msg and "8 → 7,8" in msg and "1 duel" in msg, msg
        assert page.locator("#duelPanel .du-c").count() == 0 and "Plus de duel à proposer" in page.locator("#duelBody").inner_text()
        assert page.locator("#duelPanel [data-duelxp]").is_visible()
        page.locator("#duelPanel [data-duelundo]").click()
        page.wait_for_timeout(300)
        assert notes(page) == {A: 8, B: 7.7}, notes(page)
        assert page.locator("#duelPanel .du-c").count() == 2 and "Annulé" in page.locator("#duelPanel .du-sum").inner_text()
        pick(page, A)
        assert notes(page) == {A: 8, B: 7.7}, "l'ordre était déjà bon (écart de 0,3) : rien ne bouge"
        assert "Tes notes disaient déjà ça" in page.locator("#duelPanel .du-sum").inner_text()
        # Échap referme le duel, avec un petit résumé, et le couple posé ne revient pas, même après un rechargement.
        page.keyboard.press("Escape")
        page.locator("#duelPanel").wait_for(state="hidden")
        assert "1 duel" in page.locator("#toast").text_content(), page.locator("#toast").text_content()
        saved = page.evaluate("() => JSON.parse(JSON.stringify(__fixture))")
        context.add_init_script("window.__fixture = " + json.dumps(saved) + ";")
        page.reload(wait_until="networkidle")
        page.wait_for_function("window.CC && CC.me && CC.filmInfo && CC.filmInfo('matrix-1999')")
        if page.locator("#introX").is_visible():
            page.locator("#introX").click()
        page.locator("#intro").wait_for(state="hidden")
        page.evaluate("CC.openDuel()")
        page.locator("#duelPanel").wait_for(state="visible")
        assert page.locator("#duelPanel .du-c").count() == 0 and "Plus de duel à proposer" in page.locator("#duelBody").inner_text(), "le couple déjà posé ne revient pas"
        assert not errors, errors
        assert not unexpected, unexpected
        context.close()

        # ---- Un membre avec beaucoup de films notés : chaque couple est différent, seuls les deux films du duel bougent, d'au plus 0,4.
        context, page, errors, unexpected = new_page(browser)
        ready(page)
        open_duel(page)
        seen = set()
        for step in range(8):
            ids = page.locator("#duelPanel .du-c").evaluate_all("els => els.map(e => e.dataset.duelpick)")
            assert len(ids) == 2 and ids[0] != ids[1], ids
            key = "|".join(sorted(ids))
            assert key not in seen, ("un couple ne revient pas", key, sorted(seen))
            seen.add(key)
            before = notes(page)
            assert abs(before[ids[0]] - before[ids[1]]) <= 0.5 + 1e-9, ("deux films notés à 0,5 près", ids, before)
            win = ids[step % 2]
            pick(page, win)
            after = notes(page)
            lose = ids[1 - step % 2]
            moved = [k for k in after if after[k] != before.get(k)]
            assert set(moved) <= set(ids), ("seuls les deux films du duel bougent", moved)
            assert after[win] - after[lose] >= 0.2 - 1e-9, (win, lose, before, after)
            assert all(abs(after[k] - before[k]) <= 0.4 + 1e-9 for k in ids), ("d'un cheveu", before, after)
            assert 1 <= after[win] <= 10 and 1 <= after[lose] <= 10
        page.locator("#duelPanel [data-duelclose]").click()
        assert "8 duels" in page.locator("#toast").text_content(), page.locator("#toast").text_content()
        assert not errors, errors
        assert not unexpected, unexpected
        context.close()

        # ---- Pas assez de films notés : une phrase et un bouton pour aller noter ; en vue amie, le duel ne s'ouvre pas.
        fixture = cf.catalogue_fixture()
        fixture["profils"]["test-membre"]["rep"] = {A: {"etat": "vu", "note10": 8}}
        context, page, errors, unexpected = new_page(browser, fixture)
        ready(page)
        open_duel(page)
        assert "au moins deux films" in page.locator("#duelBody").inner_text()
        page.locator("#duelPanel [data-duelxp]").click()
        page.locator("#xp").wait_for(state="visible")
        assert page.locator("#duelPanel").is_hidden()
        assert not errors, errors
        context.close()
        context, page, errors, unexpected = new_page(browser, two(8, 7.7), guest=True)
        ready(page)
        page.evaluate("CC.openDuel()")
        assert page.locator("#duelPanel").is_hidden(), "pas de duel en vue amie"
        assert notes(page) == {A: 8, B: 7.7}
        assert not errors, errors
        context.close()
        browser.close()
    print("Départager mes films : ok")


if __name__ == "__main__":
    run()
