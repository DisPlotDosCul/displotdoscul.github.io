"""Idée 22 : ajouter d'un coup une liste de films aimés, avec leur note sur 10 (depuis Express ou la Boussole).
Chaque ligne est reconnue avant d'enregistrer (titre français, original ou traduit) et l'aperçu dit ce qui va se passer ; un film absent du carnet
est ajouté comme film de membre (fiche remplie par TMDB), ou proposé à Licia quand les règles ne l'autorisent pas, avec sa note en attente."""
import json
import re
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import ready, errors_on

NEW_TITLE = "Zorglub et les mers fictives"
NEW_ID = cf.slug(NEW_TITLE) + "-2012"
LIST = "\n".join([
    "Fight Club 10",
    "Parasite (2019) 9",
    "Titanic 8",
    "Matrix",
    "Amélie Poulain 8,5",
    "Moon 7",
    "GoodFellas 9",
    "1917 8",
    NEW_TITLE + " (2012) 6",
])


def tmdb_for(seen):
    def handler(route):
        url = route.request.url
        if "image.tmdb.org" in url:
            route.fulfill(content_type="image/png", body=cf.PIXEL_PNG)
        elif "/search/" in url:
            q = unquote(parse_qs(urlparse(url).query).get("query", [""])[0])
            seen.append(q)
            res = [{"id": 777001, "title": q, "release_date": "2012-05-01", "vote_count": 100}] if q.startswith("Zorglub") else []
            route.fulfill(content_type="application/json", body=json.dumps({"results": res}))
        elif "/movie/777001" in url:
            route.fulfill(content_type="application/json", body=json.dumps({
                "id": 777001, "title": NEW_TITLE, "original_title": NEW_TITLE, "release_date": "2012-05-01", "overview": "Un résumé de test.",
                "runtime": 95, "poster_path": "/zorglub.png", "credits": {"crew": [{"job": "Director", "name": "Réalisatrice Fictive"}]}}))
        else:
            route.fulfill(content_type="application/json", body='{"results":[]}')
    return handler


def new_page(browser, mobile, deny=None, refuse=None, guest=False):
    kw = dict(viewport={"width": 390, "height": 860}, has_touch=True, is_mobile=True) if mobile else dict(viewport={"width": 1100, "height": 800})
    context = browser.new_context(service_workers="block", **kw)
    unexpected = cf.install_routes(context)
    seen = []
    context.route("**/api.themoviedb.org/**", tmdb_for(seen))
    context.route("**/image.tmdb.org/**", tmdb_for(seen))
    # Les affiches du carnet (chargées en fond, au hasard du rendu) passent aussi par la recherche TMDB : on les marque
    # « déjà cherchées » pour les films connus de la liste, afin que le test ne voie que les recherches de l'ajout en masse.
    context.add_init_script("localStorage.setItem('carnetAffichesV1', JSON.stringify({'fight-club-1999':'','parasite-2019':'','matrix-1999':''}));")
    if deny is not None:
        context.add_init_script("window.__fixtureDeny = %s;" % json.dumps(deny))
    if refuse:
        context.add_init_script("window.__fixtureRefuse = %s;" % json.dumps(refuse))
    if guest:
        context.add_init_script("sessionStorage.setItem('carnetVueAmisV1', '1');")
    page = context.new_page()
    return context, page, errors_on(page), unexpected, seen


def rep(page):
    return page.evaluate("() => JSON.parse(JSON.stringify(__fixture.profils['test-membre'].rep || {}))")


def rows(page):
    """Les lignes de l'aperçu : classe d'état et texte."""
    return page.evaluate("""() => [...document.querySelectorAll('#lotBody > .lot-list > .lot-r')].map(li => (
      { cls: li.className.replace('lot-r', '').trim(), txt: li.innerText.replace(/\\s+/g, ' ').trim() }))""")


def row(page, needle):
    found = [r for r in rows(page) if needle in r["txt"]]
    assert found, (needle, rows(page))
    return found[0]


def type_list(page, text):
    page.locator("#lotTxt").fill(text)
    page.wait_for_selector("#lotBody > .lot-list > .lot-r")
    page.wait_for_timeout(350)


def toast(page):
    return page.locator("#toast").text_content()


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])

        # ---- Règles publiées, depuis Express : aperçu, choix des films ambigus, enregistrement, film ajouté et fiche remplie par TMDB.
        context, page, errors, unexpected, seen = new_page(browser, True, deny=["carnets", "commentairesPrives"])
        ready(page)
        for fid in ["fight-club-1999", "parasite-2019", "titanic-1997", "matrix-1999", "moon-2009", "moon-2024", "1917-2019",
                    "les-affranchis-1990", "le-fabuleux-destin-d-amelie-poulain-2001", "joker-2019", "inception-2010", "seven-1995"]:
            assert page.evaluate("id => !!CC.filmInfo(id)", fid), "film absent du catalogue de test : " + fid
        before = rep(page)
        assert before["titanic-1997"]["note10"] == 8 and before["parasite-2019"]["note10"] == 7.5
        page.locator("#ccXp").click()
        page.locator("#xp").wait_for(state="visible")
        page.locator("#xp [data-xlot]").click()
        page.locator("#lotPanel").wait_for(state="visible")
        assert page.locator("#xp").is_visible(), "Express reste ouvert sous le panneau"
        assert page.evaluate("document.activeElement && document.activeElement.id") == "lotTxt", "le curseur est déjà dans la zone de texte"
        # Échap ferme d'abord le panneau, puis Express.
        page.keyboard.press("Escape")
        page.locator("#lotPanel").wait_for(state="hidden")
        assert page.locator("#xp").is_visible(), "Échap ne ferme que le panneau du dessus"
        page.locator("#xp [data-xlot]").click()
        page.locator("#lotPanel").wait_for(state="visible")

        type_list(page, LIST)
        assert len(rows(page)) == 9, rows(page)
        fc = row(page, "Fight Club")
        assert fc["cls"] == "put" and "10" in fc["txt"], fc
        assert re.search(r"remplace ta note 7[,.]5", row(page, "Parasite")["txt"]), row(page, "Parasite")
        assert row(page, "Titanic")["cls"] == "same" and "déjà noté 8" in row(page, "Titanic")["txt"]
        assert row(page, "Matrix")["cls"] == "kept" and "déjà dans ton carnet" in row(page, "Matrix")["txt"]
        assert row(page, "Amélie")["cls"] == "ask" and "c'est bien lui" in row(page, "Amélie")["txt"]
        assert row(page, "Moon")["cls"] == "ask" and "plusieurs films s'appellent ainsi" in row(page, "Moon")["txt"]
        gf = row(page, "Affranchis")
        assert gf["cls"] == "put" and "GoodFellas" in gf["txt"], "le titre tapé est reconnu par son titre original : " + gf["txt"]
        assert row(page, "1917")["cls"] == "put"
        assert row(page, NEW_TITLE)["cls"] == "new" and "pas encore dans le carnet" in row(page, NEW_TITLE)["txt"]
        assert re.search(r"5 films à enregistrer.*1 nouveau.*2 à préciser", page.locator("#lotPanel .imp-sum").inner_text().replace("\n", " ")), page.locator("#lotPanel .imp-sum").inner_text()
        assert page.locator("#lotPanel [data-lotgo]").inner_text() == "Enregistrer 5 films"
        # Les deux films à préciser : un clic chacun.
        page.locator('#lotPanel [data-lotpick="le-fabuleux-destin-d-amelie-poulain-2001"]').click()
        assert page.locator("#lotPanel [data-lotpick='moon-2009']").count() and page.locator("#lotPanel [data-lotpick='moon-2024']").count()
        page.locator('#lotPanel [data-lotpick="moon-2009"]').click()
        assert row(page, "Moon")["cls"] == "put" and row(page, "Amélie")["cls"] == "put"
        assert page.locator("#lotPanel [data-lotgo]").inner_text() == "Enregistrer 7 films"
        # Un film retiré de la liste ne part pas.
        page.locator("#lotPanel [data-lotx]").nth(7).click()
        assert len(rows(page)) == 8 and "Enregistrer 6 films" == page.locator("#lotPanel [data-lotgo]").inner_text()
        page.locator("#lotTxt").fill(LIST)
        page.wait_for_timeout(300)
        assert page.locator("#lotPanel [data-lotgo]").inner_text() == "Enregistrer 7 films", "les choix déjà faits sont gardés"

        page.locator("#lotPanel [data-lotgo]").click()
        page.locator("#lotPanel").wait_for(state="hidden")
        mine = rep(page)
        assert mine["fight-club-1999"]["note10"] == 10 and mine["fight-club-1999"]["etat"] == "vu"
        assert mine["fight-club-1999"]["titre"] == "Fight Club" and mine["fight-club-1999"]["annee"] == 1999
        assert mine["parasite-2019"]["note10"] == 9, "la note existante est remplacée, comme l'aperçu l'annonçait"
        assert mine["titanic-1997"]["note10"] == 8
        assert mine["matrix-1999"]["note10"] == before["matrix-1999"]["note10"], "un film déjà dans le carnet sans nouvelle note est laissé tel quel"
        assert mine["le-fabuleux-destin-d-amelie-poulain-2001"]["note10"] == 8.5
        assert mine["moon-2009"]["note10"] == 7 and "moon-2024" not in mine
        assert mine["les-affranchis-1990"]["note10"] == 9 and mine["1917-2019"]["note10"] == 8
        assert mine[NEW_ID]["note10"] == 6 and mine[NEW_ID]["titre"] == NEW_TITLE and not mine[NEW_ID].get("attente"), mine[NEW_ID]
        added = page.evaluate("id => JSON.parse(JSON.stringify(__fixture.ajouts[id] || null))", NEW_ID)
        assert added and added["uid"] == "test-membre" and added["t"] == NEW_TITLE and added["y"] == "2012", added
        page.wait_for_function("id => (__fixture.ajouts[id] || {}).tmdb", arg=NEW_ID)
        tm = page.evaluate("id => __fixture.ajouts[id].tmdb", NEW_ID)
        assert tm["id"] == 777001 and tm["d"] == "Réalisatrice Fictive" and tm["duree"] == 95, tm
        assert any(q.startswith("Zorglub") for q in seen), seen
        assert not [q for q in seen if q.startswith(("Fight", "Parasite", "Matrix"))], "les films connus n'appellent pas TMDB : " + str(seen)
        assert page.evaluate("id => !!CC.filmInfo(id)", NEW_ID), "le film ajouté est tout de suite dans le carnet"
        assert "7 films dans ton carnet, dont 1 ajouté au catalogue" in toast(page), toast(page)
        assert page.locator("#xp").is_visible(), "Express reste ouvert et se met à jour"
        page.keyboard.press("Escape")
        page.locator("#xp").wait_for(state="hidden")
        assert not errors, errors
        assert not unexpected, unexpected
        context.close()

        # ---- Une liste dictée d'une traite, des notes sur 5, des films sans note, les mêmes lignes en double.
        context, page, errors, unexpected, seen = new_page(browser, False, deny=["carnets", "commentairesPrives"])
        ready(page)
        cf.open_more(page)
        page.locator("#ccQuiz").click()
        page.locator("#qzPanel [data-qzlot]").click()
        page.locator("#lotPanel").wait_for(state="visible")
        assert page.locator("#qzPanel").is_hidden(), "la Boussole laisse la place au panneau"
        # Une liste dictée d'une traite est coupée après chaque note ; une ligne sans note se termine par un retour à la ligne.
        type_list(page, "Joker 6, Inception 4/5, Seven\njoker 7")
        rs = rows(page)
        assert len(rs) == 4, rs
        assert row(page, "Inception")["txt"].rstrip(" ✕").endswith("8"), "4/5 vaut 8 sur 10 : " + row(page, "Inception")["txt"]
        assert rs[3]["cls"] == "dup" and "doublon" in rs[3]["txt"]
        assert page.locator("#lotPanel .lot-d").is_visible(), "les films sans note proposent une note de départ"
        page.locator('#lotPanel [data-lotdef="9"]').click()
        assert row(page, "Seven")["txt"].rstrip(" ✕").endswith("9"), row(page, "Seven")
        page.locator("#lotPanel [data-lotgo]").click()
        page.locator("#lotPanel").wait_for(state="hidden")
        mine = rep(page)
        assert mine["joker-2019"]["note10"] == 6 and mine["inception-2010"]["note10"] == 8 and mine["seven-1995"]["note10"] == 9, mine.get("joker-2019")
        # Une année n'est jamais prise pour une note, avec ou sans parenthèses.
        page.locator("#ccQuiz").click()
        page.locator("#qzPanel [data-qzlot]").click()
        page.locator('#lotPanel [data-lotdef="0"]').count()
        type_list(page, "1917\nFight Club (1999)")
        page.locator('#lotPanel [data-lotdef="0"]').click()
        for li in page.locator("#lotBody > .lot-list > .lot-r").all():
            assert li.locator(".lot-n").inner_text().strip() == "", li.inner_text()
        assert not errors, errors
        context.close()

        # ---- Règles pas encore publiées : le film est proposé à Licia, sa note attend, puis rejoint le film dès qu'il entre au carnet.
        context, page, errors, unexpected, seen = new_page(browser, True)
        ready(page)
        page.evaluate("CC.openLot()")
        page.locator("#lotPanel").wait_for(state="visible")
        type_list(page, NEW_TITLE + " (2012) 6\nMatrix 9")
        assert page.locator("#lotPanel [data-lotgo]").inner_text() == "Enregistrer 2 films"
        page.locator("#lotPanel [data-lotgo]").click()
        page.locator("#lotPanel").wait_for(state="hidden")
        mine = rep(page)
        assert mine[NEW_ID]["note10"] == 6 and mine[NEW_ID]["attente"] == 1 and mine[NEW_ID]["titre"] == NEW_TITLE, mine[NEW_ID]
        assert mine["matrix-1999"]["note10"] == 9
        props = page.evaluate("() => Object.values(__fixture.propositions || {}).map(p => ({ t: p.titre, uid: p.uid, y: p.annee }))")
        assert {"t": NEW_TITLE, "uid": "test-membre", "y": "2012"} in props, props
        assert not page.evaluate("id => (__fixture.ajouts || {})[id]", NEW_ID)
        assert "proposé à l’administratrice, ta note l'attend" in toast(page) and "0 film" not in toast(page), toast(page)
        page.evaluate("CC.openLot()")
        page.locator("#lotPanel details.lot-pend").wait_for(state="attached")
        assert "1 en attente d'ajout" in page.locator("#lotPanel .lot-pend summary").inner_text()
        context.close()

        # ---- La note en attente rejoint le film dès qu'il entre au carnet, même sous un autre identifiant.
        context, page, errors, unexpected, seen = new_page(browser, True, deny=["carnets", "commentairesPrives"], refuse=["ajouts/" + NEW_ID])
        ready(page)
        page.evaluate("CC.openLot()")
        type_list(page, NEW_TITLE + " (2012) 6")
        page.locator("#lotPanel [data-lotgo]").click()
        page.locator("#lotPanel").wait_for(state="hidden")
        assert rep(page)[NEW_ID]["attente"] == 1
        page.evaluate("""() => { window.__fixtureRefuse = [];
          __fixturePut('ajouts', 'zorglub-par-une-amie', { uid: 'test-autre', fid: 'zorglub-par-une-amie', t: %s, y: '2012', d: '', mot: '', ajout: new Date().toISOString() }); }""" % json.dumps(NEW_TITLE))
        page.wait_for_function("() => !!CC.filmInfo('zorglub-par-une-amie')")
        page.wait_for_function("() => (__fixture.profils['test-membre'].rep || {})['zorglub-par-une-amie']")
        mine = rep(page)
        assert mine["zorglub-par-une-amie"]["note10"] == 6 and NEW_ID not in mine, mine.get(NEW_ID)
        assert "en attente est entré au carnet avec sa note" in toast(page), toast(page)
        assert not errors, errors
        context.close()

        # ---- Un compte ne voit que ce qui le concerne : en « voir comme mes amis », ni lien ni écriture.
        context, page, errors, unexpected, seen = new_page(browser, True, guest=True)
        ready(page)
        before = rep(page)
        if page.locator("#ccXp").is_visible():
            page.locator("#ccXp").click()
            page.locator("#xp").wait_for(state="visible")
            assert page.locator("#xp [data-xlot]").count() == 0, "pas de lien « ajouter plusieurs films » en vue amie"
        page.evaluate("CC.openLot()")
        assert page.locator("#lotPanel").is_hidden(), "le panneau refuse de s'ouvrir en vue amie"
        assert rep(page) == before
        assert not errors, errors
        context.close()
        browser.close()
    print("ajout en masse : ok")


if __name__ == "__main__":
    run()
