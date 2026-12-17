"""Idée 13 : « Films qui me ressemblent ». Un quiz sur la personne (caractère, loisirs, travail, amour, famille, situations, goûts de cinéma,
quelques mots libres), une question par écran avec des boutons à toucher, puis cinq « lequel te ressemble le plus ? » avec deux films.
Les réponses pèsent sur des thèmes ; les films pas encore vus sont rangés dans la liste « Films qui me ressemblent » de Mon carnet.
Le profil est privé : il est rangé dans « réglages » (lisible par soi seul), et gardé sur l'appareil tant que les règles ne sont pas publiées."""
import csv
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import ready, errors_on

ROOT = Path(__file__).resolve().parent.parent
PHRASE = "Je fais de la contorsion et de la plongée en apnée"


def cirque_ids():
    """Les films du catalogue qui portent le mot-clé « cirque » ou « danse »."""
    with (ROOT / "donnees/catalogue-films.csv").open(encoding="utf-8") as stream:
        return {r["identifiant"] for r in csv.DictReader(stream, delimiter=";")
                if {k.strip() for k in r["mots-clés"].split(",")} & {"cirque", "danse"}}


def tmdb(route):
    if "image.tmdb.org" in route.request.url:
        route.fulfill(content_type="image/png", body=cf.PIXEL_PNG)
    else:
        route.fulfill(content_type="application/json", body='{"results":[]}')


def new_page(browser, deny=None, size=(390, 860)):
    context = browser.new_context(service_workers="block", viewport={"width": size[0], "height": size[1]}, has_touch=True, is_mobile=True)
    if deny is not None:
        context.add_init_script("window.__fixtureDeny = " + json.dumps(deny) + ";")
    unexpected = cf.install_routes(context, fixture=cf.catalogue_fixture())
    context.route("**/api.themoviedb.org/**", tmdb)
    context.route("**/image.tmdb.org/**", tmdb)
    page = context.new_page()
    return context, page, errors_on(page), unexpected


def start(page):
    cf.open_more(page)
    page.locator("#ccQuiz").click()
    page.locator("#qzPanel [data-qzvie]").click()
    page.locator("#viePanel").wait_for(state="visible")
    page.wait_for_function("() => !!document.querySelector('#viePanel .du-q')")


def progress(page):
    return page.evaluate("() => { const b = document.querySelector('#viePanel [role=progressbar]'); return b ? +b.getAttribute('aria-valuenow') : 0; }")


def question(page):
    return page.locator("#viePanel .du-q").inner_text()


def wait_question(page, text):
    page.wait_for_function("t => { const q = document.querySelector('#viePanel .du-q'); return !!q && q.textContent.indexOf(t) >= 0; }", arg=text)


def wait_after(page, n):
    """Attend que l'écran suivant celui numéro n soit là (ou l'écran de fin, sans barre)."""
    page.wait_for_function("n => { const b = document.querySelector('#viePanel [role=progressbar]'); return !b || +b.getAttribute('aria-valuenow') > n; }", arg=n)


def option(page, label):
    return page.locator("#viePanel [data-vieo]", has_text=label)


def click_and_wait(page, locator):
    n = progress(page)
    locator.click()
    wait_after(page, n)


def skip_all(page):
    for _ in range(30):
        skip = page.locator("#viePanel [data-vieskip]")
        if not skip.count():
            return
        click_and_wait(page, skip)
    raise AssertionError("le quiz ne se termine pas avec « Passer »")


def profile(page):
    return page.evaluate("() => JSON.parse(localStorage.getItem('ccVieV1-test-membre') || 'null')")


def ids(page, sid="ressemble"):
    return page.evaluate("(sid) => [...document.querySelectorAll('#sec-' + CSS.escape(sid) + ' .film[data-id]')].map(x => x.dataset.id)", sid)


def inside(page, selector):
    """Le panneau tient dans l'écran (rien ne dépasse en haut ou en bas)."""
    box = page.locator(selector).bounding_box()
    height = page.evaluate("window.innerHeight")
    assert box["y"] >= 0 and box["y"] + box["height"] <= height + 1, (selector, box, height)


def run():
    circus = cirque_ids()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])

        # ===== Règles des carnets pas encore publiées : le profil reste sur l'appareil.
        context, page, errors, unexpected = new_page(browser)
        ready(page)

        # ---- Avant le quiz : la liste existe dans Mon carnet, avec un bouton pour le faire.
        page.locator('[data-tile="carnet"]').click()
        page.locator('#toc [data-s="ressemble"]').wait_for(state="visible")
        page.locator('#toc [data-s="ressemble"]').click()
        page.locator("#sec-ressemble").wait_for(state="visible")
        assert "Fais le quiz" in page.locator("#sec-ressemble .vide").inner_text()
        assert page.locator("#sec-ressemble .film[data-id]").count() == 0
        page.locator("#sec-ressemble [data-vieopen]").click()
        page.locator("#viePanel").wait_for(state="visible")
        page.keyboard.press("Escape")
        page.locator("#viePanel").wait_for(state="hidden")

        # ---- Le quiz depuis la Boussole : une question par écran, que des boutons.
        start(page)
        assert question(page) == "Dans la vie, tu es plutôt…", question(page)
        assert progress(page) == 1
        assert page.locator("#viePanel textarea").count() == 0
        inside(page, "#viePanel")
        # Un choix unique avance tout seul ; « ← Retour » refait la question (la réponse d'avant est annulée).
        click_and_wait(page, option(page, "Seul·e"))
        wait_question(page, "Ce qui te décrit le mieux")
        page.locator("#viePanel [data-vieback]").click()
        wait_question(page, "Dans la vie")
        assert page.locator('#viePanel [data-vieo][aria-pressed="true"]').count() == 0
        click_and_wait(page, option(page, "Entouré·e"))
        # Plusieurs réponses possibles, puis « Suivant ».
        wait_question(page, "Ce qui te décrit le mieux")
        option(page, "Rêveur").click()
        option(page, "Sportif").click()
        assert page.locator('#viePanel [data-vieo][aria-pressed="true"]').count() == 2
        inside(page, "#viePanel")
        click_and_wait(page, page.locator("#viePanel [data-vienext]"))
        wait_question(page, "Ton corps")
        option(page, "Danse, cirque, arts du corps").click()
        click_and_wait(page, page.locator("#viePanel [data-vienext]"))
        wait_question(page, "Tes passions")
        click_and_wait(page, page.locator("#viePanel [data-vieskip]"))      # Passer
        wait_question(page, "chez toi")
        inside(page, "#viePanel")
        click_and_wait(page, page.locator("#viePanel [data-vieskip]"))
        wait_question(page, "Ton travail")
        option(page, "Artiste").click()
        click_and_wait(page, page.locator("#viePanel [data-vienext]"))
        wait_question(page, "En amour")
        click_and_wait(page, option(page, "Pas le sujet"))
        wait_question(page, "Ta famille")
        click_and_wait(page, page.locator("#viePanel [data-vieskip]"))
        # Les épreuves (17 décembre) : on choisit, puis on dit si l'on veut s'y retrouver ou les éviter.
        wait_question(page, "Ce que tu as traversé")
        assert "personne d'autre ne le voit" in page.locator("#viePanel").inner_text()
        option(page, "Un deuil").click()
        click_and_wait(page, page.locator("#viePanel [data-vienext]"))
        wait_question(page, "Les films qui parlent de ça")
        click_and_wait(page, option(page, "Les éviter"))
        wait_question(page, "reconnais")
        click_and_wait(page, page.locator("#viePanel [data-vieskip]"))
        wait_question(page, "Au cinéma")
        click_and_wait(page, page.locator("#viePanel [data-vieskip]"))
        # ---- Quelques mots libres.
        wait_question(page, "Décris-toi")
        assert page.locator("#viePanel textarea").count() == 1
        inside(page, "#viePanel")
        page.locator("#vieTxt").fill(PHRASE)
        click_and_wait(page, page.locator("#viePanel [data-vienext]"))
        # ---- Cinq « lequel te ressemble le plus ? » : deux films avec leur affiche et leur résumé.
        assert question(page) == "Lequel te ressemble le plus ?", question(page)
        cards = page.locator("#viePanel [data-viepick]")
        assert cards.count() == 2
        pair = [c.get_attribute("data-viepick") for c in cards.all()]
        assert pair[0] != pair[1]
        assert page.locator("#viePanel .du-p").count() == 2
        assert all(len(t) > 20 for t in page.locator("#viePanel .vie-s").all_inner_texts()), "chaque carte a un bout de résumé"
        inside(page, "#viePanel")
        # Les deux films sont tirés au hasard : on passe celui-ci, pour que le profil final ne dépende pas du tirage
        # (choisir un film et « Aucun des deux » sont vérifiés plus bas, sur le poids des réponses).
        click_and_wait(page, page.locator("#viePanel [data-vieskip]"))
        assert question(page) == "Lequel te ressemble le plus ?"
        again = [c.get_attribute("data-viepick") for c in page.locator("#viePanel [data-viepick]").all()]
        assert not set(again) & set(pair), "un film déjà montré ne revient pas"
        skip_all(page)                                                     # les quatre autres : Passer
        # ---- Écran de fin : le portrait, sans emoji ni jargon ; le profil reste sur l'appareil.
        page.locator("#viePanel .qz-ok").wait_for()
        tags = page.locator("#viePanel .vie-tag").all_inner_texts()
        assert "le cirque et la danse" in tags, tags
        page.wait_for_function("() => /Gardé sur cet appareil/.test(document.querySelector('#viePanel [role=status]').textContent)")
        saved = profile(page)
        assert saved and saved["v"] == 1 and saved["w"]["cirque"] >= 2, saved
        assert saved["w"].get("solitude", 0) < .35, ("la réponse annulée par « Retour » ne compte pas", saved["w"])
        assert saved["w"]["fete"] >= .5, saved["w"]
        assert {"contorsion", "plongee", "apnee"} <= set(saved["mots"]), saved["mots"]
        assert saved["n"] == 7, saved["n"]
        assert saved["w"]["deuil"] < 0, ("« Les éviter pour l'instant » éloigne les films sur le deuil", saved["w"])
        assert "contorsion et de la" not in json.dumps(saved), "la phrase elle-même n'est jamais gardée"
        assert saved["maj"].startswith("20")

        # ---- « Voir mes films » : la liste, les films pas vus qui ressemblent le plus (cirque, danse) d'abord.
        page.locator("#viePanel [data-vieshow]").click()
        page.locator("#viePanel").wait_for(state="hidden")
        page.locator("#sec-ressemble .film[data-id]").first.wait_for()
        top = ids(page)
        assert 10 <= len(top) <= 40, len(top)
        assert sum(1 for i in top[:6] if i in circus) >= 4, [(i, i in circus) for i in top[:6]]
        seen = page.evaluate("() => Object.keys(CC.me.rep).filter(id => ['vu', 'pas_fini', 'oublie'].includes(CC.me.rep[id].etat))")
        assert not set(top) & set(seen), "les films déjà vus ne sont pas proposés"
        assert "Pour toi : le cirque et la danse" in page.locator('#sec-ressemble .film[data-id="%s"]' % top[0]).inner_text()
        head = page.locator("#sec-ressemble .mpl-h").inner_text()
        assert "Refaire le quiz" in head and "le cirque et la danse" in head, head

        # ---- Rechargement : le profil est retrouvé, la liste est la même.
        ready(page)
        page.evaluate("CC.plOpen('ressemble')")
        page.locator("#sec-ressemble .film[data-id]").first.wait_for()
        assert ids(page) == top, (ids(page)[:5], top[:5])
        assert errors == [] and not unexpected, (errors, unexpected)

        # ---- Tout passer : « pas assez de réponses », et le profil d'avant n'est pas effacé.
        page.locator("#sec-ressemble [data-vieopen]").click()
        page.locator("#viePanel").wait_for(state="visible")
        skip_all(page)
        assert "Pas assez de réponses" in page.locator("#viePanel").inner_text()
        assert profile(page) == saved
        page.locator("#viePanel [data-vieclose]").click()
        page.locator("#viePanel").wait_for(state="hidden")

        # ---- Choisir un film pèse positivement, « Aucun des deux » négativement.
        def run_rounds(action):
            page.locator("#sec-ressemble [data-vieopen]").click()
            page.locator("#viePanel").wait_for(state="visible")
            for _ in range(12):                                            # les douze premiers écrans : Passer (les épreuves passées sautent la question qui suit)
                click_and_wait(page, page.locator("#viePanel [data-vieskip]"))
            for _ in range(5):
                assert question(page) == "Lequel te ressemble le plus ?"
                click_and_wait(page, action())
            page.locator("#viePanel .qz-ok").wait_for()
            return profile(page)
        pick = run_rounds(lambda: page.locator("#viePanel [data-viepick]").first)
        assert pick["n"] == 5 and max(pick["w"].values()) >= 0.7, pick
        none = run_rounds(lambda: page.locator("#viePanel [data-vienone]"))
        assert none["n"] == 5 and max(none["w"].values()) < 0 and min(none["w"].values()) < -.3, none
        page.locator("#viePanel [data-vieclose]").click()
        assert errors == [] and not unexpected, (errors, unexpected)
        context.close()

        # ===== Écrans étroits : rien ne dépasse, même avec huit réponses ou deux cartes de film.
        context, page, errors, unexpected = new_page(browser, size=(360, 640))
        ready(page)
        start(page)
        click_and_wait(page, option(page, "Un peu des deux"))
        click_and_wait(page, page.locator("#viePanel [data-vieskip]"))
        click_and_wait(page, page.locator("#viePanel [data-vieskip]"))
        wait_question(page, "Tes passions")
        assert page.locator("#viePanel [data-vieo]").count() == 13
        inside(page, "#viePanel")
        for _ in range(8):
            click_and_wait(page, page.locator("#viePanel [data-vieskip]"))
        wait_question(page, "Décris-toi")
        inside(page, "#viePanel")
        click_and_wait(page, page.locator("#viePanel [data-vieskip]"))
        assert question(page) == "Lequel te ressemble le plus ?"
        inside(page, "#viePanel")
        for card in page.locator("#viePanel [data-viepick]").all():
            box = card.bounding_box()
            assert 0 <= box["x"] and box["x"] + box["width"] <= 360, box
        page.keyboard.press("Escape")
        page.locator("#viePanel").wait_for(state="hidden")
        assert errors == [] and not unexpected, (errors, unexpected)
        context.close()

        # ===== Règles publiées : le profil est rangé dans « réglages », visible par soi seul, et pas dans le questionnaire de goûts.
        context, page, errors, unexpected = new_page(browser, deny=[])
        ready(page)
        page.wait_for_function("() => !!__fixture.profils['test-membre'].carnet && !!(__fixture.carnets || {})['test-membre__reglages']")
        start(page)
        click_and_wait(page, option(page, "Un peu des deux"))
        wait_question(page, "Ce qui te décrit le mieux")
        click_and_wait(page, page.locator("#viePanel [data-vieskip]"))
        wait_question(page, "Ton corps")
        option(page, "Danse, cirque, arts du corps").click()
        click_and_wait(page, page.locator("#viePanel [data-vienext]"))
        skip_all(page)
        page.wait_for_function("() => /Tes réponses ne sont visibles que par toi/.test(document.querySelector('#viePanel [role=status]').textContent)")
        doc = page.evaluate("() => __fixture.carnets['test-membre__reglages']")
        assert doc["vis"] == "moi" and doc["lect"] == [] and doc["part"] == "reglages", doc
        assert doc["data"]["vie"]["w"]["cirque"] >= 1, doc
        quiz_doc = page.evaluate("() => (__fixture.carnets['test-membre__quiz'] || {}).data || {}")
        assert "vie" not in quiz_doc, "le quiz n'est jamais dans la partie « quiz », que les amis peuvent voir"
        writes = page.evaluate("() => __fixtureWrites.filter(w => w.collection === 'carnets' && w.id === 'test-membre__reglages').length")
        assert writes >= 1
        assert page.evaluate("() => JSON.stringify(__fixture.profils).indexOf('\"vie\"') < 0"), "rien dans le profil public"
        # Les réglages d'avant (qui peut voir quoi) sont intacts : le profil s'ajoute sans rien remplacer.
        assert page.evaluate("() => !!CC.me.reglages.vie && CC.me.reglages.vie.w.cirque >= 1")
        page.locator("#viePanel [data-vieshow]").click()
        page.locator("#sec-ressemble .film[data-id]").first.wait_for()
        assert sum(1 for i in ids(page)[:6] if i in circus) >= 4
        assert errors == [] and not unexpected, (errors, unexpected)
        context.close()
        browser.close()
        print("OK : quiz « Films qui me ressemblent » (questions, mots libres, lequel te ressemble, liste, profil privé)")


if __name__ == "__main__":
    run()
