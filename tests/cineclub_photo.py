"""Photo de profil (17 décembre) : la photo est redessinée sur l'appareil (six styles), seule la version choisie est enregistrée."""
import time
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import errors_on, ready


def run():
    img = Path("/tmp/cineclub_visage.jpg")
    im = Image.new("RGB", (600, 800), (90, 140, 190)); d = ImageDraw.Draw(im)
    d.ellipse((170, 150, 430, 450), fill=(230, 190, 160)); d.rectangle((140, 450, 460, 800), fill=(170, 40, 60)); im.save(img, quality=90)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        c = browser.new_context(service_workers="block", viewport={"width": 390, "height": 860}, has_touch=True)
        c.add_init_script("window.__fixtureDeny = [];")
        unexpected = cf.install_routes(c, cf.catalogue_fixture())
        p = c.new_page(); errors = errors_on(p); ready(p)
        p.locator("#ccMe").click()
        p.locator("#phIn").set_input_files(str(img))
        p.locator("[data-phs]").first.wait_for()
        assert p.locator("[data-phs]").count() == 6
        assert p.locator("[data-phsave]").is_disabled(), "rien n'est enregistré avant d'avoir choisi un style"
        assert "photo" not in p.evaluate("__fixture.profils['test-membre']")
        p.locator('[data-phs="noir"]').click()
        p.locator("[data-phsave]").click()
        p.wait_for_function("() => (__fixture.profils['test-membre'].photo || '').startsWith('data:image/jpeg;base64,')")
        assert p.evaluate("__fixture.profils['test-membre'].photo.length") < 40000
        p.locator("#lsheet h3 img.ava").wait_for()
        # Retirer la photo : on revient à l'initiale.
        p.locator("[data-phdel]").click()
        p.wait_for_function("() => !('photo' in __fixture.profils['test-membre'])")
        assert not errors and not unexpected, (errors, unexpected)
        browser.close()
    print("Photo de profil : six styles, enregistrement de la version dessinée, retrait : OK")


if __name__ == "__main__":
    run()
