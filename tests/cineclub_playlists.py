"""Idées 13 et 14 : « Mes playlists ». Chacun crée des playlists qu'il nomme comme il veut ; un bouton 🗂️ sous chaque film les propose
(ou en crée une) ; la catégorie « Mes playlists » de Mon carnet les range ; on peut les renommer et les supprimer ; un film qu'on vient
d'ajouter au carnet se propose tout de suite pour une playlist. Les playlists vivent dans la partie « liste » du carnet : avant comme après
la publication des nouvelles règles, aucune règle de plus n'est nécessaire."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import ready, errors_on

ABYSS, BIRD = "abyss-1989", "birdman-2014"


def tmdb(route):
    if "image.tmdb.org" in route.request.url:
        route.fulfill(content_type="image/png", body=cf.PIXEL_PNG)
    else:
        route.fulfill(content_type="application/json", body='{"results":[]}')


def new_page(browser, deny=None, state=None):
    context = browser.new_context(service_workers="block", viewport={"width": 390, "height": 860}, has_touch=True, is_mobile=True)
    if deny is not None:
        context.add_init_script("window.__fixtureDeny = " + json.dumps(deny) + ";")
    fixture = cf.catalogue_fixture()
    if state:
        fixture["profils"]["test-membre"].update(state)
    unexpected = cf.install_routes(context, fixture=fixture)
    context.route("**/api.themoviedb.org/**", tmdb)
    context.route("**/image.tmdb.org/**", tmdb)
    page = context.new_page()
    return context, page, errors_on(page), unexpected


def playlists(page):
    """Les playlists enregistrées dans le profil (avant les règles) ou dans le carnet « liste » (après) : nom → films."""
    return page.evaluate("""() => {
      const me = __fixture.profils['test-membre'];
      const liste = (me.carnet && __fixture.carnets && __fixture.carnets['test-membre__liste'] && __fixture.carnets['test-membre__liste'].data) || me.liste || {};
      const out = {};
      Object.keys(liste).filter(k => k.startsWith('~pl-')).forEach(k => { out[liste[k].n] = Object.keys(liste[k].f || {}).sort(); });
      return out;
    }""")


def ids(page, sid):
    return page.evaluate("(sid) => [...document.querySelectorAll('#sec-' + CSS.escape(sid) + ' .film[data-id]')].map(x => x.dataset.id)", sid)


def open_sec(page, sid):
    page.evaluate("(sid) => CC.plOpen(sid)", sid)
    page.locator("#sec-" + sid).wait_for(state="visible")


def row(page, sid, film):
    r = page.locator('#sec-%s .film[data-id="%s"]' % (sid, film))
    r.scroll_into_view_if_needed()
    r.locator(".mpb").wait_for()
    return r


def open_chooser(r):
    """Ouvre la liste des playlists sous un film (elle reste ouverte quand on change de page)."""
    if r.locator(".mpb").get_attribute("aria-expanded") != "true":
        r.locator(".mpb").click()
    r.locator(".mpc").wait_for()


def pid_of(page, name):
    return page.evaluate("""(name) => {
      const liste = __fixture.profils['test-membre'].liste || {};
      const k = Object.keys(liste).find(k => k.startsWith('~pl-') && liste[k].n === name); return k ? k.slice(4) : '';
    }""", name)


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])

        # ===== Règles des carnets pas encore publiées (celles des ajouts, si) : tout est dans le profil.
        context, page, errors, unexpected = new_page(browser, deny=["carnets", "commentairesPrives"])
        ready(page)

        # ---- Sous un film : 🗂️ → « Tu n'as pas encore de playlist » → nouvelle playlist → le film y entre.
        open_sec(page, "s22-nouveau-mer")
        r = row(page, "s22-nouveau-mer", ABYSS)
        assert page.locator("#main .mpb").count() >= 1 and r.locator(".mpb").get_attribute("aria-expanded") == "false"
        r.locator(".mpb").click()
        assert "pas encore de playlist" in r.locator(".mpc").inner_text()
        r.locator(".mpc [data-mpnew]").click()
        r.locator(".mpn-in").fill("  Soirée   frissons ")
        r.locator(".mpn-in").press("Enter")
        page.wait_for_function("() => Object.keys(__fixture.profils['test-membre'].liste || {}).some(k => k.startsWith('~pl-'))")
        assert playlists(page) == {"Soirée frissons": [ABYSS]}, playlists(page)
        r = row(page, "s22-nouveau-mer", ABYSS)
        assert r.locator('.mpc [data-mpt][aria-pressed="true"]').count() == 1, "le film est déjà rangé dans la nouvelle playlist"
        pid1 = pid_of(page, "Soirée frissons")
        assert pid1

        # ---- Mon carnet : « Mes playlists » (1), qui s'ouvre sur la liste des playlists.
        page.locator("#fabX").click()
        page.locator('[data-tile="carnet"]').click()
        head = page.locator("#toc [data-mplc]")
        head.wait_for()
        assert "Mes playlists" in head.inner_text() and head.locator(".sc").inner_text().startswith("1"), head.inner_text()
        if head.get_attribute("aria-expanded") != "true":
            head.click()
        page.locator("#toc .mplb").wait_for()
        assert "Soirée frissons" in page.locator("#toc .mplb").inner_text()
        page.locator('#toc .mplb [data-s="mpl-%s"]' % pid1).click()
        page.locator("#sec-mpl-" + pid1).wait_for(state="visible")
        assert ids(page, "mpl-" + pid1) == [ABYSS], ids(page, "mpl-" + pid1)
        assert page.locator("#sec-mpl-%s h2" % pid1).inner_text() == "Soirée frissons"
        assert page.locator("#sec-mpl-%s [data-tri]" % pid1).count() == 0, "un seul film : pas de boutons de tri"

        # ---- Un deuxième film, ajouté depuis une autre liste : le dernier rangé arrive en premier, et les boutons de tri apparaissent.
        open_sec(page, "s28-un-seul-plan")
        r = row(page, "s28-un-seul-plan", BIRD)
        open_chooser(r)
        r.locator('.mpc [data-mpt="%s"]' % pid1).click()
        page.wait_for_function("() => Object.values(__fixture.profils['test-membre'].liste || {}).some(x => x && x.f && Object.keys(x.f).length === 2)")
        assert playlists(page) == {"Soirée frissons": sorted([ABYSS, BIRD])}, playlists(page)
        assert r.locator('.mpc [data-mpt][aria-pressed="true"]').count() == 1
        open_sec(page, "mpl-" + pid1)
        assert ids(page, "mpl-" + pid1) == [BIRD, ABYSS], ids(page, "mpl-" + pid1)
        assert page.locator("#sec-mpl-%s [data-tri]" % pid1).count() == 3
        page.locator('#sec-mpl-%s [data-tri][data-m="annee"]' % pid1).click()
        page.wait_for_function("(s) => document.querySelector('#sec-' + s + ' .film').dataset.id === 'abyss-1989'", arg="mpl-" + pid1)
        assert ids(page, "mpl-" + pid1) == [ABYSS, BIRD], ids(page, "mpl-" + pid1)

        # ---- Retirer un film de la playlist (même bouton, même liste).
        r = row(page, "mpl-" + pid1, ABYSS)
        open_chooser(r)
        r.locator('.mpc [data-mpt="%s"]' % pid1).click()
        page.wait_for_function("() => Object.values(__fixture.profils['test-membre'].liste || {}).some(x => x && x.f && Object.keys(x.f).length === 1)")
        assert playlists(page) == {"Soirée frissons": [BIRD]}, playlists(page)
        page.wait_for_function("(s) => document.querySelectorAll('#sec-' + s + ' .film').length === 1", arg="mpl-" + pid1)

        # ---- Renommer.
        page.locator("#sec-mpl-%s [data-mpren]" % pid1).click()
        field = page.locator("#sec-mpl-%s .mpr-in" % pid1)
        assert field.input_value() == "Soirée frissons"
        field.fill("Frissons du soir")
        field.press("Enter")
        page.wait_for_function("() => Object.values(__fixture.profils['test-membre'].liste || {}).some(x => x && x.n === 'Frissons du soir')")
        assert playlists(page) == {"Frissons du soir": [BIRD]}, playlists(page)
        page.wait_for_function("(s) => document.querySelector('#sec-' + s + ' h2').textContent === 'Frissons du soir'", arg="mpl-" + pid1)

        # ---- Créer une playlist depuis Mon carnet : elle s'ouvre, vide, avec son mode d'emploi.
        page.locator("#fabX").click()
        page.locator('[data-tile="carnet"]').click()
        if page.locator("#toc .mplb").count() == 0:
            page.locator("#toc [data-mplc]").click()
        page.locator("#toc [data-mplnew]").click()
        page.locator("#mplNewIn").fill("À voir avec Maman")
        page.locator("#mplNewIn").press("Enter")
        page.wait_for_function("() => Object.values(__fixture.profils['test-membre'].liste || {}).some(x => x && x.n === 'À voir avec Maman')")
        pid2 = pid_of(page, "À voir avec Maman")
        page.locator("#sec-mpl-" + pid2).wait_for(state="visible")
        assert "Cette playlist est vide" in page.locator("#sec-mpl-%s .vide" % pid2).inner_text()
        assert set(playlists(page)) == {"Frissons du soir", "À voir avec Maman"}

        # ---- Un nom déjà pris n'en crée pas une deuxième.
        open_sec(page, "s22-nouveau-mer")
        r = row(page, "s22-nouveau-mer", ABYSS)
        open_chooser(r)
        r.locator(".mpc [data-mpnew]").click()
        r.locator(".mpn-in").fill("à voir avec maman")
        r.locator(".mpn-in").press("Enter")
        page.wait_for_function("() => Object.values(__fixture.profils['test-membre'].liste || {}).some(x => x && x.n === 'À voir avec Maman' && Object.keys(x.f || {}).length === 1)")
        assert len(playlists(page)) == 2 and playlists(page)["À voir avec Maman"] == [ABYSS], playlists(page)

        # ---- Un film qu'on vient d'ajouter au carnet : on propose de le ranger.
        page.evaluate("""() => __fixturePut('ajouts', 'mon-film-ajoute-2026', { uid:'test-membre', fid:'mon-film-ajoute-2026', t:'Mon film ajouté du test', y:'2026', d:'', mot:'', ajout:new Date().toISOString() })""")
        offer = page.locator("#mplOffer")
        offer.wait_for(state="visible", timeout=8000)
        assert "Mon film ajouté du test" in offer.inner_text() and "playlist" in offer.inner_text()
        assert offer.locator("[data-mpo]").count() == 2
        offer.locator("[data-mpo]", has_text="Frissons du soir").click()
        page.locator("#mplOffer").wait_for(state="detached")
        page.wait_for_function("() => Object.values(__fixture.profils['test-membre'].liste || {}).some(x => x && x.n === 'Frissons du soir' && x.f && x.f['mon-film-ajoute-2026'])")
        # « Non merci » referme sans rien ranger.
        page.evaluate("""() => __fixturePut('ajouts', 'autre-film-ajoute-2026', { uid:'test-membre', fid:'autre-film-ajoute-2026', t:'Un autre film ajouté', y:'2026', d:'', mot:'', ajout:new Date().toISOString() })""")
        page.locator("#mplOffer").wait_for(state="visible", timeout=8000)
        page.locator("#mplOffer [data-mpono]").click()
        page.locator("#mplOffer").wait_for(state="detached")
        assert not any("autre-film-ajoute-2026" in v for v in playlists(page).values())
        # Un film ajouté par quelqu'un d'autre ne propose rien.
        page.evaluate("""() => __fixturePut('ajouts', 'film-de-camille-2026', { uid:'test-autre', fid:'film-de-camille-2026', t:'Le film de Camille', y:'2026', d:'', mot:'', ajout:new Date().toISOString() })""")
        page.wait_for_timeout(2500)
        assert page.locator("#mplOffer").count() == 0

        # ---- Supprimer une playlist : confirmation, puis elle disparaît (les films restent dans le carnet).
        open_sec(page, "mpl-" + pid2)
        page.locator("#sec-mpl-%s [data-mpdel]" % pid2).click()
        page.locator("#sec-mpl-%s .mpl-q" % pid2).wait_for()
        assert "Supprimer cette playlist" in page.locator("#sec-mpl-%s .mpl-q" % pid2).inner_text()
        page.locator("#sec-mpl-%s [data-mprno]" % pid2).click()
        assert page.locator("#sec-mpl-%s [data-mpdel]" % pid2).count() == 1 and set(playlists(page)) == {"Frissons du soir", "À voir avec Maman"}
        page.locator("#sec-mpl-%s [data-mpdel]" % pid2).click()
        page.locator("#sec-mpl-%s [data-mpdelok]" % pid2).click()
        page.wait_for_function("() => !Object.values(__fixture.profils['test-membre'].liste || {}).some(x => x && x.n === 'À voir avec Maman')")
        assert set(playlists(page)) == {"Frissons du soir"}
        assert page.evaluate("() => !!document.querySelector('#main #sec-mpl-%s')" % pid2) is False
        assert page.evaluate("() => !!CC.filmInfo('abyss-1989')"), "le film est toujours dans le carnet"

        # ---- Ma liste n'est pas touchée : les playlists n'y apparaissent pas comme des films.
        assert page.evaluate("() => Object.keys(__fixture.profils['test-membre'].liste).filter(k => !k.startsWith('~pl-')).length") == 0
        assert not errors, errors
        assert not unexpected, unexpected
        context.close()

        # ===== Règles publiées : le carnet « liste » déplacé accueille aussi les playlists, sans règle de plus.
        context, page, errors, unexpected = new_page(browser, deny=[])
        ready(page)
        page.wait_for_function("() => !!__fixture.profils['test-membre'].carnet && !!(__fixture.carnets || {})['test-membre__liste']")
        open_sec(page, "s22-nouveau-mer")
        r = row(page, "s22-nouveau-mer", ABYSS)
        open_chooser(r)
        r.locator(".mpc [data-mpnew]").click()
        r.locator(".mpn-in").fill("Mes frissons")
        r.locator(".mpn-in").press("Enter")
        page.wait_for_function("() => Object.keys(((__fixture.carnets || {})['test-membre__liste'] || {}).data || {}).some(k => k.startsWith('~pl-'))")
        assert playlists(page) == {"Mes frissons": [ABYSS]}, playlists(page)
        part = page.evaluate("() => __fixture.carnets['test-membre__liste']")
        assert part["part"] == "liste" and part["uid"] == "test-membre"
        assert not errors, errors
        assert not unexpected, unexpected
        context.close()
        browser.close()
        print("OK : Mes playlists (créer, ranger, retirer, renommer, supprimer, proposition après un ajout)")


if __name__ == "__main__":
    run()
