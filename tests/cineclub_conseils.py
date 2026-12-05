"""Idée du 20 novembre : conseiller un ou plusieurs films à un membre ou à un ami, depuis la communauté
(sous « Inviter quelqu'un à se comparer à moi »), y compris à une personne qui n'est pas dans le Ciné-club."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf


def writes(page, collection="messages"):
    return page.evaluate("c => __fixtureWrites.filter(w => w.collection === c).map(w => w.value)", collection)


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        for width in (360, 1100):
            context = browser.new_context(service_workers="block", viewport={"width": width, "height": 800}, has_touch=width < 600, is_mobile=width < 600)
            unexpected = cf.install_routes(context)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.goto("https://cineclub.test/carnet-de-films/", wait_until="networkidle")
            page.wait_for_function("window.CC && CC.me && CC.filmInfo && CC.filmInfo('matrix-1999') && CC.searchFilms")
            if page.locator("#introX").is_visible():
                page.locator("#introX").click()

            # Le bouton est sous l'invitation à se comparer.
            page.evaluate("CC.openCom('membres')")
            page.wait_for_selector("[data-multiconseil='1']")
            inv, btn = page.locator("[data-invite]").bounding_box(), page.locator("[data-multiconseil='1']").bounding_box()
            assert btn["y"] > inv["y"], (inv, btn)
            assert "Conseiller des films" in page.locator("[data-multiconseil='1']").inner_text()
            page.locator("[data-multiconseil='1']").click()
            page.wait_for_selector("#ccMfQ")
            body = page.locator("#msheetBody")
            assert "Conseiller des films" in body.inner_text()
            # On ne peut pas se conseiller à soi-même ; l'autre membre est proposé.
            assert page.locator("[data-sendto='test-membre']").count() == 0 and page.locator("[data-sendto='test-autre']").count() == 1
            assert page.locator("#ccMultiGo").count() == 0 and "Choisis au moins une personne" in body.inner_text()

            # Choisir la personne, puis chercher deux films (sans accent ni article) : le bouton d'envoi s'active.
            page.locator("[data-sendto='test-autre']").click()
            assert page.locator("[data-sendto='test-autre']").get_attribute("aria-checked") == "true"
            assert page.locator("#ccMultiGo").is_disabled() and "Choisis au moins un film" in body.inner_text()
            page.locator("#ccMfQ").focus()
            page.keyboard.type("matri", delay=15)
            page.wait_for_selector("[data-mfadd='matrix-1999']")
            assert page.evaluate("document.activeElement.id") == "ccMfQ"
            page.locator("[data-mfadd='matrix-1999']").click()
            assert page.locator(".mfchip").count() == 1 and page.evaluate("document.activeElement.id") == "ccMfQ", "le champ doit rester prêt pour un autre film"
            page.keyboard.type("Parasite", delay=15)
            page.locator("[data-mfadd='parasite-2019']").click()
            assert page.locator(".mfchip").count() == 2
            assert page.locator("#ccMultiGo").is_enabled() and "Envoyer à Camille" in page.locator("#ccMultiGo").inner_text()
            # Un film déjà choisi n'est plus proposé ; on peut le retirer.
            page.keyboard.type("Parasite", delay=15)
            assert page.locator("[data-mfadd='parasite-2019']").count() == 0
            page.locator("#ccMfQ").fill("")
            page.locator("#ccSendTxt").fill("Deux films à voir ensemble.")
            page.locator("[data-mfdel='parasite-2019']").click()
            assert page.locator(".mfchip").count() == 1 and page.locator("#ccSendTxt").input_value() == "Deux films à voir ensemble."
            page.locator("#ccMfQ").focus()
            page.keyboard.type("Parasite", delay=15)
            page.locator("[data-mfadd='parasite-2019']").click()

            # Envoi : un message par film, avec le mot, au bon destinataire.
            page.locator("#ccMultiGo").click()
            page.wait_for_function("__fixtureWrites.filter(w => w.collection === 'messages').length === 2")
            sent = writes(page)
            assert {m["film"] for m in sent} == {"matrix-1999", "parasite-2019"}, sent
            assert all(m["to"] == "test-autre" and m["from"] == "test-membre" and m["type"] == "conseil" and m["mot"] == "Deux films à voir ensemble." and m["lu"] is False for m in sent), sent
            page.wait_for_function("document.querySelector('#msheetBody .sh-note.ok') && document.querySelector('#msheetBody .sh-note.ok').textContent.indexOf('2 films conseillés à Camille') >= 0")
            assert page.locator("#ccMultiGo").count() == 0, "la personne ne doit pas rester sélectionnée (pas de double envoi)"

            # Un ami qui n'est pas dans le Ciné-club (ou une personne qu'on prévient autrement) : un message prêt à partager, avec la liste des films.
            page.evaluate("window.__shared = null; Object.defineProperty(navigator, 'share', { value: function(d){ window.__shared = d; return Promise.resolve(); }, configurable: true })")
            page.locator("[data-mfami]").click()
            page.locator("[data-shr='sys']").click()
            page.wait_for_function("window.__shared")
            text = page.evaluate("window.__shared.text")
            assert "Matrix (1999) — Lana et Lilly Wachowski" in text and "Parasite (2019)" in text and "Deux films à voir ensemble." in text and "cineclub.test/carnet-de-films" in text, text
            assert len(writes(page)) == 2, "un ami hors du club ne reçoit aucun message dans la base"
            # Sans partage possible : copie dans le presse-papiers, ou, à défaut, un champ à copier à la main.
            page.evaluate("Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); Object.defineProperty(navigator, 'clipboard', { value: { writeText: function(){ return Promise.reject(new Error('refusé')); } }, configurable: true })")
            page.locator("[data-shr='copy']").click()
            page.wait_for_selector("#ccFriendTxt")
            assert "Parasite (2019)" in page.locator("#ccFriendTxt").input_value()

            # Un film hors catalogue peut s'ajouter tel quel ; dix films au plus.
            page.locator("#ccMfQ").fill("")
            page.locator("#ccMfQ").focus()
            page.keyboard.type("zzzz film inconnu", delay=10)
            page.wait_for_selector("[data-mfraw]")
            assert "Aucun film du catalogue" in page.locator("#ccMfRes").inner_text()
            page.locator("[data-mfraw]").click()
            assert page.locator(".mfchip").count() == 3
            for i in range(7):
                page.locator("#ccMfQ").fill("film libre numero %d" % i)
                page.locator("[data-mfraw]").click()
            assert page.locator(".mfchip").count() == 10
            page.locator("#ccMfQ").fill("encore un")
            assert "10 films au plus" in page.locator("#ccMfRes").inner_text()

            # Depuis la fiche d'un membre : la personne est déjà choisie.
            page.locator("[data-sendno]").first.click()
            page.evaluate("CC.openMembers('test-autre')")
            page.wait_for_selector("[data-multiconseil='test-autre']")
            page.locator("[data-multiconseil='test-autre']").click()
            assert page.locator("[data-sendto='test-autre']").get_attribute("aria-checked") == "true"

            # Côté destinataire : un titre hors catalogue a son propre fil (pas de mélange avec les autres).
            page.evaluate("__fixturePut('messages', 'z1', {from:'test-autre', to:'test-membre', film:'', titre:'Film libre A', annee:'', mot:'Un', type:'conseil', ajout:'2026-11-29T10:00:00.000Z', lu:false})")
            page.evaluate("__fixturePut('messages', 'z2', {from:'test-autre', to:'test-membre', film:'', titre:'Film libre B', annee:'', mot:'Deux', type:'conseil', ajout:'2026-11-29T11:00:00.000Z', lu:false})")
            page.evaluate("CC.openCom('pourmoi')")
            page.wait_for_function("document.querySelectorAll('#msheetBody .cthread').length >= 2")
            heads = page.locator("#msheetBody .cth").all_inner_texts()
            assert any("Film libre A" in h for h in heads) and any("Film libre B" in h for h in heads), heads
            assert not errors and not unexpected, (errors, unexpected)
            print(f"{width} px : conseiller plusieurs films à un membre, à un ami hors du club, hors catalogue, dix au plus : OK", flush=True)
            context.close()
        browser.close()


if __name__ == "__main__":
    run()
