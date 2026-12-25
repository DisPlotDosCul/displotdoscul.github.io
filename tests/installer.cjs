// Bouton « Installer » de toutes les applis : le navigateur juge l'appli installable, le bouton marche, l'appli s'ouvre sans réseau.
// Sans accès à cdnjs : LEAFLET=chemin/leaflet.js donne une copie locale à la carte.
// Lancer : python3 -m http.server 8123 (à la racine), puis node tests/installer.cjs
const { chromium } = require("playwright");
const U = "http://localhost:8123/", ko = [];
const APPLIS = ["nutristrat/", "lacher-prise/", "clairiere/", "chapiteau/", "yoga/", "boussole-ia/", "controle/", "logement/carte/", "beethoven/", "bulles/#idees", "spm/"];
const MOBILE = "Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140 Mobile Safari/537.36", IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1";
const v = (n, c, d) => { console.log((c ? "ok    " : "ÉCHEC ") + n, c ? "" : d ?? ""); if (!c) ko.push(n); };
(async () => {
  const b = await chromium.launch({ channel: "chromium" });
  const ouvrir = async (a, ua, o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, userAgent: ua, ...o }), g = await c.newPage(); g.setDefaultTimeout(8000);
    if (process.env.LEAFLET) await c.route("**/leaflet.min.js", r => r.fulfill({ path: process.env.LEAFLET, contentType: "text/javascript" }));
    await g.goto(U + a, { waitUntil: "domcontentloaded" }); return g; };
  const erreurs = async g => (await (await g.context().newCDPSession(g)).send("Page.getInstallabilityErrors")).installabilityErrors.map(e => e.errorId);
  const boutons = "[data-installer]:visible, #installer-oui:visible", aide = "#inst-aide[open], #aide-installer[open]";
  v("témoin : une page sans fiche d'installation est refusée", (await erreurs(await ouvrir("a-propos/", MOBILE))).length > 0);
  await Promise.all(APPLIS.map(async a => {
    let g = await ouvrir(a, MOBILE); const er = []; g.on("pageerror", e => er.push(e.message));
    await g.evaluate(() => navigator.serviceWorker.ready.then(() => 0)); await g.waitForTimeout(1500);
    const e = await erreurs(g); v(a + " installable", !e.filter(x => x !== "in-incognito").length, e);
    const bt = g.locator(boutons).first(); await bt.click(); v(a + " montre les gestes (Android)", /⋮/.test(await g.locator(aide).innerText()));
    await g.locator(aide).locator("button").click(); v(a + " fenêtre refermée", await g.locator(aide).count() === 0);
    await g.evaluate(() => { const x = new Event("beforeinstallprompt", { cancelable: true }); x.prompt = () => { window.PROPOSE = 1; }; dispatchEvent(x); });
    await bt.click(); v(a + " lance l'installation du navigateur", await g.evaluate(() => window.PROPOSE === 1) && await g.locator(aide).count() === 0);
    await g.evaluate(() => dispatchEvent(new Event("appinstalled"))); v(a + " bouton caché une fois installée", await g.locator(boutons).count() === 0);
    for (const w of [320, 360]) { await g.setViewportSize({ width: w, height: 740 }); const s = await g.evaluate(() => document.documentElement.scrollWidth); v(`${a} ${w} px`, s <= w, s); }
    await g.context().setOffline(true); await g.reload({ waitUntil: "domcontentloaded" }); v(a + " s'ouvre sans réseau", (await g.innerText("body")).length > 40);
    v(a + " aucune erreur en ligne", !er.length || /firebase|jspdf|^L is/.test(er.join()), er); await g.context().close();
    g = await ouvrir(a, IPHONE); await g.locator(boutons).first().click(); v(a + " montre les gestes (iPhone)", /Partager/.test(await g.locator(aide).innerText())); await g.context().close();
  }).map((p, i) => p.catch(e => v(APPLIS[i] + " va au bout du test", false, e.message.split("\n")[0]))));
  await b.close(); console.log(ko.length, "échec(s)", ko); process.exit(ko.length ? 1 : 0);
})();
