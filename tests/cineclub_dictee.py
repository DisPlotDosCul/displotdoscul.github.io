"""Dictée sur ordinateur (idée 30, 5 décembre 2026) : quand la dictée ne démarre pas, le Ciné-club dit pourquoi et quoi faire
(micro bloqué, micro autorisé mais dictée coupée par Windows ou le Mac, aucun micro, Internet, navigateur sans dictée comme
Firefox), attend visiblement l'autorisation du navigateur, signale un micro muet, et laisse le cadre prêt pour la dictée du
système (Windows + H). Un faux micro remplace le vrai : on décide de ce qu'il « entend »."""
from pathlib import Path

from playwright.sync_api import sync_playwright

from cineclub_fixture import ROOT, catalogue_fixture, install_routes
from cineclub_interface import errors_on, ready

WIN_CHROME = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36"
WIN_FIREFOX = "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:132.0) Gecko/20100101 Firefox/132.0"
MAC_SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"

FAUX_MICRO = """
  window.__sr = [];
  window.__perm = 'prompt';
  function FakeSR(){ this.lang = ''; this.started = false; window.__sr.push(this); }
  FakeSR.prototype.start = function(){ this.started = true; };
  FakeSR.prototype.stop = function(){ var s = this; setTimeout(function(){ s.onend && s.onend(); }, 10); };
  FakeSR.prototype.abort = function(){ var s = this; setTimeout(function(){ s.onend && s.onend(); }, 5); };
  FakeSR.prototype.emit = function(list){
    var results = list.map(function(x){ var r = [{ transcript:x[0] }]; r.isFinal = x[1]; return r; });
    this.onresult && this.onresult({ resultIndex:0, results:results });
  };
  window.SpeechRecognition = window.webkitSpeechRecognition = FakeSR;
  // L'état de l'autorisation du micro, que le test choisit.
  Object.defineProperty(navigator, 'permissions', { configurable:true, value:{ query:function(){ return Promise.resolve({ state:window.__perm }); } } });
"""
SANS_DICTEE = "delete window.SpeechRecognition; delete window.webkitSpeechRecognition;"

AJOUT = {"uid": "test-membre", "fid": "zzfilm-2020", "t": "Zzfilm", "y": "2020", "d": "", "mot": "", "ajout": "2026-12-01T10:00:00.000Z",
         "tmdb": {"id": 1, "t": "movie", "titre": "Zzfilm", "orig": "Zzfilm", "an": "2020", "d": "Jeanne Test", "c": "France", "duree": 90,
                  "p": "Un résumé.", "poster": "", "imdb": "", "mus": []}}


def ouvrir(browser, ua, dictee=True, ajouts=False):
    fixture = catalogue_fixture()
    if ajouts:
        fixture["ajouts"] = {"zzfilm-2020": AJOUT}
    context = browser.new_context(service_workers="block", viewport={"width": 1280, "height": 800}, user_agent=ua)
    unexpected = install_routes(context, fixture=fixture)
    # Le panneau « Mes idées » est réservé à l'administratrice : on se fait passer pour elle.
    html = (ROOT / "carnet-de-films/index.html").read_text().replace("CC.admin = !!(u && u.emailVerified && uh[1] === ADMIN_SHA);", "CC.admin = true;")
    context.route("https://cineclub.test/carnet-de-films/", lambda r: r.fulfill(content_type="text/html", body=html))
    context.route("https://api.themoviedb.org/**", lambda r: r.fulfill(content_type="application/json", body='{"results":[]}'))
    context.add_init_script("localStorage.setItem('carnetAmbianceV1','neon'); window.__fixtureDeny = [];")
    context.add_init_script(FAUX_MICRO if dictee else SANS_DICTEE)
    page = context.new_page()
    errors = errors_on(page)
    ready(page)
    page.locator("#ntBtn").wait_for(state="visible", timeout=5000)
    return context, page, errors, unexpected


def message(page):
    m = page.locator("#ntMsg")
    return m.inner_text() if m.is_visible() else ""


def dernier(page):
    return "__sr[__sr.length - 1]"


def lancer(page):
    """Ouvre le panneau si besoin et touche « Dicter » ; rend le numéro de l'écoute créée."""
    if page.locator("#ntPanel").is_hidden():
        page.locator("#ntBtn").click()
    n = page.evaluate("__sr.length")
    page.locator("[data-ntmic]").click()
    page.wait_for_function("n => __sr.length === n + 1", arg=n)
    assert page.locator("[data-ntmic]").get_attribute("aria-pressed") == "true"
    return n


def echoue(page, code, perm="prompt"):
    page.evaluate("p => { window.__perm = p; }", perm)
    n = lancer(page)
    page.evaluate("([n, c]) => __sr[n].onerror({ error: c })", [n, code])
    page.wait_for_function("document.querySelector('[data-ntmic]').getAttribute('aria-pressed') === 'false'")


def cadre_pret(page):
    assert page.evaluate("document.activeElement && document.activeElement.id") == "ntTxt", "le cadre est prêt pour Windows + H"


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])

        # ── Windows + Chrome ───────────────────────────────────────────────────────────────────
        context, page, errors, unexpected = ouvrir(browser, WIN_CHROME, ajouts=True)

        # Le navigateur attend « Autoriser » : le site le dit au lieu d'avoir l'air de ne rien faire.
        n = lancer(page)
        assert "J'écoute" in message(page)
        page.wait_for_function("document.querySelector('#ntMsg').textContent.includes('autorisation')", timeout=5000)
        assert "Autoriser" in message(page) and "près de l'adresse" in message(page)
        # Toujours rien après un moment : on explique la cause probable, sans couper l'écoute.
        page.wait_for_function("document.querySelector('#ntMsg').textContent.includes('ne démarre pas')", timeout=16000)
        assert page.locator("#ntMsg.err").count() == 1 and "Windows + H" in message(page)
        assert page.locator("[data-ntmic]").get_attribute("aria-pressed") == "true", "l'écoute continue : l'autorisation peut encore arriver"
        # L'autorisation arrive enfin : le micro démarre, l'avertissement disparaît.
        page.evaluate("n => __sr[n].onstart()", n)
        assert "J'écoute" in message(page) and page.locator("#ntMsg.err").count() == 0, message(page)
        page.evaluate("n => __sr[n].emit([['bonjour tout le monde', false]])", n)
        assert page.locator("#ntTxt").input_value() == "Bonjour tout le monde"
        assert message(page) == ""
        page.locator("[data-ntmic]").click()
        page.wait_for_function("document.querySelector('[data-ntmic]').getAttribute('aria-pressed') === 'false'")
        page.locator("#ntTxt").fill("")

        # Autorisation déjà donnée : rien n'est affiché en plus (le micro démarre aussitôt).
        page.evaluate("window.__perm = 'granted'")
        n = lancer(page)
        page.evaluate("n => __sr[n].onstart()", n)
        page.wait_for_timeout(2300)
        assert "autorisation" not in message(page) and "J'écoute" in message(page), message(page)
        page.locator("[data-ntmic]").click()
        page.wait_for_function("document.querySelector('[data-ntmic]').getAttribute('aria-pressed') === 'false'")

        # Micro muet ou mauvais micro : deux écoutes de suite sans rien entendre, le site le dit et donne le chemin.
        n = lancer(page)
        page.evaluate("n => __sr[n].onstart()", n)
        page.evaluate("n => __sr[n].onend()", n)
        page.wait_for_function("n => __sr.length === n + 2", arg=n)
        assert "Je n'entends rien" not in message(page)
        page.evaluate("n => __sr[n + 1].onend()", n)
        assert "Je n'entends rien" in message(page) and "Paramètres › Système › Son › Entrée" in message(page), message(page)
        page.wait_for_function("n => __sr.length === n + 3", arg=n)
        page.evaluate("n => __sr[n + 2].emit([['ça marche', false]])", n)
        # Le texte arrive juste après l'événement : on l'attend au lieu de lire tout de suite (échec au hasard sur GitHub, 17 décembre).
        try:
            page.wait_for_function("document.querySelector('#ntTxt').value === 'Ça marche'", timeout=10000)
        except Exception:
            # Échec rare sur GitHub seulement : on affiche l'état pour trouver la cause.
            print("ÉTAT DICTÉE :", page.evaluate("n => ({ txt: document.querySelector('#ntTxt').value, msg: document.querySelector('#ntMsg').textContent, sr: __sr.length, n: n, started: __sr.map(r => r.started), mic: document.querySelector('[data-ntmic]').getAttribute('aria-pressed') })", n), flush=True)
            raise
        assert "Je n'entends rien" not in message(page)
        page.locator("[data-ntmic]").click()
        page.wait_for_function("document.querySelector('[data-ntmic]').getAttribute('aria-pressed') === 'false'")
        page.locator("#ntTxt").fill("")

        # Micro bloqué pour ce site : le chemin exact pour le débloquer, et le cadre prêt pour Windows + H.
        echoue(page, "not-allowed", "denied")
        texte = message(page)
        assert "refusé" in texte and "cadenas" in texte and "Autoriser" in texte and "Windows + H" in texte, texte
        cadre_pret(page)
        # Micro autorisé, mais « refusé » : c'est la dictée en ligne de Windows qui est coupée.
        echoue(page, "not-allowed", "granted")
        page.wait_for_function("document.querySelector('#ntMsg').textContent.includes('Reconnaissance vocale en ligne')", timeout=3000)
        assert "Windows bloque" in message(page) and "Windows + H" in message(page)
        echoue(page, "service-not-allowed")
        assert "Reconnaissance vocale en ligne" in message(page)
        # Aucun micro, ou micro déjà pris par un autre logiciel.
        echoue(page, "audio-capture")
        texte = message(page)
        assert "Aucun micro" in texte and "Zoom" in texte and "Son › Entrée" in texte, texte
        cadre_pret(page)
        # Pas d'Internet, ou dictée coupée (Brave, VPN, bloqueur).
        echoue(page, "network")
        assert "Internet" in message(page) and "Chrome ou Edge" in message(page), message(page)
        # « Rien entendu » en début d'écoute n'est pas une panne : l'écoute continue.
        n = lancer(page)
        page.evaluate("n => __sr[n].onerror({ error:'no-speech' })", n)
        assert page.locator("[data-ntmic]").get_attribute("aria-pressed") == "true"
        page.locator("[data-ntmic]").click()
        page.wait_for_function("document.querySelector('[data-ntmic]').getAttribute('aria-pressed') === 'false'")

        # Correction d'un film ajouté : le micro dit aussi pourquoi il ne marche pas, au lieu de ne rien faire.
        page.locator("[data-ntclose]").click()
        page.locator('[data-tile="idees"]').first.click()
        page.locator('#toc [data-ajno="zzfilm-2020"]').first.click()
        micro = page.locator('#toc [data-ajmic="zzfilm-2020"]').first  # l'administratrice voit la carte deux fois : à vérifier, puis à valider
        micro.wait_for()
        micro.click()
        n = page.evaluate("__sr.length") - 1
        assert micro.inner_text() == "🎙️ J'écoute…"
        page.evaluate("n => __sr[n].onerror({ error:'not-allowed' })", n)
        page.wait_for_function("document.querySelector('#status').textContent.includes('refusé')")
        assert "cadenas" in page.locator("#status").inner_text() and micro.inner_text() == "🎙️ Dicter"
        assert page.evaluate("document.activeElement && document.activeElement.hasAttribute('data-ajtxt')")
        micro.click()
        n = page.evaluate("__sr.length") - 1
        page.evaluate("n => __sr[n].onresult({ results:[[{ transcript:'le vrai titre est Zzfilm 2' }]] })", n)
        page.evaluate("n => __sr[n].onend()", n)
        assert page.locator('#toc [data-ajtxt="zzfilm-2020"]').first.input_value() == "le vrai titre est Zzfilm 2"
        assert micro.inner_text() == "🎙️ Dicter"
        assert not errors and not unexpected, (errors, unexpected)
        context.close()

        # ── Windows + Firefox : pas de dictée dans le navigateur, on le dit et on propose Chrome, Edge ou Windows + H ──────────
        context, page, errors, unexpected = ouvrir(browser, WIN_FIREFOX, dictee=False)
        page.locator("#ntBtn").click()
        page.locator("[data-ntmic]").click()
        texte = message(page)
        assert "Firefox n'a pas de dictée" in texte and "Chrome ou Edge" in texte and "Windows + H" in texte, texte
        assert page.locator("#ntMsg.err").count() == 1
        cadre_pret(page)
        assert page.locator("[data-ntmic]").get_attribute("aria-pressed") == "false"
        assert not errors and not unexpected, (errors, unexpected)
        context.close()

        # ── Mac + Safari : la dictée du Mac coupée ──────────────────────────────────────────────
        context, page, errors, unexpected = ouvrir(browser, MAC_SAFARI)
        echoue(page, "service-not-allowed")
        texte = message(page)
        assert "Le Mac bloque la dictée" in texte and "Clavier" in texte and "Fn" in texte and "Windows" not in texte, texte
        echoue(page, "audio-capture")
        assert "Réglages Système › Son › Entrée" in message(page)
        assert not errors and not unexpected, (errors, unexpected)
        context.close()
        browser.close()
    print("Dictée sur ordinateur : attente de l'autorisation, micro bloqué ou coupé, aucun micro, Internet, Firefox sans dictée, Mac, micro muet, correction d'un film ajouté : OK")


if __name__ == "__main__":
    run()
