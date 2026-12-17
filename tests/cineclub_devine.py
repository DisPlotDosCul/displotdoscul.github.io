"""« Devine le film » (17 décembre) : seul (résumés de films vus, quatre titres, score) et en devinette dans le chat."""
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import errors_on, ready, open_more


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        c = browser.new_context(service_workers="block", viewport={"width": 390, "height": 860}, has_touch=True)
        c.add_init_script("window.__fixtureDeny = [];")
        unexpected = cf.install_routes(c, cf.catalogue_fixture())
        p = c.new_page(); errors = errors_on(p); ready(p)
        seen = set(p.evaluate("Object.keys(CC.me.rep).filter(id => CC.me.rep[id].etat === 'vu')"))
        open_more(p)
        p.locator("#ccDevine").click()
        p.locator("#devBody .dev-syn").wait_for()
        for _ in range(10):
            opts = p.locator("#devBody .dev-c")
            assert opts.count() == 4
            titles = opts.locator("b").all_inner_texts()
            assert len(set(titles)) == 4, titles
            syn = p.locator("#devBody .dev-syn").inner_text()
            assert len(syn) >= 60
            opts.first.click()
            p.locator("#devBody .dev-r").wait_for()
            assert p.locator("#devBody .dev-c.ok").count() == 1
            p.locator("#devBody [data-devnext]").click()
        score = p.locator("#devBody .dev-score").inner_text()
        assert score.endswith("/ 10"), score
        # Une devinette dans le chat : le film est caché (pas de titre), les quatre choix sont les mêmes pour tous.
        p.locator("[data-devchat]").click()
        p.wait_for_function("() => Object.values(__fixture.chat || {}).some(m => /^🎬 Devine le film/.test(m.texte) && m.film && m.titre === '')")
        film = p.evaluate("Object.values(__fixture.chat).find(m => /^🎬/.test(m.texte)).film")
        assert film in seen, "la devinette porte sur un film que j'ai vu"
        p.evaluate("__fixturePut('chat','dv2',{uid:'test-autre',texte:'🎬 Devine le film ! Lequel ?\\n« Un test »',ajout:new Date().toISOString(),film:'matrix-1999',titre:'',annee:''})")
        box = p.locator('#chatList [data-cid="dv2"]')
        box.locator(".dev-c").first.wait_for()
        assert box.locator(".chat-f").count() == 0, "le titre n'est pas montré avant de répondre"
        assert "Matrix" in box.locator(".dev-c b").all_inner_texts()
        box.locator(".dev-c", has_text="Matrix").click()
        assert "Bravo" in box.locator(".dev-r").inner_text()
        assert box.locator(".chat-f").count() == 1
        assert not errors and not unexpected, (errors, unexpected)
        browser.close()
    print("Devine le film : seul, score, devinette dans le chat : OK")


if __name__ == "__main__":
    run()
