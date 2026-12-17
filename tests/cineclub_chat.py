"""Idée 25 : un chat entre les membres, pour parler d'un film qu'on a regardé et aimé.
Onglet « 💬 Chat » de la communauté, fenêtre à part : messages en direct, film à citer (du catalogue ou hors catalogue),
signaler un message (puis retour au chat), bloquer, retirer ses propres messages, pastille « non lus », bulle exclue.
Tant que les règles de la base ne sont pas publiées, le chat l'explique au lieu de planter."""
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from playwright.sync_api import sync_playwright
import cineclub_fixture as cf
from cineclub_interface import ready, errors_on


def iso(minutes=0, days=0):
    t = datetime.now(timezone.utc) + timedelta(minutes=minutes, days=days)
    return t.strftime("%Y-%m-%dT%H:%M:%S.") + "%03dZ" % (t.microsecond // 1000)


def new_page(browser, deny=None, size=(390, 860), touch=True, fixture=None):
    context = browser.new_context(service_workers="block", viewport={"width": size[0], "height": size[1]}, has_touch=touch, is_mobile=touch)
    if deny is not None:
        context.add_init_script("window.__fixtureDeny = " + json.dumps(deny) + ";")
    unexpected = cf.install_routes(context, fixture=fixture or cf.catalogue_fixture())
    page = context.new_page()
    return context, page, errors_on(page), unexpected


def open_chat(page):
    """Comme une vraie personne : « Communauté », puis l'onglet « 💬 Chat »."""
    page.locator("#pontCom").click()
    page.locator(".cdb-chat").wait_for(state="visible")
    page.locator(".cdb-chat").click()
    page.locator("#chatPanel").wait_for(state="visible")
    page.wait_for_function("() => document.querySelector('#msheet').hidden")


def texts(page):
    return page.evaluate("() => [...document.querySelectorAll('#chatList .chat-m .chat-t')].map(e => e.textContent)")


def writes(page, collection="chat"):
    return page.evaluate("c => __fixtureWrites.filter(w => w.collection === c)", collection)


def send(page, text):
    page.locator("#chatTxt").fill(text)
    page.locator("#chatSend").click()


def put_other(page, mid, text, minutes=1, uid="test-autre", extra=""):
    page.evaluate("([i, t, d, u]) => __fixturePut('chat', i, Object.assign({ uid:u, texte:t, ajout:d }, " + (extra or "{}") + "))", [mid, text, iso(minutes), uid])


def run():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="/usr/bin/chromium" if Path("/usr/bin/chromium").exists() else None, args=["--no-sandbox"])

        # ---- Règles pas encore publiées (comme aujourd'hui) : le chat l'explique, rien ne casse ----
        context, page, errors, unexpected = new_page(browser)
        ready(page)
        open_chat(page)
        page.wait_for_function("() => document.querySelector('#chatList').textContent.indexOf('pas encore activé') >= 0")
        assert "firestore.rules" in page.locator("#chatList").inner_text()
        send(page, "Bonjour")
        page.wait_for_function("() => document.querySelector('#chatNote').textContent.indexOf('pas encore activé') >= 0")
        assert page.locator("#chatTxt").input_value() == "Bonjour", "le texte tapé doit revenir dans la zone d'écriture"
        assert page.locator("#chatNote").get_attribute("class").endswith("err")
        page.keyboard.press("Escape")
        page.locator("#chatPanel").wait_for(state="hidden")
        assert not errors, errors
        assert not unexpected, unexpected
        context.close()

        # ---- Règles publiées ----
        fixture = cf.catalogue_fixture()
        # Des messages déjà là au premier chargement : ils ne comptent pas comme « non lus ».
        fixture["chat"] = {
            "vieux1": {"uid": "test-autre", "texte": "Quelqu'un a vu Mulholland Drive ?", "ajout": iso(days=-2)},
            "vieux2": {"uid": "test-membre", "texte": "Oui, trois fois.", "ajout": iso(days=-2, minutes=3)},
            "vieux3": {"uid": "test-autre", "texte": "Pas de pastille pour moi", "ajout": iso(minutes=-30)},
        }
        context, page, errors, unexpected = new_page(browser, deny=[], fixture=fixture)
        ready(page)
        page.wait_for_function("() => window.CC && CC.me && CC.searchFilms")
        assert "·" not in page.locator("#ccMbr").inner_text(), "les messages déjà là au premier chargement ne sont pas « non lus »"

        page.locator("#pontCom").click()
        # 17 décembre (idées de la mère de Licia) : d'abord ce qui concerne tout le site, puis le chat public
        # et les messages privés, bien séparés.
        page.locator(".cdb-chat").wait_for(state="visible")
        grps = page.evaluate("() => [...document.querySelectorAll('#msheetBody .cgrps .cgl')].map(b => b.textContent)")
        assert grps[:2] == ["Accueil", "Membres"] and "Commentaires" in grps and "Chat public" not in grps, grps
        disc = page.evaluate("() => [...document.querySelectorAll('#msheetBody .cdisc b')].map(b => b.textContent)")
        assert disc == ["Chat public", "Messages privés"], disc
        page.locator(".cdb-prives").click()
        assert "Espace privé" in page.locator("#msheetBody .cpriv").inner_text()
        page.locator(".cdb-chat").click()
        page.locator("#chatPanel").wait_for(state="visible")
        page.wait_for_function("() => document.querySelector('#msheet').hidden")
        assert texts(page) == ["Quelqu'un a vu Mulholland Drive ?", "Oui, trois fois.", "Pas de pastille pour moi"], texts(page)
        # Les jours sont séparés, le plus récent en bas, les messages de l'autre à gauche avec son pseudo.
        seps = page.evaluate("() => [...document.querySelectorAll('#chatList .chat-d')].map(e => e.textContent)")
        # Juste après minuit, les messages d'il y a quelques minutes tombent encore « Hier » : on accepte les deux.
        assert len(seps) == 2 and seps[-1] in ("Aujourd'hui", "Hier") and seps[0] != seps[-1], seps
        assert page.locator("#chatList .chat-m:not(.mine) .chat-n").first.inner_text() == "Camille (test)"
        assert page.locator("#chatList .chat-m.mine .chat-n").count() == 0
        theirs, mine = page.locator("#chatList .chat-m:not(.mine)").first.bounding_box(), page.locator("#chatList .chat-m.mine").first.bounding_box()
        assert mine["x"] > theirs["x"] + 20, (mine, theirs)
        assert page.evaluate("() => { const l = document.querySelector('#chatList'); return l.scrollHeight - l.scrollTop - l.clientHeight < 3; }"), "ouvert sur le dernier message"
        assert page.locator("#chatSend").is_disabled(), "rien d'écrit : on n'envoie pas"

        # Écrire et envoyer : le message apparaît à droite, la zone d'écriture se vide.
        page.locator("#chatTxt").fill("Je viens de revoir Playtime, j'ai adoré")
        assert page.locator("#chatSend").is_enabled()
        page.locator("#chatSend").click()
        page.wait_for_function("() => document.querySelectorAll('#chatList .chat-m.mine').length === 2")
        assert texts(page)[-1] == "Je viens de revoir Playtime, j'ai adoré"
        assert page.locator("#chatTxt").input_value() == "" and page.locator("#chatSend").is_disabled()
        w = writes(page)
        assert len(w) == 1 and w[0]["value"]["uid"] == "test-membre" and w[0]["value"]["texte"] == "Je viens de revoir Playtime, j'ai adoré", w
        assert isinstance(w[0]["value"]["ajout"], str) and "film" not in w[0]["value"] and "titre" not in w[0]["value"], w
        assert page.evaluate("() => { const l = document.querySelector('#chatList'); return l.scrollHeight - l.scrollTop - l.clientHeight < 3; }")

        # Citer un film du catalogue : chercher, choisir, le film s'affiche sous le message.
        page.locator("[data-chatfilm]").click()
        page.locator("#chatFind").wait_for(state="visible")
        page.locator("#chatQ").fill("matri")
        page.locator("[data-chatpick='matrix-1999']").wait_for(state="visible")
        page.locator("[data-chatpick='matrix-1999']").click()
        assert page.locator("#chatFind").is_hidden() and page.locator("#chatTools .mfchip").count() == 1
        assert "Matrix" in page.locator("#chatTools .mfchip").inner_text()
        send(page, "Et Matrix aussi")
        page.wait_for_function("() => document.querySelectorAll('#chatList .chat-m.mine .chat-f').length === 1")
        assert "Matrix" in page.locator("#chatList .chat-m.mine .chat-f").inner_text()
        v = writes(page)[-1]["value"]
        assert v["film"] == "matrix-1999" and v["titre"] == "Matrix" and v["annee"] == "1999" and isinstance(v["annee"], str), v
        assert page.locator("#chatTools [data-chatfilm]").count() == 1, "le film cité est retiré après l'envoi"

        # Un film hors catalogue peut être cité tel quel ; on peut aussi changer d'avis avant d'envoyer.
        page.locator("[data-chatfilm]").click()
        page.locator("#chatQ").fill("Zzyxq film introuvable")
        page.locator("[data-chatraw]").wait_for(state="visible")
        page.locator("[data-chatraw]").click()
        assert page.locator("#chatTools .mfchip").count() == 1
        page.locator("[data-chatfilmx]").click()
        assert page.locator("#chatTools .mfchip").count() == 0 and page.locator("[data-chatfilm]").count() == 1
        page.locator("[data-chatfilm]").click()
        page.locator("#chatQ").fill("Zzyxq film introuvable")
        page.locator("[data-chatraw]").click()
        send(page, "Un film que personne ne connaît")
        page.wait_for_function("() => document.querySelectorAll('#chatList .chat-m.mine .chat-f').length === 2")
        v = writes(page)[-1]["value"]
        assert v["film"] == "" and v["titre"] == "Zzyxq film introuvable" and v["annee"] == "", v

        # Message d'un autre membre en direct, la fenêtre étant ouverte : il s'affiche, sans pastille.
        put_other(page, "n1", "Moi aussi, c'est mon film préféré", minutes=2)
        page.wait_for_function("() => document.querySelectorAll('#chatList .chat-m:not(.mine)').length === 3")
        assert "·" not in page.locator("#ccMbr").inner_text()
        # Un très long mot ne déborde pas de l'écran.
        put_other(page, "n2", "x" * 400, minutes=3)
        page.wait_for_function("() => document.querySelectorAll('#chatList .chat-m:not(.mine)').length === 4")
        assert page.evaluate("() => { const l = document.querySelector('#chatList'); return l.scrollWidth <= l.clientWidth + 1 && document.documentElement.scrollWidth <= window.innerWidth + 1; }")

        # Signaler : le formulaire s'ouvre, puis on revient dans le chat avec un merci.
        page.locator("#chatList .chat-m[data-cid='n1'] .ccflag").click()
        page.locator("#ccReportGo").wait_for(state="visible")
        assert page.locator("#chatPanel").is_hidden() and "Moi aussi, c'est mon film préféré" in page.locator("#msheetBody").inner_text()
        page.locator("[data-reportno]").click()
        page.locator("#chatPanel").wait_for(state="visible")
        assert page.locator("#msheet").is_hidden() and not writes(page, "signalements")
        page.locator("#chatList .chat-m[data-cid='n1'] .ccflag").click()
        page.locator("#ccReportGo").wait_for(state="visible")
        page.locator("#ccReportGo").click()
        page.locator("#chatPanel").wait_for(state="visible")
        page.wait_for_function("() => document.querySelector('#chatNote').textContent.indexOf('signalé') >= 0")
        s = writes(page, "signalements")
        assert len(s) == 1 and s[0]["value"]["type"] == "chat" and s[0]["value"]["cible"] == "n1" and s[0]["value"]["auteur"] == "test-autre" and s[0]["value"]["uid"] == "test-membre", s
        # Idée 62 : le message signalé disparaît tout de suite pour celui qui le signale (pas pour les autres).
        page.wait_for_function("() => !document.querySelector(\"#chatList .chat-m[data-cid='n1']\")")
        assert "disparu pour toi" in page.locator("#chatNote").inner_text()

        # Un message masqué par l'administratrice disparaît pour tout le monde.
        page.evaluate("() => __fixturePut('masques', 'chat_n2', { type:'chat', cible:'n2', auteur:'test-autre', ajout:new Date().toISOString() })")
        page.wait_for_function("() => !document.querySelector('#chatList [data-cid=\"n2\"]')")

        # Retirer son message : un premier toucher demande confirmation, le second retire.
        mine_last = page.locator("#chatList .chat-m.mine").last
        mid = mine_last.get_attribute("data-cid")
        mine_last.locator(".chat-x").click()
        assert page.locator(f"#chatList [data-cid='{mid}'] .chat-x").inner_text() == "Confirmer"
        assert page.locator(f"#chatList [data-cid='{mid}']").count() == 1 and not [x for x in writes(page) if x.get("deleted")]
        page.locator(f"#chatList [data-cid='{mid}'] .chat-x").click()
        page.wait_for_function("m => !document.querySelector('#chatList [data-cid=\"' + m + '\"]')", arg=mid)
        assert [x["id"] for x in writes(page) if x.get("deleted")] == [mid]
        assert page.locator("#chatList .chat-m:not(.mine) .chat-x").count() == 0, "on ne retire pas les messages des autres"

        # Un film cité s'ouvre dans la recherche du carnet (le chat se ferme).
        page.locator("#chatList .chat-m.mine .chat-f").first.click()
        page.locator("#chatPanel").wait_for(state="hidden")
        page.wait_for_function("() => document.querySelector('#q').value.indexOf('Matrix') >= 0")

        # Fermé : un nouveau message de quelqu'un d'autre met une pastille sur « Communauté » et sur l'onglet.
        put_other(page, "n3", "Tu as vu le nouveau Lanthimos ?", minutes=4)
        page.wait_for_function("() => /·\\s*1/.test(document.querySelector('#ccMbr').textContent)")
        assert "1 message du chat non lu" in page.locator("#ccMbr").get_attribute("aria-label")
        assert page.locator("#pontCom .com-n .cn-c").inner_text() == "💬 1" and page.locator("#pontCom .com-n .cn-p").count() == 0
        page.locator("#pontCom").click()
        assert page.locator(".cdb-chat .cgb").inner_text() == "1"
        assert "chat public" in page.locator(".cdb-chat .cgb").get_attribute("aria-label")
        assert page.locator(".cdb-prives .cgb").count() == 0
        page.locator(".cdb-chat").click()
        page.locator("#chatPanel").wait_for(state="visible")
        assert "·" not in page.locator("#ccMbr").inner_text() and "Tu as vu le nouveau Lanthimos ?" in texts(page)

        # Bloquer l'auteur d'un message signalé : ses messages disparaissent.
        page.locator("#chatList .chat-m[data-cid='n3'] .ccflag").click()
        page.locator("#ccBlock").wait_for(state="visible")
        page.locator("#ccBlock").check()
        page.locator("#ccReportGo").click()
        page.locator("#chatPanel").wait_for(state="visible")
        page.wait_for_function("() => document.querySelectorAll('#chatList .chat-m:not(.mine)').length === 0")
        assert "Tu ne verras plus ses messages" in page.locator("#chatNote").inner_text()

        # Entrée : sur téléphone (doigt), elle fait un retour à la ligne et n'envoie pas.
        before = len(writes(page))
        page.locator("#chatTxt").fill("ligne 1")
        page.locator("#chatTxt").press("Enter")
        page.keyboard.type("ligne 2")
        assert len(writes(page)) == before and page.locator("#chatTxt").input_value() == "ligne 1\nligne 2"
        page.locator("#chatSend").click()
        page.wait_for_function("n => __fixtureWrites.filter(w => w.collection === 'chat').length === n", arg=before + 1)
        assert writes(page)[-1]["value"]["texte"] == "ligne 1\nligne 2"
        assert page.locator("#chatList .chat-m.mine .chat-t").last.evaluate("e => getComputedStyle(e).whiteSpace") == "pre-wrap"

        # Échap et le bouton Retour ferment le chat sans quitter la page.
        page.keyboard.press("Escape")
        page.locator("#chatPanel").wait_for(state="hidden")
        open_chat(page)
        page.go_back()
        page.locator("#chatPanel").wait_for(state="hidden")
        assert page.url.startswith("https://cineclub.test/carnet-de-films/") and page.locator("#q").is_visible()
        assert not errors, errors
        assert not unexpected, unexpected
        context.close()

        # ---- Ordinateur : Entrée envoie, Maj + Entrée fait un retour à la ligne ----
        context, page, errors, unexpected = new_page(browser, deny=[], size=(1280, 900), touch=False)
        ready(page)
        open_chat(page)
        assert "Aucun message pour l'instant" in page.locator("#chatList").inner_text()
        page.locator("#chatTxt").fill("Premier message")
        page.locator("#chatTxt").press("Shift+Enter")
        page.keyboard.type("suite")
        assert not writes(page) and page.locator("#chatTxt").input_value() == "Premier message\nsuite"
        page.locator("#chatTxt").press("Enter")
        page.wait_for_function("() => document.querySelectorAll('#chatList .chat-m.mine').length === 1")
        assert writes(page)[0]["value"]["texte"] == "Premier message\nsuite" and page.locator("#chatTxt").input_value() == ""
        box = page.locator("#chatPanel").bounding_box()
        assert box["width"] <= 480 and box["x"] + box["width"] <= 1280 and box["y"] >= 0 and box["y"] + box["height"] <= 900, box
        assert page.evaluate("document.activeElement.id") == "chatTxt", "le curseur reste dans la zone d'écriture"
        assert not errors, errors
        context.close()

        # ---- Petit écran : tout reste visible, la zone d'écriture aussi ----
        fixture = cf.catalogue_fixture()
        fixture["chat"] = {f"m{i:02d}": {"uid": "test-autre" if i % 3 else "test-membre", "texte": ("Un message assez long pour passer à la ligne sur un petit écran, numéro %d. " % i) * (1 + i % 3), "ajout": iso(minutes=i - 60)} for i in range(40)}
        context, page, errors, unexpected = new_page(browser, deny=[], size=(360, 640), fixture=fixture)
        ready(page)
        open_chat(page)
        page.wait_for_function("() => document.querySelectorAll('#chatList .chat-m').length === 40")
        for sel in ("#chatPanel", "#chatTxt", "#chatSend", "[data-chatfilm]", "[data-chatclose]"):
            b = page.locator(sel).bounding_box()
            assert b and b["x"] >= 0 and b["x"] + b["width"] <= 360 and b["y"] >= 0 and b["y"] + b["height"] <= 640, (sel, b)
        assert page.evaluate("document.documentElement.scrollWidth") <= 360
        assert page.evaluate("() => { const l = document.querySelector('#chatList'); return l.scrollHeight > l.clientHeight && l.scrollHeight - l.scrollTop - l.clientHeight < 3; }")
        for sel in ("[data-chatfilm]", "#chatSend", ".chat-m:not(.mine) .ccflag"):
            b = page.locator(sel).first.bounding_box()
            assert b["height"] >= 29 and b["width"] >= 29, (sel, b)
        # Qui lit les anciens messages n'est pas ramené en bas quand un nouveau arrive.
        page.evaluate("() => { document.querySelector('#chatList').scrollTop = 0; }")
        put_other(page, "z1", "Un tout nouveau message", minutes=5)
        page.wait_for_function("() => document.querySelectorAll('#chatList .chat-m').length === 41")
        assert page.evaluate("() => document.querySelector('#chatList').scrollTop") < 5
        # Le texte tapé reste en place quand un message arrive pendant qu'on écrit.
        page.locator("#chatTxt").fill("Je suis en train d'écrire")
        put_other(page, "z2", "Encore un message", minutes=6)
        page.wait_for_function("() => document.querySelectorAll('#chatList .chat-m').length === 42")
        assert page.locator("#chatTxt").input_value() == "Je suis en train d'écrire"
        shots = Path("/tmp/verif/shots"); shots.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(shots / "chat-360.png"))
        assert not errors, errors
        context.close()

        # ---- Demander un conseil aux membres (14 décembre) ----
        fixture = cf.catalogue_fixture()
        fixture["chat"] = {"dem1": {"uid": "test-autre", "texte": "🙋 Je cherche un conseil : un film qui fait peur sans gore", "ajout": iso(minutes=-5)}}
        context, page, errors, unexpected = new_page(browser, deny=[], fixture=fixture)
        ready(page)
        open_chat(page)
        page.locator("[data-chatrep]").wait_for(state="visible")
        page.locator("[data-chatrep]").click()
        # 17 décembre (idée 69) : « Lui conseiller des films » ouvre « Conseiller des films », la personne déjà choisie.
        page.locator("#ccMultiGo").wait_for()
        assert "Camille" in page.locator("#ccMultiGo").inner_text()
        page.locator("[data-sendno]").click()
        page.keyboard.press("Escape")
        page.wait_for_function("() => document.querySelector('#msheet').hidden")
        open_chat(page)
        page.locator("#chatTxt").fill("")
        page.locator("[data-chatdem]").click()
        page.locator("#chatTxt").type("drôle et triste à la fois")
        page.locator("#chatSend").click()
        page.wait_for_function("() => __fixtureWrites.some(w => w.collection === 'chat')")
        w = writes(page)
        assert w[-1]["value"]["texte"] == "🙋 Je cherche un conseil : un film drôle et triste à la fois", w
        assert page.locator(".chat-m.mine [data-chatrep]").count() == 0
        assert not errors, errors
        context.close()

        # ---- Dans sa bulle : pas de chat ----
        fixture = cf.catalogue_fixture()
        fixture["profils"]["test-membre"]["bulle"] = True
        context, page, errors, unexpected = new_page(browser, deny=[], fixture=fixture)
        ready(page)
        page.locator("#pontCom").click()
        page.locator("#msheetBody .cgrps").wait_for(state="visible")
        assert page.locator("[data-cgrp='discuter']").count() == 0
        assert page.locator("[data-ctab='chat']").count() == 0 and page.locator("[data-ctab='fil']").count() == 0
        page.evaluate("CC.openChat()")
        assert page.locator("#chatPanel").count() == 0 or page.locator("#chatPanel").is_hidden()
        assert not errors, errors
        context.close()
        browser.close()
    print("chat : OK")


if __name__ == "__main__":
    run()
