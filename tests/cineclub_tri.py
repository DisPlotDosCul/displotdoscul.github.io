"""Idée 15 : dans les listes qu'on a créées soi-même (Ma liste, sa playlist de conseils), trois boutons rangent les films :
« Récents » (le dernier ajouté d'abord), « Par année » (du plus ancien au plus récent), « Chances de plaire » (les films pas vus d'abord,
puis les films vus selon ta note). Le choix est gardé après un rechargement ; les boutons n'existent ni dans les thèmes ni dans la playlist d'un autre."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import ready, errors_on, open_list

LISTE = {  # film : (ajouté le, note ; None = pas vu)
    "la-jetee-1962": ("2026-12-01T10:00:00.000Z", 6),
    "abyss-1989": ("2026-12-02T10:00:00.000Z", None),
    "shining-1980": ("2026-12-03T10:00:00.000Z", 9.5),
    "titanic-1997": ("2026-12-04T10:00:00.000Z", 8.5),
    "parasite-2019": ("2026-12-05T10:00:00.000Z", 7),
}
RECENTS = ["parasite-2019", "titanic-1997", "shining-1980", "abyss-1989", "la-jetee-1962"]
ANNEE = ["la-jetee-1962", "shining-1980", "abyss-1989", "titanic-1997", "parasite-2019"]
PLAIRE = ["abyss-1989", "shining-1980", "titanic-1997", "parasite-2019", "la-jetee-1962"]
MIENNE = ["m_test-membre__" + f for f in ("shining-1980", "la-jetee-1962", "parasite-2019")]


def fixture():
    f = cf.catalogue_fixture()
    f["films"]["ma-liste"] = {"titre": "Ma liste", "famille": "carnet", "auto": "liste", "ordre": 1.5, "films": []}
    me = f["profils"]["test-membre"]
    me["liste"] = {fid: {"ajout": when, "titre": "", "annee": 0} for fid, (when, _) in LISTE.items()}
    for fid, (_, note) in LISTE.items():
        if note is None:
            me["rep"].pop(fid, None)
        else:
            me["rep"][fid] = {"etat": "vu", "note10": note}
    f["conseils"] = {
        "m_test-membre__shining-1980": {"prenom": "m_test-membre", "film": "shining-1980", "ajout": "2026-12-01T00:00:00Z", "mot": "", "uid": "test-membre"},
        "m_test-membre__la-jetee-1962": {"prenom": "m_test-membre", "film": "la-jetee-1962", "ajout": "2026-12-02T00:00:00Z", "mot": "", "uid": "test-membre"},
        "m_test-membre__parasite-2019": {"prenom": "m_test-membre", "film": "parasite-2019", "ajout": "2026-12-03T00:00:00Z", "mot": "", "uid": "test-membre"},
        "m_test-autre__shining-1980": {"prenom": "m_test-autre", "film": "shining-1980", "ajout": "2026-12-01T00:00:00Z", "mot": "", "uid": "test-autre"},
        "m_test-autre__matrix-1999": {"prenom": "m_test-autre", "film": "matrix-1999", "ajout": "2026-12-02T00:00:00Z", "mot": "", "uid": "test-autre"},
    }
    return f


def tmdb(route):
    if "image.tmdb.org" in route.request.url:
        route.fulfill(content_type="image/png", body=cf.PIXEL_PNG)
    else:
        route.fulfill(content_type="application/json", body='{"results":[]}')


def ids(page, sid):
    return page.evaluate("(sid) => [...document.querySelectorAll('#sec-' + CSS.escape(sid) + ' .film[data-id]')].map(x => x.dataset.id)", sid)


def pressed(page, sid):
    return page.evaluate("(sid) => [...document.querySelectorAll('#sec-' + CSS.escape(sid) + ' [data-tri]')].filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.m)", sid)


def choose(page, sid, mode, label):
    page.locator('#sec-%s [data-tri="%s"][data-m="%s"]' % (sid, sid, mode)).click()
    page.wait_for_function("([sid, mode]) => { const b = document.querySelector('#sec-' + CSS.escape(sid) + ' [data-tri][data-m=\"' + mode + '\"]'); return b && b.getAttribute('aria-pressed') === 'true'; }", arg=[sid, mode])
    page.wait_for_timeout(150)


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        context = browser.new_context(service_workers="block", viewport={"width": 390, "height": 860}, has_touch=True, is_mobile=True)
        unexpected = cf.install_routes(context, fixture=fixture())
        context.route("**/api.themoviedb.org/**", tmdb)
        context.route("**/image.tmdb.org/**", tmdb)
        page = context.new_page()
        errors = errors_on(page)
        ready(page)

        # ---- Ma liste : par défaut, le dernier ajouté d'abord ; trois boutons sur une seule ligne, « Récents » enfoncé.
        open_list(page, "ma-liste")
        page.locator("#sec-ma-liste").wait_for(state="visible")
        assert ids(page, "ma-liste") == RECENTS, ids(page, "ma-liste")
        assert pressed(page, "ma-liste") == [""], pressed(page, "ma-liste")
        labels = page.locator("#sec-ma-liste [data-tri]").all_inner_texts()
        assert labels == ["Récents", "Par année", "Chances de plaire"], labels
        tops = page.evaluate("() => [...document.querySelectorAll('#sec-ma-liste [data-tri]')].map(b => Math.round(b.getBoundingClientRect().top))")
        assert len(set(tops)) == 1, ("les trois boutons tiennent sur une ligne", tops)

        # ---- Par année : du plus ancien au plus récent.
        choose(page, "ma-liste", "annee", "année")
        assert ids(page, "ma-liste") == ANNEE, ids(page, "ma-liste")
        # ---- Chances de plaire : le film pas vu d'abord, puis les films vus selon la note.
        choose(page, "ma-liste", "plaire", "plaire")
        assert ids(page, "ma-liste") == PLAIRE, ids(page, "ma-liste")
        # ---- Le choix est gardé après un rechargement.
        ready(page)
        open_list(page, "ma-liste")
        page.locator("#sec-ma-liste").wait_for(state="visible")
        assert pressed(page, "ma-liste") == ["plaire"] and ids(page, "ma-liste") == PLAIRE, (pressed(page, "ma-liste"), ids(page, "ma-liste"))
        # ---- Retour à « Récents ».
        choose(page, "ma-liste", "", "récents")
        assert ids(page, "ma-liste") == RECENTS, ids(page, "ma-liste")

        # ---- Ma playlist de conseils : les mêmes boutons (le dernier conseillé d'abord, puis par année).
        open_list(page, "pl-m_test-membre")
        page.locator("#sec-pl-m_test-membre").wait_for(state="visible")
        assert ids(page, "pl-m_test-membre") == ["parasite-2019", "la-jetee-1962", "shining-1980"], ids(page, "pl-m_test-membre")
        choose(page, "pl-m_test-membre", "annee", "année")
        assert ids(page, "pl-m_test-membre") == ["la-jetee-1962", "shining-1980", "parasite-2019"], ids(page, "pl-m_test-membre")
        # Chaque liste garde son propre ordre : Ma liste est restée en « Récents ».
        open_list(page, "ma-liste")
        assert pressed(page, "ma-liste") == [""] and ids(page, "ma-liste") == RECENTS

        # ---- Ni dans la playlist d'une autre personne, ni dans un thème : pas de boutons.
        page.evaluate("CC.plOpen('pl-m_test-autre')")
        page.locator("#sec-pl-m_test-autre").wait_for(state="visible")
        assert page.locator("#sec-pl-m_test-autre .film[data-id]").count() == 2
        assert page.locator("#main [data-tri]").count() == 0, "la playlist d'une autre personne n'a pas de boutons de tri"
        page.evaluate("CC.plOpen('s22-nouveau-mer')")
        page.locator("#sec-s22-nouveau-mer").wait_for(state="visible")
        assert page.locator("#main [data-tri]").count() == 0, "un thème n'a pas de boutons de tri"

        assert not errors, errors
        assert not unexpected, unexpected
        browser.close()
        print("OK : tri des listes (Récents, Par année, Chances de plaire)")


if __name__ == "__main__":
    run()
