import json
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
        # 17 décembre (Licia) : panneau court, juste pour se repérer.
        assert "Tu es" in txt and "films" in txt and "Où es-tu ?" not in txt, txt
        assert page.locator("#snkP [data-snka]").count() == 4
        # Pas de rond autour de lui : un python en pixels aux yeux-spirales qui tournent.
        assert page.evaluate("getComputedStyle(document.getElementById('snkB')).borderRadius") in ("0px", "")
        assert page.locator("#snkB .snk-sp").count() == 2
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
        # 17 décembre (Licia) : « Pour bien commencer » n'est plus sur la page, il est chez Sésame (point rouge tant qu'il reste des pas).
        assert page.locator("#debutBox .debut").count() == 0
        assert "snk-dot" in (snk.get_attribute("class") or "")
        snk.click()
        assert "Pour bien commencer" in page.locator("#snkP").inner_text()
        page.locator('#snkP [data-debut="co"]').click()
        page.wait_for_function("!document.getElementById('msheet').hidden")
        assert page.locator("#snkP").is_hidden()
        assert "snk-dot" not in (snk.get_attribute("class") or "")
        # Il flotte doucement (sauf en mode Calme) et se déplace au doigt ; un simple toucher l'ouvre toujours.
        page.evaluate("document.getElementById('msheet').hidden = true")
        anim = page.evaluate("(() => { const w = document.getElementById('snk'); w.classList.remove('fixe'); const a = getComputedStyle(document.getElementById('snkB')).animationName; w.classList.add('fixe'); return a; })()")
        assert anim == "snkFlot", anim
        bb = snk.bounding_box(); x, y = bb["x"] + 30, bb["y"] + 30
        page.mouse.move(x, y); page.mouse.down()
        for k in range(1, 11): page.mouse.move(x + k * 28, y - k * 40)
        page.mouse.up(); page.wait_for_timeout(400)
        assert page.locator("#snkP").is_hidden(), "Glisser ne doit pas ouvrir Sésame"
        pos = json.loads(page.evaluate("localStorage.getItem('ccSesamePosV1')"))
        assert pos["c"] == "d" and 0.2 < pos["y"] < 0.6, pos
        bb2 = snk.bounding_box(); assert bb2["x"] > 280 and bb2["y"] < bb["y"] - 200, bb2
        # 18 décembre (Licia) : sa queue part vers le bord le plus proche ; posé au milieu, il s'enroule.
        assert page.evaluate("document.getElementById('snkB').dataset.queue") == "droite"
        b3 = snk.bounding_box(); page.mouse.move(b3["x"] + 30, b3["y"] + 30); page.mouse.down()
        for k in range(1, 11): page.mouse.move(b3["x"] + 30 - k * 17, b3["y"] + 30 + k * 6)
        page.mouse.up(); page.wait_for_timeout(400)
        assert page.evaluate("document.getElementById('snkB').dataset.queue") == "milieu"
        assert json.loads(page.evaluate("localStorage.getItem('ccSesamePosV1')"))["c"] == "m"
        b3 = snk.bounding_box(); page.mouse.move(b3["x"] + 30, b3["y"] + 30); page.mouse.down()
        for k in range(1, 11): page.mouse.move(b3["x"] + 30 + k * 17, b3["y"] + 30 - k * 6)
        page.mouse.up(); page.wait_for_timeout(400)
        assert page.evaluate("document.getElementById('snkB').dataset.queue") == "droite"
        snk.click(); assert page.locator("#snkP").is_visible()
        pb = page.locator("#snkP").bounding_box(); assert pb["x"] >= 0 and pb["x"] + pb["width"] <= 391 and pb["y"] + pb["height"] <= 861, pb
        page.locator("#snkP [data-snkx]").click()
        page.reload(); ready(page)
        assert snk.bounding_box()["x"] > 280, "Sésame doit rester où on l'a posé"
        assert not errors, errors
        page.screenshot(path=str(cf.ROOT / "docs/captures/serpent-telephone.png"))
        print("Serpent Sésame : coin, où es-tu, que faire, aide après une recherche vide, silence, question du soir, premiers pas, flotte et se déplace : OK", flush=True)
        browser.close()


if __name__ == "__main__":
    run()
