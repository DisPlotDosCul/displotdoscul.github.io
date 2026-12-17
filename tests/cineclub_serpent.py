"""Idée 106 : Sésame, le serpent qui aide quand on est perdu. Toujours dans un coin ; il parle tout seul après une hésitation,
des retours répétés ou une recherche sans résultat ; quand on le touche : où l'on est, puis que faire. On peut le faire taire."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import ready, errors_on


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])
        context = browser.new_context(service_workers="block", viewport={"width": 390, "height": 860}, has_touch=True, is_mobile=True)
        context.add_init_script("window.__snkIdle = 2500;")
        cf.install_routes(context)
        page = context.new_page()
        errors = errors_on(page)
        ready(page)
        snk = page.locator("#snkB")
        assert snk.is_visible()
        # Toucher : où l'on est (l'accueil), puis les envies.
        snk.click()
        txt = page.locator("#snkP").inner_text()
        assert "Où es-tu ?" in txt and "films" in txt and "Que veux-tu faire ?" in txt, txt
        assert page.locator("#snkP [data-snka]").count() >= 4
        assert page.locator("#snkP [data-snktour]").count() == 1
        page.locator('#snkP [data-snka="cherche"]').click()
        page.wait_for_function("document.activeElement && document.activeElement.id === 'q'")
        assert page.locator("#snkP").is_hidden()
        # Une recherche sans résultat : il propose son aide tout seul.
        page.locator("#q").fill("zzzzqqqq")
        page.locator("#snkBub").wait_for(state="visible", timeout=8000)
        bub = page.locator("#snkBub").inner_text()
        assert "Un serpent susurre à votre oreille" in bub and "Rien avec ce mot" in bub, bub
        page.locator("#snkBub [data-snkopen]").click()
        assert "recherche" in page.locator("#snkP").inner_text()
        # On peut le faire taire : il ne parle plus tout seul.
        page.locator("#snkP [data-snkmuet]").uncheck()
        assert page.evaluate("localStorage.getItem('ccSesameMuetV1')") == "1"
        page.locator("#snkP [data-snkx]").click()
        # 17 décembre : la question du soir est posée par Sésame. On répond avec ses mots : tout part dans la recherche,
        # qui comprend aussi les envies ; ou bien on explore les catégories.
        assert page.locator("#soir").is_hidden()
        snk.click()
        page.locator('#snkP [data-snka="soir"]').click()
        page.locator("#snkSoirIn").wait_for()
        assert "regarder ce soir" in page.locator("#snkBub").inner_text()
        page.locator("#snkSoirIn").fill("drôle et un peu triste")
        page.locator("#snkSoir button[type=submit]").click()
        page.locator("#qEnv .soir-r").first.wait_for()
        assert page.locator("#q").input_value() == "drôle et un peu triste"
        snk.click()
        page.locator('#snkP [data-snka="soir"]').click()
        page.locator("#snkBub [data-snkcat]").click()
        page.wait_for_function("!document.querySelector('#q').value")
        page.locator("#toc .minis").wait_for()
        assert not errors, errors
        page.screenshot(path=str(cf.ROOT / "docs/captures/serpent-telephone.png"))
        print("Serpent Sésame : coin, où es-tu, que faire, aide après une recherche vide, silence, question du soir : OK", flush=True)
        browser.close()


if __name__ == "__main__":
    run()
