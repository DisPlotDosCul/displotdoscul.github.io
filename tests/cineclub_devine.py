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
        # 17 décembre : « Devine le film » n'est plus dans les façons de choisir ; il reste dans la Communauté.
        assert p.locator("#ccDevine").count() == 0
        p.evaluate("CC.openCom('devine')")
        p.locator("#msheet [data-devopen]").click()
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
        # 17 décembre (idée 41) : duel à deux en messages privés. Mêmes résumés pour les deux, titre tapé avec suggestions, « Passer ».
        p.evaluate("window.__duelSecs = 4")
        p.evaluate("CC.openDM('test-autre')")
        p.locator("[data-chatduel]").wait_for()
        p.locator("[data-chatduel]").click()
        p.locator("[data-duelgo]").click()
        p.locator("#dvdBody .dev-syn").wait_for()
        first = p.evaluate("(() => { var s = document.querySelector('#dvdBody .dev-syn').textContent; return s; })()")
        assert len(first) >= 60
        p.locator("[data-duelskip]").click()
        assert "C'était" in p.locator("#duelMsg").inner_text()
        skipped = p.locator("#duelMsg").inner_text().split("« ")[1].rstrip(" ».")
        p.locator("#duelQ").fill(skipped[:6])
        p.locator("#duelSug [data-duelp]").first.wait_for()
        p.wait_for_function("() => Object.values(__fixture.prives || {}).some(m => /^duel:/.test(m.film) && m.to === 'test-autre')", timeout=15000)
        sent = p.evaluate("Object.values(__fixture.prives).find(m => /^duel:/.test(m.film))")
        assert sent["titre"].isdigit() and "défie" in sent["texte"], sent
        # L'autre relève le défi : un bouton apparaît sur son message, avec la même graine.
        p.locator("[data-duelx]").click()
        p.evaluate("__fixturePut('prives','du2',{from:'test-autre',to:CC.uid,texte:'⚔️ défi',ajout:new Date().toISOString(),lu:false,film:'duel:123456',titre:'3',annee:''})")
        p.locator('[data-duelplay="123456|test-autre|3"]').wait_for()
        # 17 décembre (idée 69) : une demande de conseil en message privé porte « Lui conseiller des films », qui ouvre
        # « Conseiller des films » avec la personne choisie et mes films les mieux notés.
        p.evaluate("__fixturePut('prives','dm3',{from:'test-autre',to:CC.uid,texte:'🙋 Je cherche un conseil : un film doux',ajout:new Date().toISOString(),lu:false,film:'',titre:'',annee:''})")
        p.locator('#chatList [data-chatrep="test-autre"]').click()
        p.locator("#msheet .mlist[aria-label='Mes films les mieux notés'] [data-mfadd]").first.click()
        p.locator("#msheet .mfchip").first.wait_for()
        assert p.locator("#ccMultiGo").is_enabled() and "Camille" in p.locator("#ccMultiGo").inner_text()
        assert not errors and not unexpected, (errors, unexpected)
        browser.close()
    print("Devine le film : seul, score, devinette dans le chat, duel à deux, demande de conseil : OK")


if __name__ == "__main__":
    run()
