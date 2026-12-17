"""Âges conseillés et sujets sensibles (docs/AGES.md) ; seuls les essais dans le navigateur demandent Playwright."""
import json
import os
import re
import subprocess
import sys
import tempfile
from pathlib import Path

from cineclub_fixture import ROOT, install_routes

sys.path.insert(0, str(ROOT / "outils-ddtd"))
import recuperer  # noqa: E402

SUJETS = {"peur", "danger", "mort", "violence", "suicide", "automut", "tca", "sexuel", "famille", "drogue", "discri", "sensoriel"}
AGES = {0, 6, 9, 12, 14, 16, 18, 21, 25}


def validate_data():
    comp = json.loads((ROOT / "carnet-de-films/complements.json").read_text())
    for fid, fiche in comp["fiches"].items():
        if "pa" in fiche:
            assert set(fiche["pa"]) <= SUJETS and all(v in (1, 2, 3) for v in fiche["pa"].values()), fid
        if "age" in fiche:
            a = fiche["age"]
            assert 0 <= a["c"] <= 25 and a["s"] in AGES and a["s"] > a["c"] and a.get("src"), fid
    assert comp["fiches"]["les-trois-brigands-2007"]["age"] == {**comp["fiches"]["les-trois-brigands-2007"]["age"], "c": 6, "s": 9}
    # 17 décembre : répercussions à l'âge adulte, « Ce que dit la recherche », Espoir.
    html = (ROOT / "carnet-de-films/index.html").read_text()
    rech = set(re.findall(r"^    (\w+): \[\"", html.split("var RECH = {", 1)[1].split("\n  };", 1)[0], re.M))
    assert {"peurs", "romance", "princesses", "deuil", "suicide", "tca", "drogue", "stigmate"} <= rech, rech
    for fid, fiche in comp["fiches"].items():
        if "rp" in fiche:
            assert fiche["rp"]["k"] in ("peser", "revoir") and len(fiche["rp"]["t"]) > 20, fid
        if "rech" in fiche:
            assert fiche["rech"] and set(fiche["rech"]) <= rech and len(set(fiche["rech"])) == len(fiche["rech"]), fid
        if "espoir" in fiche:
            assert isinstance(fiche["espoir"], str) and len(fiche["espoir"]) > 20, fid
    assert comp["fiches"]["pinocchio-1940"]["rp"]["k"] == "peser" and "peurs" in comp["fiches"]["pinocchio-1940"]["rech"]
    assert comp["fiches"]["vice-versa-2015"]["espoir"]
    ddtd = json.loads((ROOT / "carnet-de-films/ddtd.json").read_text())
    assert "Powered by DoesTheDogDie.com" in ddtd["note"]
    for fid, x in ddtd["films"].items():
        assert isinstance(x["i"], int) and set(x["pa"]) <= SUJETS and all(v in (1, 2, 3) for v in x["pa"].values()), fid
    # Does the Dog Die ne compte pas dans l'âge : seulement dans les signalements.
    html = (ROOT / "carnet-de-films/index.html").read_text()
    assert "var pa = paOf(f), ks = Object.keys(pa).filter" in html and "function sensHit(f){ var pa = paOf(f, true);" in html
    # Les sujets de Does the Dog Die tombent dans le bon sujet du Ciné-club.
    cas = {"Is there suicide?": "suicide", "Does the dog die?": "mort", "Is someone kidnapped?": "danger",
           "Does someone self harm?": "automut", "Are there jump scares?": "peur", "Is someone sexually assaulted?": "sexuel",
           "Is a child abused?": "famille", "Are there flashing lights or images?": "sensoriel", "Is there blood/gore?": "violence",
           "Does someone have an eating disorder?": "tca", "Does someone use drugs?": "drogue", "Does someone speak hate speech?": "discri",
           "Are animals abused?": "violence", "Does someone vomit?": None, "Are there flashbacks?": None, "Is there a baby crying?": None}
    for nom, k in cas.items():
        assert recuperer.sujet_de(nom) == k, (nom, recuperer.sujet_de(nom))
    stats = [{"topicName": "Does the dog die?", "yesSum": 9, "noSum": 1},
             {"topicName": "Is there blood/gore?", "yesSum": 4, "noSum": 3},
             {"topicName": "Is someone kidnapped?", "yesSum": 2, "noSum": 0},
             {"topicName": "Is there suicide?", "yesSum": 1, "noSum": 5}]
    assert recuperer.traduire(stats) == {"mort": 1}
    assert [x[0] for x in recuperer.brut(stats)] == ["Does the dog die?", "Is there blood/gore?", "Is someone kidnapped?", "Is there suicide?"]
    with tempfile.TemporaryDirectory() as folder:
        source = (ROOT / "carnet-de-films/index.html").read_text()
        for number, script in enumerate(re.findall(r"<script\b[^>]*>([\s\S]*?)</script>", source)):
            if script.strip():
                path = Path(folder) / f"script-{number}.js"
                path.write_text(script)
                subprocess.run(["node", "--check", str(path)], check=True)
    print("Données, traduction Does the Dog Die et syntaxe : OK", flush=True)


def browser_checks():
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        executable = os.environ.get("CINECLUB_CHROMIUM")
        if executable is None and Path("/usr/bin/chromium").exists():
            executable = "/usr/bin/chromium"
        browser = pw.chromium.launch(executable_path=executable, args=["--no-sandbox"])
        context = browser.new_context(service_workers="block", viewport={"width": 360, "height": 800}, has_touch=True)
        install_routes(context)
        page = context.new_page()
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
        page.goto("https://cineclub.test/carnet-de-films/", wait_until="networkidle")
        page.wait_for_function("window.CC && CC.me && CC.filmInfo && CC.filmInfo('les-trois-brigands-2007')")
        if page.locator("#introX").is_visible():
            page.locator("#introX").click()
        page.locator("#intro").wait_for(state="hidden")

        def brigands():
            page.locator("#q").fill("Les Trois Brigands")
            page.wait_for_timeout(400)
            return page.locator("#main .film:not(.lz)").filter(has_text="Les Trois Brigands")

        row = brigands().first
        row.wait_for()
        assert "dès 6 ans" in row.locator(".m").inner_text()
        details = row.locator(".fiche-av")
        assert details.locator("summary").inner_text() == "Âge et contenus sensibles"
        details.locator("summary").click()
        texte = details.inner_text()
        assert "personne sensible : dès 9 ans" in texte and "Dangers réalistes (montré)" in texte and "Estimation vérifiée" in texte, texte

        # 17 décembre : « Peut peser à l'âge adulte », « Ce que dit la recherche » et l'étiquette Espoir.
        def fiche(titre):
            page.locator("#q").fill(titre)
            page.wait_for_timeout(400)
            r = page.locator("#main .film:not(.lz)").filter(has_text=titre).first
            r.wait_for()
            return r

        row = fiche("Pinocchio")
        row.locator(".fiche-av > summary").click()
        texte = row.locator(".fiche-av").inner_text()
        assert "Peut peser à l'âge adulte" in texte and "Ce que dit la recherche" in texte, texte
        row.locator(".fiche-av .rech summary").click()
        assert "Harrison et Cantor" in row.locator(".fiche-av .rech").inner_text()
        row = fiche("Vice-Versa")
        assert "Espoir" in row.locator(".m").inner_text()

        # Mes sujets sensibles : le film est signalé, puis masqué.
        page.locator("#q").press("Escape")
        page.locator("#aab").click()
        page.locator("#sensBtn").click()
        page.locator('[data-sens="danger"]').click()
        assert page.locator("#sensCur").inner_text() == "1 sujet · signalés"
        page.keyboard.press("Escape")
        row = brigands().first
        row.wait_for()
        assert "tes sujets sensibles" in row.locator(".fiche-av > summary").inner_text()
        page.locator("#q").press("Escape")
        page.locator("#aab").click()
        page.locator("[data-sensmask]").click()
        page.keyboard.press("Escape")
        page.locator("#q").fill("Les Trois Brigands")
        page.wait_for_timeout(600)
        assert brigands().count() == 0, "Le film devait être masqué"
        assert json.loads(page.evaluate("localStorage.getItem('carnetSensiblesV1')")) == {"s": {"danger": 1}, "m": True}
        assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "Débordement horizontal"
        assert not errors, errors
        print("Navigateur : âge, personne sensible, sujets signalés puis masqués : OK", flush=True)
        context.close()
        browser.close()


if __name__ == "__main__":
    validate_data()
    if "--donnees-seules" not in sys.argv:
        browser_checks()
