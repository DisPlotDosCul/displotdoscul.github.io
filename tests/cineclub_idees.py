"""Idées du 22 octobre : dé, recherche, avis à son nom, apostrophe, flèches, résumé, Boussole, boîte à idées, images, mode édition ; dictée (10 novembre)."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf

# La base fictive n'a pas « add » : on l'ajoute pour les conseils envoyés à tout le monde.
FIREBASE_JS = cf.FIREBASE_JS.replace("      doc:function(id){", "      add:function(v){ var d=this.doc(); return d.set(v).then(function(){ return d; }); },\n      doc:function(id){", 1)
FILM = '#main .film[data-id="it-follows-2014"]'


def open_page(browser, admin):
    fixture = cf.catalogue_fixture()
    if admin:
        fixture["profils"]["test-membre"].update(pid="licia", pseudo="Licia")
        fixture["films"]["pl-camille"] = {"auto": "conseils", "famille": "playlists", "films": [], "ordre": 0.8,
                                          "prenom": "m_test-autre", "titre": "Camille (test)"}
    context = browser.new_context(service_workers="block", viewport={"width": 360, "height": 780}, has_touch=True, is_mobile=True)
    cf.FIREBASE_JS = FIREBASE_JS  # lu au moment des requêtes, pas à l'installation
    unexpected = cf.install_routes(context, fixture=fixture)
    if admin:
        html = (cf.ROOT / "carnet-de-films/index.html").read_text().replace(
            "CC.admin = !!(u && u.emailVerified && uh[1] === ADMIN_SHA);", "CC.admin = true;")
        context.route("https://cineclub.test/carnet-de-films/", lambda r: r.fulfill(content_type="text/html", body=html))
    context.add_init_script("localStorage.setItem('carnetAmbianceV1','neon');")
    # Dictée simulée : on décide nous-mêmes de ce que le « micro » entend, comme le ferait un téléphone Android.
    context.add_init_script("""
      window.__sr = [];
      function FakeSR(){ this.lang = ''; this.started = false; window.__sr.push(this); }
      FakeSR.prototype.start = function(){ this.started = true; };
      FakeSR.prototype.stop = function(){ var s = this; setTimeout(function(){ s.onend && s.onend(); }, 10); };
      FakeSR.prototype.abort = function(){ var s = this; setTimeout(function(){ s.onend && s.onend(); }, 5); };
      FakeSR.prototype.emit = function(list){
        var results = list.map(function(x){ var r = [{ transcript:x[0] }]; r.isFinal = x[1]; return r; });
        this.onresult && this.onresult({ resultIndex:0, results:results });
      };
      window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
    """)
    # TMDB simulé : aucune requête ne part vers le vrai service.
    context.route("https://api.themoviedb.org/**", lambda r: r.fulfill(content_type="application/json", body=json.dumps(
        {"results": [{"id": 694}]} if "/search/" in r.request.url else {"id": 694, "credits": {"crew": []},
         "images": {"backdrops": [{"file_path": "/image-%d.jpg" % i, "iso_639_1": None} for i in range(6)]}})))
    context.route("https://image.tmdb.org/**", lambda r: r.fulfill(content_type="image/svg+xml", body='<svg xmlns="http://www.w3.org/2000/svg" width="16" height="9"/>'))
    page = context.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
    page.goto("https://cineclub.test/carnet-de-films/", wait_until="networkidle")
    page.wait_for_function("window.CC && CC.me && CC.filmInfo && CC.filmInfo('matrix-1999')")
    if page.locator("#introX").is_visible():
        page.locator("#introX").click()
    return context, page, errors, unexpected


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        for admin in (False, True):
            context, page, errors, unexpected = open_page(browser, admin)
            who = "administratrice" if admin else "membre"

            # Le film tiré au hasard se ferme dès qu'on va chercher autre chose.
            page.locator("#dice").click()
            page.locator("#rsheet").wait_for(state="visible")
            page.locator("#q").click()
            assert page.locator("#rsheet").is_hidden(), "le film au hasard cache encore la recherche"

            # La recherche monte en haut de l'écran, les résultats remplissent la page.
            page.locator("#q").type("Swallow")
            page.wait_for_function("document.querySelector('#main .film[data-id=\"swallow-2019\"]')")
            page.wait_for_timeout(100)
            assert page.locator(".row-tools").bounding_box()["y"] < 20
            assert page.locator('#main .film[data-id="swallow-2019"]').bounding_box()["y"] < 300

            # Suggestions sous la recherche : « c » propose d'abord des titres qui commencent par C ; un toucher amène au film.
            page.locator("#qx").click()
            page.locator("#q").click()
            page.locator("#q").type("c")
            page.locator("#qSug button").first.wait_for()
            firsts = page.locator("#qSug button span").all_inner_texts()
            assert firsts and all(t.lower().lstrip("l'").lstrip().startswith("c") or t.lower().split(" ", 1)[-1].startswith("c") for t in firsts[:3]), firsts
            page.locator("#q").fill("")
            page.locator("#q").type("Matr")
            page.locator('#qSug [data-qsug="matrix-1999"]').click()
            page.wait_for_function("document.querySelector('#q').value === 'Matrix'")
            assert page.locator('#main .film[data-id="matrix-1999"]').first.is_visible()

            # L'apostrophe courbe d'un clavier de téléphone trouve le titre écrit avec l'apostrophe droite.
            page.locator("#q").fill("L’Odyssée")
            page.wait_for_function("document.querySelector('#main .film[data-id=\"2001-l-odyssee-de-l-espace-1968\"]')")

            # On ne donne son avis et on ne commente qu'en son propre nom.
            page.locator("#q").fill("It follows")
            page.locator(FILM).first.wait_for()
            page.locator(FILM + " [data-pl]").first.click()
            names = page.locator(FILM + " .plc [data-pn]").all_inner_texts()
            assert all("Camille" not in n for n in names), names
            assert page.locator(FILM + " [data-newp]").count() == 0
            page.locator(FILM + ' button:has-text("💬")').first.click()
            options = page.locator(FILM + " .c-who option").all_inner_texts()
            assert options == ["Licia" if admin else "Alix (test)"], options
            page.locator(FILM + " .c-in").first.fill("J'aime l'ambiance")
            page.locator(FILM + " [data-cok]").first.click()
            page.wait_for_function("__fixtureWrites.some(w => w.collection === 'commentaires')")
            saved = page.evaluate("__fixtureWrites.filter(w => w.collection === 'commentaires').pop().value")
            assert saved["texte"] == "J'aime l'ambiance" and saved["prenom"] == ("licia" if admin else "m_test-membre"), saved

            # Conseil à tout le monde, avec apostrophes.
            if not page.locator(FILM + " [data-cconseil]").count():
                page.locator(FILM + " [data-pl]").first.click()
            page.locator(FILM + " [data-cconseil]").first.click()
            page.locator('[data-aud="pub"]').click()
            page.locator("#ccSendTxt").fill("Qu'il est bien, l’horreur")
            page.locator("#ccSendGo").click()
            page.wait_for_function("__fixtureWrites.some(w => w.collection === 'messages' && w.value.to === '*')")
            page.locator("[data-ccclose]").first.click()

            # Flèches ← → : retour à l'affichage précédent, puis au suivant.
            page.locator("#qx").click()
            page.locator("#navb").wait_for(state="visible")
            # Une recherche tapée moins de 1,5 seconde après la précédente remplace l'étape au lieu d'en ajouter une.
            page.wait_for_timeout(1600)
            page.locator("#q").fill("Swallow")
            page.wait_for_timeout(400)
            page.locator("#navBack").click()
            page.wait_for_function("document.querySelector('#q').value === ''")
            page.locator("#navFwd").click()
            page.wait_for_function("document.querySelector('#q').value === 'Swallow'")

            # Le résumé reste visible sur une fiche ordinaire.
            assert page.locator('#main .film[data-id="swallow-2019"] .why').first.is_visible()
            page.locator("#qx").click()

            # Boussole : questionnaire déjà rempli → questions repliées ; « Pas vu » s'enregistre tout de suite.
            cf.open_more(page)
            page.locator("#ccQuiz").click()
            assert page.locator("#qzPanel .qz-ok").is_visible() and page.locator('#qzPanel [data-qz="sombre"]').count() == 0
            fid = page.locator("#qzPanel [data-qzf]").first.get_attribute("data-qzf")
            assert page.locator("#qzPanel [data-qzf]").count() == 50  # Adoré, Bien, Bof, Pas aimé, Pas vu (15 novembre)
            page.locator(f'#qzPanel [data-qzf="{fid}"][data-v="pv"]').click()
            page.wait_for_function("id => (__fixture.profils['test-membre'].rep[id] || {}).etat === 'pas_vu'", arg=fid)
            page.locator('#qzPanel [data-qzmode="q2"]').click()
            page.locator('#qzPanel [data-qz="k_reve"][data-v="1"]').click()
            page.locator("#qzPanel [data-qzsave]").click()
            page.wait_for_function("__fixture.profils['test-membre'].quiz.k_reve === 1 && __fixture.profils['test-membre'].quiz.sombre === 1")
            page.locator("#qzPanel [data-qzclose]").click()

            # Boîte à idées : modifier une suggestion, ajouter un film.
            page.locator("#ideeW .idb").first.click()  # sous « Autres façons de choisir » (15 novembre)
            page.locator('#toc [data-idkind="amelio"]').click()
            # 17 décembre (Licia) : on peut dire son idée à voix haute, et la détailler (2 000 signes).
            assert "voix haute" in page.locator("#toc form[data-idform] [data-idmic]").inner_text()
            assert page.locator("#toc form[data-idform] textarea").get_attribute("maxlength") == "2000"
            page.locator("#toc form[data-idform] textarea").fill("Une idée à corriger")
            page.locator("#toc form[data-idform] button[type=submit]").click()
            page.locator("#toc button[data-idedit]").first.click()
            page.locator("#toc form[data-idedit] textarea").fill("Une idée corrigée, avec l'apostrophe")
            page.locator("#toc form[data-idedit] button[type=submit]").click()
            page.wait_for_function("Object.values(__fixture.idees || {}).some(x => x.texte === \"Une idée corrigée, avec l'apostrophe\")")
            page.locator('#toc [data-idkind="film"]').click()
            page.locator("#toc form[data-idfilm] [name=titre]").fill("Un film imaginaire de test")
            page.locator("#toc form[data-idfilm] [name=annee]").fill("2020")
            page.locator("#toc form[data-idfilm] button[type=submit]").click()
            page.wait_for_function("__fixtureWrites.some(w => (w.collection === 'propositions' && w.value.titre === 'Un film imaginaire de test') || (w.collection === 'films' && JSON.stringify(w.value).includes('Un film imaginaire de test')))")

            # Images du film : quatre images dans la fiche, qui restent après un redessin.
            page.locator("#q").fill("Shining")
            card = '#main .film[data-id="shining-1980"]'
            page.locator(card).first.wait_for()
            assert page.locator(card + " .fimg-b").count() >= 1, "le bouton des images est en bas, à part"
            page.locator(card + " [data-img]").first.click()
            page.wait_for_function("s => document.querySelectorAll(s + ' .fimg img').length === 4", arg=card)
            assert page.evaluate("s => document.querySelector(s + ' .fimg-b').nextElementSibling.classList.contains('fimg')", card)
            assert page.locator(card + " .fimg-s").first.inner_text() == "Images : TMDB"
            page.locator(card + ' [data-a="pas_vu"]').first.click()
            page.wait_for_timeout(300)
            assert page.locator(card + " .fimg img").count() == 4
            page.locator("#qx").click()

            # Flèche ← : retour exact à l'endroit de la page où l'on était.
            page.locator('#toc [data-tile="themes"]').click()
            page.locator("#toc .sub").first.click()
            page.wait_for_timeout(300)
            page.mouse.wheel(0, 2500)
            page.wait_for_timeout(400)
            idx = page.evaluate("Array.from(document.querySelectorAll('#main .mvb')).findIndex(b => { const r = b.getBoundingClientRect(); return r.top > 40 && r.bottom < innerHeight - 40; })")
            before = page.evaluate("pageYOffset")
            page.locator("#main .mvb").nth(idx).click()
            page.wait_for_timeout(400)
            page.locator("#navBack").click()
            page.wait_for_function("y => Math.abs(pageYOffset - y) <= 2", arg=before)

            # Mes idées pour le site (administratrice) : une note se modifie, le brouillon reste.
            if admin:
                page.locator("#ntBtn").click()
                page.locator("#ntTxt").fill("Première idée")
                page.locator("[data-ntadd]").click()
                page.locator("#ntTxt").fill("Brouillon en cours")
                page.locator("[data-ntlist]").click()
                page.locator("[data-ntedit]").first.click()
                page.locator("#ntEd").fill("Idée corrigée")
                page.locator("[data-ntsave]").click()
                assert "Idée corrigée" in page.locator(".nt-l").inner_text()
                assert page.locator("#ntTxt").input_value() == "Brouillon en cours"
                # Dictée : les résultats qui se répètent en s'allongeant (Android) ne s'écrivent qu'une fois,
                # et l'écoute se relance seule après une pause au lieu de s'arrêter.
                page.locator("#ntTxt").fill("")
                page.locator("[data-ntmic]").click()
                assert page.locator("#ntMsg").is_visible() and "J'écoute" in page.locator("#ntMsg").inner_text()
                page.evaluate("__sr[0].emit([['je', false]])")
                page.evaluate("__sr[0].emit([['je', true], ['je veux', true], ['je veux un film', false]])")
                assert page.locator("#ntTxt").input_value() == "Je veux un film", page.locator("#ntTxt").input_value()
                page.evaluate("__sr[0].onend()")
                page.wait_for_function("__sr.length === 2 && __sr[1].started")
                page.evaluate("__sr[1].emit([['et une série', false]])")
                page.evaluate("__sr[1].emit([['et une série', true], ['et une série coréenne', true]])")
                assert page.locator("#ntTxt").input_value() == "Je veux un film et une série coréenne", page.locator("#ntTxt").input_value()
                page.locator("[data-ntmic]").click()
                page.wait_for_function("document.querySelector('[data-ntmic]').getAttribute('aria-pressed') === 'false'")
                assert page.locator("#ntTxt").input_value() == "Je veux un film et une série coréenne"
                assert page.evaluate("__sr.length") == 2, "la dictée a redémarré après « Arrêter »"
                # Micro refusé : la raison et une autre solution s'affichent dans le panneau.
                page.locator("[data-ntmic]").click()
                page.evaluate("__sr[2].onerror({ error:'not-allowed' })")
                assert "refusé" in page.locator("#ntMsg").inner_text() and "Autre solution" in page.locator("#ntMsg").inner_text()
                assert page.locator("[data-ntmic]").get_attribute("aria-pressed") == "false"
                page.locator("#ntTxt").fill("Brouillon en cours")
                page.locator("[data-ntmini]").click()
                assert page.locator("#ntPanel.mini").is_visible() and page.locator(".nt-l").count() == 0
                page.locator("[data-ntclose]").click()

            # Mode édition : réservé à l'administratrice ; disposition, texte et couleur enregistrés ensemble.
            page.locator("#aab").click()
            if not admin:
                assert page.locator("#ccEdit").is_hidden()
                page.locator("#aab").click()
            else:
                page.locator("#ccEdit").click()
                page.locator('#edPanel [data-edmv="top|toc|-1"]').click()
                assert page.evaluate("document.querySelector('#toc').compareDocumentPosition(document.querySelector('.bar')) & Node.DOCUMENT_POSITION_FOLLOWING")
                page.locator('#edPanel [data-edtab="textes"]').click()
                page.locator('#edPanel [data-edtx="btn.ciel"]').fill("✦ Mes étoiles")
                assert "Mes étoiles" in page.locator("#skyToggle").inner_text()
                page.locator('#edPanel [data-edtab="couleurs"]').click()
                page.locator('#edPanel [data-edcol="--vu"]').evaluate("e => { e.value = '#00aaff'; e.dispatchEvent(new Event('input', { bubbles:true })); }")
                page.locator("#edPanel [data-edsave]").click()
                page.wait_for_function("__fixture.films.apparence && __fixture.films.apparence.t['btn.ciel'] === '✦ Mes étoiles' && __fixture.films.apparence.c.neon['--vu'] === '#00aaff' && __fixture.films.apparence.o.top[1] === 'toc'")
                page.locator("#edPanel [data-edclose]").click()
                assert "Mes étoiles" in page.locator("#skyToggle").inner_text()

            assert not errors and not unexpected, (errors, unexpected)
            print(f"{who} : dé et recherche, recherche en haut, apostrophe, avis à son nom, conseil à tous, flèches, résumé, Boussole, idées, images, retour exact, notes, dictée, mode édition, suggestions et console : OK", flush=True)
            context.close()
        browser.close()


if __name__ == "__main__":
    run()
