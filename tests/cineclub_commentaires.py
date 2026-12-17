"""Idée du 20 novembre : les commentaires se reconnaissent, s'affichent en entier et restent petits ;
écrire un commentaire n'est pas interrompu par une mise à jour venue d'un autre membre."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf

LONG = ("Les suites sont très en dessous mais le premier reste incroyable, surtout pour la mise en scène "
        "des combats et la musique, que je réécoute souvent.")


def comment(who, text, day):
    return {"prenom": who.lower(), "nom": who, "film": "matrix-1999", "titre": "Matrix", "annee": 1999,
            "texte": text, "ajout": f"2026-11-{day}T10:00:00.000Z"}


def run():
    fixture = cf.catalogue_fixture()
    fixture["commentaires"] = {
        "c1": comment("Violette", "Je ne l'avais jamais vu en entier, la scène du couloir m'a scotchée.", 20),
        "c2": comment("Licia", "À revoir en VO.", 22),
        "c3": comment("Camille", LONG, 25),
        "c4": comment("Pascal", "Culte.", 27),
    }
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        for width in (360, 1100):
            context = browser.new_context(service_workers="block", viewport={"width": width, "height": 800}, has_touch=width < 600, is_mobile=width < 600)
            unexpected = cf.install_routes(context, fixture)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.goto("https://cineclub.test/carnet-de-films/", wait_until="networkidle")
            page.wait_for_function("window.CC && CC.me && CC.filmInfo && CC.filmInfo('matrix-1999')")
            if page.locator("#introX").is_visible():
                page.locator("#introX").click()
            page.locator('[data-tile="themes"]').click()
            page.locator('#toc [data-s="s01-test"]').click()
            row = page.locator('.film[data-id="matrix-1999"]')
            row.scroll_into_view_if_needed()
            page.wait_for_function("document.querySelectorAll('.film[data-id=\"matrix-1999\"] .cmt').length === 4")

            # Tous les commentaires sont là (plus de « commentaire plus ancien »), reconnaissables et entiers.
            assert row.locator(".cmt-more").count() == 0
            texts = row.locator(".cmt").all_inner_texts()
            assert all(t.startswith("💬") and "«" in t and "»" in t for t in texts), texts
            assert any("Violette" in t for t in texts) and any(LONG in t.replace("\n", " ") for t in texts)
            for box in row.locator(".cmt-t").element_handles():
                cut = box.evaluate("e => e.scrollHeight > e.clientHeight + 1 || getComputedStyle(e).webkitLineClamp !== 'none' || getComputedStyle(e).overflow === 'hidden'")
                assert not cut, "un commentaire est coupé"
            # Plus petit que le synopsis, jamais plus grand.
            size = lambda sel: float(row.locator(sel).first.evaluate("e => getComputedStyle(e).fontSize").replace("px", ""))
            assert size(".cmt") <= size(".ctx"), (size(".cmt"), size(".ctx"))
            # Dans la largeur de l'écran, sans défilement latéral.
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth + 1")

            # Écrire un commentaire pendant qu'un autre membre en publie un : le champ garde le curseur et tout le texte.
            row.locator(".cmb").click()
            field = row.locator(".c-in")
            field.focus()
            page.keyboard.type("Je l'ai revu hier", delay=15)
            page.evaluate("__fixturePut('commentaires', 'c9', {prenom:'pierre', nom:'Pierre', film:'matrix-1999', titre:'Matrix', annee:1999, texte:'Toujours aussi bon.', ajout:'2026-11-29T10:00:00.000Z'})")
            page.wait_for_timeout(250)
            assert page.evaluate("document.activeElement && document.activeElement.className") == "c-in", "le champ a perdu le curseur"
            page.keyboard.type(" et il tient le coup.", delay=15)
            assert row.locator(".c-in").input_value() == "Je l'ai revu hier et il tient le coup."
            # Dès qu'on lâche le champ, le nouveau commentaire apparaît sans effacer ce qui était écrit.
            field.blur()
            page.wait_for_function("document.querySelectorAll('.film[data-id=\"matrix-1999\"] .cmt').length === 5")
            assert row.locator(".c-in").input_value() == "Je l'ai revu hier et il tient le coup."
            assert not errors and not unexpected, (errors, unexpected)
            print(f"{width} px : commentaires reconnaissables, entiers, petits ; saisie protégée des mises à jour en direct : OK", flush=True)
            context.close()
        browser.close()


if __name__ == "__main__":
    run()
