'use strict';
/* ── déménager ──────────────────────────────────────────────
   Le Souffleur habite maintenant à https://le-souffleur.github.io. Cette page lit le coffre d'ici et envoie tout à la nouvelle adresse, de fenêtre à fenêtre,
   sur le même appareil : rien ne passe par internet. Rien n'est effacé ici. Les enregistrements verrouillés demandent d'abord l'empreinte, un geste pour deux pièces. */
const NOUVELLE = location.hostname === 'localhost' ? 'http://localhost:8190' : 'https://le-souffleur.github.io';
const $ = s => document.querySelector(s), dire = t => $('p').textContent = t, montrer = (...L) => { for (const b of ['b-ouvrir', 'b-partir', 'b-chrome', 'b-la']) $('#' + b).hidden = !L.includes(b); }, pluriel = (n, un, des) => n > 1 ? `${n} ${des}` : un;
const DE = /^(?!k\/|kk\/)([a-z]{1,2})\/([\w-]+)(?:\/|$)/, verrous = new Map(); /* pièce → sa clé, une fois l'empreinte donnée */
let pieces = [], fermees = [], fenetre = null, deja = new Set(), suite = null;
/** la serrure de l'appareil (voir app/voute.js) : le secret de deux pièces par geste */
const cleDe = async brut => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: utf('le souffleur, vraies voix') }, await crypto.subtle.importKey('raw', brut, 'HKDF', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
async function geste(voute, ids) {
  const B = await Promise.all(ids.map(i => coffre.lire('k/' + i))), r = await navigator.credentials.get({ publicKey: { challenge: hasard(32), allowCredentials: [{ type: 'public-key', id: voute.id }], userVerification: 'required', timeout: 120000, extensions: { prf: { eval: { first: B[0].s.sel, ...(B[1] ? { second: B[1].s.sel } : {}) } } } } }), p = r?.getClientExtensionResults().prf?.results; if (!p?.first) throw Error('prf');
  for (const [n, x] of [p.first, p.second].entries()) { if (!x || !B[n]) continue; const priv = await crypto.subtle.importKey('pkcs8', await desceller(await cleDe(new Uint8Array(x)), B[n].s, 'serrure'), EC, false, ['deriveKey']), o = await secret.ouvrir(priv, B[n].b); verrous.set(ids[n], await crypto.subtle.importKey('raw', deB64(o.k), 'AES-GCM', false, ['encrypt', 'decrypt'])); }
}
async function regarder() {
  if (!await coffre.preparer()) { dire('Ouvre d’abord ton coffre dans Le Souffleur, puis reviens ici.'); return; } pieces = await coffre.sortir('catalogue') || []; if (!pieces.length && !await coffre.lire('carnet')) { dire('Le Souffleur a une nouvelle adresse.'); return montrer('b-la'); }
  fermees = []; for (const f of pieces) if (await coffre.lire('k/' + f.id)) { const c = await coffre.lire('kk/' + f.id); c ? verrous.set(f.id, c) : fermees.push(f.id); } proposer();
}
function proposer() {
  const F = fermees.filter(i => !verrous.has(i)), n = Math.ceil(F.length / 2); $('#b-ouvrir').textContent = `Déverrouiller (${pluriel(n, 'un geste', 'gestes')})`; $('#b-partir').className = F.length ? 'puce' : 'principal'; $('#b-partir').textContent = F.length ? 'Déménager sans eux' : 'Déménager';
  dire(F.length ? `${pluriel(F.length, 'Un enregistrement est verrouillé', 'enregistrements sont verrouillés')}. Ton empreinte les ouvre.` : pieces.length ? `${pluriel(pieces.length, 'Ta pièce est prête', 'pièces sont prêtes')} à partir.` : 'Tes cartes de voix sont prêtes à partir.'); montrer(...(F.length ? ['b-ouvrir'] : []), 'b-partir');
}
$('#b-ouvrir').onclick = async () => { $('#b-ouvrir').disabled = true; try { const v = await coffre.sortir('voute'); for (let F; (F = fermees.filter(i => !verrous.has(i))).length;) await geste(v, F.slice(0, 2)); } catch (x) { console.warn(x); } $('#b-ouvrir').disabled = false; proposer(); };
/** la page d'arrivée s'ouvre au toucher ; elle dit quand elle est prête, et ce qu'elle a déjà */
$('#b-partir').onclick = () => { fenetre = open(NOUVELLE + '/arriver.html', '_blank'); if (!fenetre) return muet(); dire('J’ouvre la nouvelle adresse…'); montrer(); clearTimeout(suite); suite = setTimeout(muet, 12000); };
const muet = () => { dire('La nouvelle adresse ne répond pas. Ouvre cette page dans Chrome, puis recommence.'); montrer('b-partir', ...(/Android/.test(navigator.userAgent) ? ['b-chrome'] : [])); };
$('#b-chrome').onclick = () => { location.href = `intent://${location.host}${location.pathname}#Intent;scheme=https;action=android.intent.action.VIEW;package=com.android.chrome;end`; };
let attendu = null; const demander = (m, passe) => new Promise((ok, non) => { attendu = r => r.s === 'non' ? non(Error('refus')) : ok(r); fenetre.postMessage(m, NOUVELLE, passe); });
addEventListener('message', e => { if (e.origin !== NOUVELLE || e.source !== fenetre) return; if (e.data?.s === 'pret') { clearTimeout(suite); deja = new Set(e.data.la); envoyer().catch(x => { console.error(x); dire('Quelque chose s’est arrêté. Recommence.'); $('.avance').hidden = true; montrer('b-partir'); }); } else { const f = attendu; attendu = null; f?.(e.data); } });
/** une pièce verrouillée qu'on n'a pas ouverte reste ici, entière ; elle pourra partir plus tard */
async function envoyer() {
  const L = pieces.filter(f => !deja.has(f.id) && (!fermees.includes(f.id) || verrous.has(f.id))), ici = new Set(L.map(f => f.id)), K = (await coffre.fais('readonly', s => s.getAllKeys())).filter(k => typeof k === 'string' && ici.has(k.match(DE)?.[2])), communs = []; for (const k of ['carnet', 'jeux']) if (await coffre.lire(k)) communs.push(k);
  let r = {}; try { r = JSON.parse(localStorage.getItem('souffleur-reglages')) || {}; } catch { /* rien */ } for (const k of ['sansVerrou', 'voutePlusTard', 'cout']) delete r[k];
  await demander({ s: 'debut', total: K.length + communs.length + 1, reglages: r }); $('.avance').hidden = false; let n = 0; const partir = async (k, x) => { await demander({ s: 'une', k, o: x.buffer }, [x.buffer]); $('.avance i').style.width = ++n / (K.length + communs.length + 1) * 100 + '%'; }; dire('Garde cette page ouverte. Tes pièces partent…');
  for (const k of [...K, ...communs]) { const b = await coffre.lire(k); await partir(k, await desceller(b.f ? verrous.get(k.match(DE)[2]) : coffre.cle, b, k)); }
  await partir('catalogue', emballer(L)); /* la liste part en dernier : une pièce n'apparaît là-bas que si elle y est entière */
  const fin = await demander({ s: 'fin', pieces: L.length }), la = new Set(fin.la), reste = pieces.filter(f => !la.has(f.id)).length; $('.avance').hidden = true; dire(reste ? `C’est arrivé. ${pluriel(reste, 'Une pièce verrouillée reste', 'pièces verrouillées restent')} ici.` : 'Tout est arrivé. Ici, rien n’a été effacé.'); montrer('b-la', ...(reste ? ['b-partir'] : [])); $('#b-partir').textContent = 'Recommencer';
}
regarder().catch(x => { console.error(x); dire('Je n’arrive pas à lire le coffre.'); });
