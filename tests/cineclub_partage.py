"""Idées 26 et 27 : un conseil se partage par SMS, WhatsApp, Messenger, Instagram, e-mail ou copie ; chaque membre coche ses plateformes
(Mon compte), « Où le voir » les met en premier, et un conseil dit « Tu peux le regarder sur … » avec le lien de la page « où le regarder » du film."""
import json
import re
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlparse
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import ready, errors_on

BASE = "https://cineclub.test/carnet-de-films/"
IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1"
IDS = {"Matrix": 603, "Parasite": 496243}
LINKS = {603: "https://www.themoviedb.org/movie/603-matrix/watch?locale=FR", 496243: "https://www.themoviedb.org/movie/496243-parasite/watch?locale=FR"}
P = lambda i, n: {"provider_id": i, "provider_name": n, "logo_path": "/l%d.png" % i, "display_priority": i}
PROVIDERS = {
    603: {"link": LINKS[603], "flatrate": [P(8, "Netflix"), P(119, "Amazon Prime Video")], "rent": [P(2, "Apple TV"), P(3, "Canal VOD")]},
    496243: {"link": LINKS[496243], "flatrate": [P(11, "MUBI"), P(12, "MUBI Amazon Channel")]},
}
DIRECTORS = {603: "Lana Wachowski", 496243: "Bong Joon-ho"}
MINE = ["Netflix", "Apple TV+", "Salto"]
XSS = "<img src=x onerror=window.__xss=1>"


def tmdb(route):
    url = route.request.url
    if "image.tmdb.org" in url:
        route.fulfill(content_type="image/png", body=cf.PIXEL_PNG)
        return
    m = re.search(r"/(?:movie|tv)/(\d+)", url)
    if "/watch/providers" in url:
        route.fulfill(content_type="application/json", body=json.dumps({"results": {"FR": PROVIDERS[int(m.group(1))]}}))
    elif "/search/" in url:
        q = unquote(parse_qs(urlparse(url).query).get("query", [""])[0])
        i = IDS.get(q)
        res = [{"id": i, "title": q, "release_date": "1999-03-31" if i == 603 else "2019-05-30", "vote_count": 9000}] if i else []
        route.fulfill(content_type="application/json", body=json.dumps({"results": res}))
    elif m:
        i = int(m.group(1))
        route.fulfill(content_type="application/json", body=json.dumps({"id": i, "credits": {"crew": [{"job": "Director", "name": DIRECTORS[i]}]}, "images": {}}))
    else:
        route.fulfill(content_type="application/json", body='{"results":[]}')


def writes(page, collection="messages"):
    return page.evaluate("c => __fixtureWrites.filter(w => w.collection === c).map(w => w.value || w.field)", collection)


def new_page(browser, mobile, fixture=None):
    kw = dict(user_agent=IPHONE, viewport={"width": 390, "height": 860}, has_touch=True, is_mobile=True) if mobile else dict(viewport={"width": 1100, "height": 800})
    context = browser.new_context(service_workers="block", **kw)
    unexpected = cf.install_routes(context, fixture=fixture) if fixture is not None else cf.install_routes(context)
    context.route("**/api.themoviedb.org/**", tmdb)
    context.route("**/image.tmdb.org/**", tmdb)
    # Rien ne s'ouvre pour de vrai : on note les adresses ouvertes et le texte copié.
    context.add_init_script("""
      window.__opened = []; window.open = function(u, t, f){ window.__opened.push({ u:u, t:t, f:f }); return null; };
      window.__clip = null; Object.defineProperty(navigator, 'clipboard', { value: { writeText: function(t){ window.__clip = t; return Promise.resolve(); } }, configurable: true });
      window.__shared = null; if (%s) Object.defineProperty(navigator, 'share', { value: function(d){ window.__shared = d; return Promise.resolve(); }, configurable: true });
    """ % ("true" if mobile else "false"))
    page = context.new_page()
    return context, page, errors_on(page), unexpected


def seeded():
    fx = cf.catalogue_fixture()
    fx["profils"]["test-membre"]["plateformes"] = list(MINE)
    return fx


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])

        # ---- Mon compte : cocher ses plateformes, en ajouter une, et c'est enregistré dans le profil.
        context, page, errors, unexpected = new_page(browser, True)
        ready(page)
        page.locator("#ccMe").click()
        page.wait_for_selector("#ccPf")
        assert not page.locator("#ccPf").evaluate("d => d.open"), "les plateformes tiennent sur une ligne tant qu'on ne les ouvre pas"
        assert page.locator("#ccPf summary").inner_text().strip() == "📺 Mes plateformes"
        page.locator("#ccPf summary").click()
        assert page.locator("[data-pfchip]").count() >= 20
        page.locator("[data-pfchip='Netflix']").click()
        page.locator("[data-pfchip='MUBI']").click()
        assert page.locator("[data-pfchip='Netflix']").get_attribute("aria-pressed") == "true"
        page.locator("#pfOther").fill("Salto")
        page.locator("#pfOther").press("Enter")
        assert page.locator("[data-pfchip='Salto']").get_attribute("aria-pressed") == "true" and page.locator("#pfOther").input_value() == ""
        assert page.locator("#pfCount").inner_text().strip() == "· 3"
        page.locator("[data-pfchip='MUBI']").click()
        page.wait_for_function("__fixtureWrites.some(w => w.collection === 'profils' && w.field && w.field.plateformes && w.field.plateformes.length === 2)")
        saved = [w for w in writes(page, "profils") if w and "plateformes" in w]
        assert saved[-1]["plateformes"] == ["Netflix", "Salto"], saved
        assert len(saved) == 1, "les clics rapprochés partent en une seule écriture : %s" % saved
        page.wait_for_function("document.getElementById('ccNote').textContent.indexOf('Plateformes enregistrées') >= 0")
        assert page.evaluate("CC.pfMine('Netflix basic with Ads')") and page.evaluate("CC.pfMine('Salto')") and not page.evaluate("CC.pfMine('MUBI')")
        assert not errors and not unexpected, (errors, unexpected)
        print("Mon compte : plateformes cochées, ajoutées à la main, enregistrées en une écriture : OK", flush=True)
        context.close()

        # ---- Où le voir : mes plateformes en premier, marquées, avec la phrase.
        context, page, errors, unexpected = new_page(browser, True, seeded())
        page.goto(BASE + "#film=matrix-1999", wait_until="networkidle")
        page.wait_for_function("window.CC && CC.me && CC.me.plateformes && CC.filmInfo('matrix-1999')")
        page.locator("#rsheet").wait_for(state="visible")
        page.locator('#rsOuv [data-ouv="matrix-1999"]').click()
        page.wait_for_selector("#rsOuv .ouv-p")
        mine = page.locator("#rsOuv .ouv-p.mine").all_inner_texts()
        assert [m.strip() for m in mine] == ["✓ Netflix", "✓ Apple TV"], mine
        groups = page.locator("#rsOuv .ouv-g").all_inner_texts()
        assert groups[0].split("\n")[1].strip() == "✓ Netflix" and "Amazon Prime Video" in groups[0], groups
        assert page.locator("#rsOuv .ouv-mine").inner_text().strip() == "✓ Tu peux le regarder sur Netflix", "seul l'abonnement compte dans la phrase, pas la location"
        assert page.evaluate("CC.pfMine('Amazon Prime Video')") is False and page.evaluate("CC.pfMine('Apple TV Plus')") is True
        print("Où le voir : mes plateformes en premier avec ✓ et la phrase : OK", flush=True)

        # ---- Conseiller deux films à un membre : les plateformes partent avec chaque message.
        page.locator("#rsClose").click()
        page.evaluate("CC.openCom('membres')")
        page.wait_for_selector("[data-multiconseil='1']")
        page.locator("[data-multiconseil='1']").click()
        page.locator("[data-sendto='test-autre']").click()
        for q, fid in (("Matrix", "matrix-1999"), ("Parasite", "parasite-2019")):
            page.locator("#ccMfQ").focus()
            page.keyboard.type(q, delay=10)
            page.locator("[data-mfadd='%s']" % fid).click()
        page.wait_for_function("CC.ouvCached('matrix-1999') && CC.ouvCached('parasite-2019')")
        assert page.locator("[data-pftog]").get_attribute("aria-pressed") == "true"
        page.locator("#ccSendTxt").fill("Deux films à voir.")
        page.locator("#ccMultiGo").click()
        page.wait_for_function("__fixtureWrites.filter(w => w.collection === 'messages').length === 2")
        sent = {m["film"]: m for m in writes(page)}
        assert sent["matrix-1999"]["pf"] == ["Netflix", "Amazon Prime Video"] and sent["matrix-1999"]["pfr"] == ["Apple TV", "Canal VOD"], sent
        assert sent["matrix-1999"]["pfl"] == LINKS[603] and sent["parasite-2019"]["pfl"] == LINKS[496243], sent
        assert sent["parasite-2019"]["pf"] == ["MUBI", "MUBI Amazon Channel"] and sent["parasite-2019"]["pfr"] == [], sent
        assert all(m["to"] == "test-autre" and m["mot"] == "Deux films à voir." for m in sent.values())
        # Après l'envoi, on propose de prévenir aussi par message : une ligne de boutons, texte prêt avec les plateformes et le lien.
        page.wait_for_selector(".shr [data-shr='copy']")
        for kind in ("sys", "sms", "wa", "msn", "ig", "mail", "copy"):
            assert page.locator("[data-shr='%s']" % kind).is_enabled(), kind
        page.locator("[data-shr='copy']").click()
        page.wait_for_function("window.__clip")
        text = page.evaluate("window.__clip")
        assert "• Matrix (1999) — Lana et Lilly Wachowski\n   📺 Netflix, Amazon Prime Video · " + LINKS[603] in text, text
        assert "• Parasite (2019)" in text and "📺 MUBI, MUBI Amazon Channel · " + LINKS[496243] in text and "Deux films à voir." in text, text
        assert len(writes(page)) == 2, "partager par message n'écrit rien dans la base"
        print("Conseil à un membre : plateformes et lien dans chaque message, message prêt à partager : OK", flush=True)

        # ---- Chaque bouton : l'application s'ouvre avec le texte prêt (SMS, WhatsApp, e-mail), ou le message est copié (Messenger, Instagram).
        def opened():
            return page.evaluate("window.__opened.splice(0)")
        page.locator("[data-shr='sms']").click()
        o = opened()
        assert len(o) == 1 and o[0]["u"].startswith("sms:?&body=") and o[0]["t"] == "_self", o
        assert "Matrix (1999)" in unquote(o[0]["u"]) and LINKS[603] in unquote(o[0]["u"])
        page.locator("[data-shr='wa']").click()
        o = opened()
        assert len(o) == 1 and o[0]["u"].startswith("https://wa.me/?text=") and o[0]["t"] == "_blank" and o[0]["f"] == "noopener", o
        assert "Parasite (2019)" in unquote(o[0]["u"])
        page.locator("[data-shr='mail']").click()
        o = opened()
        assert len(o) == 1 and o[0]["u"].startswith("mailto:?subject=Des%20films%20pour%20toi&body="), o
        page.evaluate("window.__clip = null")
        page.locator("[data-shr='msn']").click()
        o = opened()
        assert [x["u"] for x in o] == ["https://www.messenger.com/"], o
        page.wait_for_function("window.__clip")
        assert "Matrix (1999)" in page.evaluate("window.__clip") and "colle-le dans la conversation" in page.locator("#ccSendNote").inner_text()
        page.evaluate("window.__clip = null")
        page.locator("[data-shr='ig']").click()
        o = opened()
        assert [x["u"] for x in o] == ["https://www.instagram.com/direct/inbox/"], o
        page.wait_for_function("window.__clip")
        page.locator("[data-shr='sys']").click()
        page.wait_for_function("window.__shared")
        assert "Parasite (2019)" in page.evaluate("window.__shared.text")
        print("Partage : SMS, WhatsApp, e-mail, Messenger, Instagram, Partager… : OK", flush=True)

        # ---- Le message sans plateformes : l'interrupteur ; un envoi sans plateformes n'ajoute rien.
        page.locator("[data-pftog]").click()
        assert page.locator("[data-pftog]").get_attribute("aria-pressed") == "false"
        assert page.locator("#ccSendTxt").input_value() == "Deux films à voir.", "le mot écrit reste en place"
        page.locator("[data-shr='copy']").click()
        page.wait_for_function("window.__clip && window.__clip.indexOf('📺') < 0")
        page.locator("[data-sendto='test-autre']").click()
        page.locator("#ccMultiGo").click()
        page.wait_for_function("__fixtureWrites.filter(w => w.collection === 'messages').length === 4")
        plain = writes(page)[2:]
        assert all("pf" not in m and "pfr" not in m and "pfl" not in m for m in plain), plain
        print("Sans « Dire où le regarder » : aucun ajout : OK", flush=True)

        # ---- Un seul film : aperçu de ce qui sera dit, envoi à tout le monde, ou passage au message (SMS, WhatsApp…).
        page.evaluate("CC.sendFilm('matrix-1999')")
        page.wait_for_selector("#pfNote")
        page.wait_for_function("document.getElementById('pfNote').textContent.indexOf('Disponible sur Netflix, Amazon Prime Video') >= 0")
        page.locator("#ccSendGo").click()
        page.wait_for_function("__fixtureWrites.filter(w => w.collection === 'messages').length === 5")
        pub = writes(page)[4]
        assert pub["to"] == "*" and pub["pf"] == ["Netflix", "Amazon Prime Video"] and pub["pfl"] == LINKS[603], pub
        page.evaluate("CC.sendFilm('parasite-2019')")
        page.locator("[data-sendmsg]").click()
        page.wait_for_selector(".shr")
        assert page.locator(".mfchip").count() == 1 and "Parasite" in page.locator(".mfchip").inner_text()
        assert page.locator("[data-mfami]").get_attribute("aria-pressed") == "true"
        print("Un film : aperçu, envoi à tous avec plateformes, passage au partage par message : OK", flush=True)

        # ---- Conseils reçus : « Tu peux le regarder sur … » selon MES plateformes, lien seulement vers TMDB, texte jamais interprété.
        base = {"from": "test-autre", "to": "test-membre", "annee": "", "mot": "", "type": "conseil", "lu": False}
        page.evaluate("""([b, links, xss]) => {
          __fixturePut('messages', 'r1', Object.assign({}, b, { film:'matrix-1999', titre:'Matrix', ajout:'2026-12-01T10:00:00.000Z', pf:['Netflix','Amazon Prime Video'], pfr:['Apple TV','Canal VOD'], pfl:links[0] }));
          __fixturePut('messages', 'r2', Object.assign({}, b, { film:'parasite-2019', titre:'Parasite', ajout:'2026-12-01T11:00:00.000Z', pf:['MUBI'], pfr:[], pfl:'https://evil.example/hameconnage' }));
          __fixturePut('messages', 'r3', Object.assign({}, b, { film:'', titre:'Film libre X', ajout:'2026-12-01T12:00:00.000Z', pf:[xss], pfr:[], pfl:'javascript:alert(1)' }));
          __fixturePut('messages', 'r4', Object.assign({}, b, { film:'', titre:'Film libre Y', ajout:'2026-12-01T13:00:00.000Z', pf:[], pfr:['Apple TV'], pfl:links[1] }));
          __fixturePut('messages', 'r5', Object.assign({}, b, { film:'', titre:'Film libre Z', ajout:'2026-12-01T14:00:00.000Z', pf:['Disney Plus'], pfr:[], pfl:links[1] }));
          __fixturePut('messages', 'r6', Object.assign({}, b, { from:'test-membre', to:'test-autre', film:'', titre:'Film libre W', ajout:'2026-12-01T15:00:00.000Z', pf:['Netflix'], pfr:[], pfl:links[0] }));
        }""", [base, [LINKS[603], LINKS[496243]], XSS])
        page.evaluate("CC.openCom('pourmoi')")
        page.wait_for_function("document.querySelectorAll('#msheetBody .cthread').length >= 6")

        def block(title):
            t = page.locator("#msheetBody .cthread", has_text=title)
            return t.locator(".cpf")

        b = block("te conseille Matrix").first
        assert b.inner_text().startswith("📺 Tu peux le regarder sur Netflix") and "mine" in b.get_attribute("class"), b.inner_text()
        assert b.locator("a").get_attribute("href") == LINKS[603] and b.locator("a").get_attribute("target") == "_blank" and "noopener" in b.locator("a").get_attribute("rel")
        b = block("te conseille Parasite").first
        assert b.inner_text().strip() == "📺 Disponible sur MUBI" and b.locator("a").count() == 0, "un lien hors TMDB n'est jamais affiché : %s" % b.inner_text()
        b = block("Film libre X").first
        assert XSS in b.inner_text() and b.locator("a").count() == 0 and page.locator("img[src='x']").count() == 0 and page.evaluate("window.__xss") is None, "le texte d'un autre membre ne doit jamais être interprété"
        b = block("Film libre Y").first
        assert b.inner_text().startswith("📺 Tu peux le louer ou l'acheter sur Apple TV"), b.inner_text()
        b = block("Film libre Z").first
        assert b.inner_text().startswith("📺 Disponible sur Disney Plus") and "mine" not in b.get_attribute("class"), "Disney+ n'est pas dans mes plateformes"
        b = block("Film libre W").first
        assert b.inner_text().startswith("📺 Disponible sur Netflix") and "Tu peux" not in b.inner_text(), "mes propres conseils ne me parlent pas à la deuxième personne"
        assert not errors and not unexpected, (errors, unexpected)
        print("Conseils reçus : « Tu peux le regarder sur… » selon mes plateformes, lien TMDB seulement, texte échappé : OK", flush=True)
        context.close()

        # ---- Sur ordinateur : le bouton SMS copie le message (rien à ouvrir) ; sans copie possible, un champ à copier à la main.
        context, page, errors, unexpected = new_page(browser, False, seeded())
        ready(page)
        page.evaluate("CC.sendFilm('matrix-1999')")
        page.wait_for_function("CC.ouvCached('matrix-1999')")
        page.locator("[data-sendmsg]").click()
        page.wait_for_selector(".shr")
        assert page.locator("[data-shr='sys']").count() == 0, "pas de « Partager… » sur un ordinateur sans partage système"
        page.locator("[data-shr='sms']").click()
        page.wait_for_function("window.__clip")
        assert page.evaluate("window.__opened.length") == 0 and "colle-le dans tes SMS" in page.locator("#ccSendNote").inner_text()
        assert "Matrix (1999)" in page.evaluate("window.__clip")
        page.evaluate("Object.defineProperty(navigator, 'clipboard', { value: { writeText: function(){ return Promise.reject(new Error('refusé')); } }, configurable: true })")
        page.locator("[data-shr='ig']").click()
        page.wait_for_selector("#ccFriendTxt")
        assert "Matrix (1999)" in page.locator("#ccFriendTxt").input_value() and "colle-le dans la conversation" in page.locator("#ccSendNote").inner_text()
        assert not errors and not unexpected, (errors, unexpected)
        print("Ordinateur : SMS copié, champ à copier à la main si la copie est refusée : OK", flush=True)
        context.close()
        browser.close()


if __name__ == "__main__":
    run()
