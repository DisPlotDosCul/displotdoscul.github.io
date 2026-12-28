/* ── la voûte des vraies voix ───────────────────────────────
   Le coffre protège tout ce qui est rangé, mais l'appli en a la clé : si quelqu'un remplaçait un jour l'appli par une fausse, la fausse aurait la clé aussi.
   Les vrais enregistrements ont donc une seconde serrure, que l'appli n'a pas : celle de l'appareil (empreinte, visage ou code de l'écran).
   - Le verrou est une clé d'accès (WebAuthn, extension « prf »). Il ne rend un secret qu'après le geste de la personne, et seulement pour cette adresse.
   - Chaque pièce a sa propre serrure : une paire de clés. La clé publique ferme sans rien demander ; la clé privée est enfermée avec le secret de CETTE pièce.
     Ouvrir une pièce n'ouvre pas les autres.
   - Deux serrures d'avance sont fabriquées à chaque geste : une pièce écrite en coulisses se ferme donc toute seule.
   coffre : voute { id, libres: [serrure…] } ; k/<id> { s: serrure, b: la clé des voix, fermée } ; kk/<id> la même, prêtée le temps d'une écriture
            s/ (le son), v/, w/ et m/ (les empreintes des voix), l/ (les voix gardées pour soi) : f: 1 quand c'est fermé avec cette clé */
const Voute = {
  S: null, su: null, ouvertes: new Map(), attente: null, refus: 0, range: null, manque: false,
  /** cet appareil sait-il le faire ? */
  peut() { return this.su ||= (async () => { try { if (!isSecureContext || !self.PublicKeyCredential || !navigator.credentials?.create) return false; const c = await PublicKeyCredential.getClientCapabilities?.().catch(() => null); if (c && c['extension:prf'] === false || reglages.lire().sansVerrou) return false; return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); } catch { return false; } })(); },
  async lire() { return this.S ||= await coffre.sortir('voute').catch(() => null) || null; },
  garder() { return coffre.garder('voute', this.S); },
  async cleDe(brut) { const m = await crypto.subtle.importKey('raw', brut, 'HKDF', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: utf('le souffleur, vraies voix') }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); },
  /** le geste de la personne ; rend un secret par grain de sel */
  async doigt(...sels) {
    const r = await navigator.credentials.get({ publicKey: { challenge: hasard(32), allowCredentials: [{ type: 'public-key', id: this.S.id }], userVerification: 'required', timeout: 120000, extensions: { prf: { eval: { first: sels[0], ...(sels[1] ? { second: sels[1] } : {}) } } } } }), p = r?.getClientExtensionResults().prf?.results;
    if (!p?.first) throw Error('prf'); return [p.first, p.second].filter(Boolean).map(b => new Uint8Array(b));
  },
  async forger(sel, secretBrut) { const p = await crypto.subtle.generateKey(EC, true, ['deriveKey']), s = await sceller(await this.cleDe(secretBrut), new Uint8Array(await crypto.subtle.exportKey('pkcs8', p.privateKey)), 'serrure'); secretBrut.fill(0); return { sel, pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)), iv: s.iv, c: s.c }; },
  /** la première fois : l'appareil fabrique le verrou, et on prépare deux serrures */
  async creer() {
    const a = hasard(32), b = hasard(32), c = await navigator.credentials.create({ publicKey: { rp: { name: 'Le Souffleur' }, user: { id: hasard(16), name: 'Mes voix', displayName: 'Mes voix' }, challenge: hasard(32), pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', userVerification: 'required' }, attestation: 'none', timeout: 120000, extensions: { prf: { eval: { first: a, second: b } } } } }), x = c.getClientExtensionResults().prf, id = new Uint8Array(c.rawId);
    if (!x?.enabled && !x?.results?.first) { PublicKeyCredential.signalUnknownCredential?.({ rpId: location.hostname, credentialId: b64(id).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') }).catch(() => 0); reglages.garder({ sansVerrou: 1 }); this.su = null; throw Error('prf'); }
    this.S = { v: 1, id, libres: [] }; const R = x.results?.first ? [x.results.first, x.results.second].filter(Boolean).map(r => new Uint8Array(r)) : await this.doigt(a, b); for (const [i, r] of R.entries()) this.S.libres.push(await this.forger([a, b][i], r)); await this.garder();
  },
  /** un geste de plus : deux serrures d'avance */
  async renfort() { const a = hasard(32), b = hasard(32), R = await this.doigt(a, b); for (const [i, r] of R.entries()) this.S.libres.push(await this.forger([a, b][i], r)); this.manque = false; await this.garder(); },

  /** Ferme les vraies voix d'une pièce, sans rien demander. Rend faux s'il ne reste plus de serrure. S'il est coupé en route, il reprend où il en était. */
  async fermer(i) {
    let c = await coffre.lire('kk/' + i); if (!await coffre.lire('k/' + i)) {
      const s = this.S.libres.shift(); if (!s) return false; const brut = hasard(32), b = await secret.fermer(s, { k: b64(brut) }); c = await crypto.subtle.importKey('raw', brut, 'AES-GCM', false, ['encrypt', 'decrypt']); brut.fill(0); await this.garder(); await coffre.fais('readwrite', m => { m.put(c, 'kk/' + i); return m.put({ s: { sel: s.sel, iv: s.iv, c: s.c }, b }, 'k/' + i); });
    } if (!c) return true; // déjà fermée
    await Ton.retenir(i).catch(x => console.warn('ton :', x)); const a = await coffre.sortir('a/' + i).catch(() => null); if (a?.v) { await coffre.garder('w/' + i, a.v); delete a.v; await coffre.garder('a/' + i, a); }
    for (const d of [`s/${i}/`, `l/${i}/`, 'v/' + i, 'w/' + i, 'm/' + i]) for (const k of await coffre.cles(d)) { if (!d.endsWith('/') && k !== d) continue; const b = await coffre.lire(k); if (!b || b.f) continue; const o = await desceller(coffre.cle, b, k); await coffre.ranger(k, { ...await sceller(c, o, k), f: 1 }); }
    await coffre.oter('kk/' + i); this.ouvertes.delete(i); return true;
  },
  /** peut-on lire les voix de cette pièce sans rien demander ? */
  async libre(i) { return !i || this.ouvertes.has(i) || !await coffre.lire('k/' + i) || !!await coffre.lire('kk/' + i); },
  /** la clé des voix : le geste est demandé une fois, puis elle reste ouverte tant qu'on est dans la pièce */
  async cle(i, doux) {
    if (this.ouvertes.has(i)) return this.ouvertes.get(i); const p = await coffre.lire('kk/' + i); if (p) return p; if (doux || Date.now() - this.refus < 1500) return null; if (this.attente) return this.attente;
    return this.attente = this.ouvrir(i).catch(x => { console.warn('voûte :', x.name, x.message); this.refus = Date.now(); mot(x.name === 'NotAllowedError' ? 'L’enregistrement reste verrouillé.' : 'Je n’ai pas pu déverrouiller l’enregistrement : cet appareil n’a plus sa clé.', 6000); return null; }).finally(() => { this.attente = null; });
  },
  async ouvrir(i) {
    const b = await coffre.lire('k/' + i); await this.lire(); const neuf = this.S.libres.length < 3 ? hasard(32) : null, [x, y] = await this.doigt(b.s.sel, neuf), priv = await crypto.subtle.importKey('pkcs8', await desceller(await this.cleDe(x), b.s, 'serrure'), EC, false, ['deriveKey']), o = await secret.ouvrir(priv, b.b), c = await crypto.subtle.importKey('raw', deB64(o.k), 'AES-GCM', false, ['encrypt', 'decrypt']);
    x.fill(0); this.ouvertes.set(i, c); if (y && neuf) { this.S.libres.push(await this.forger(neuf, y)); await this.garder(); } return c;
  },
  /** vrai si les voix sont ouvertes, quitte à demander le geste */
  async pret(i = P.id) { return P.demo || await this.libre(i) || !!await this.cle(i); },
  /** le temps d'une réécoute, qui peut durer et reprendre toute seule, la clé est prêtée au coffre */
  async preter(i) { if (!await coffre.lire('k/' + i)) return true; const c = await this.cle(i); if (!c) return false; await coffre.ranger('kk/' + i, c); return true; },
  /** lit une chose fermée ou non. Rien : elle n'existe pas ; null : elle reste fermée */
  async sortir(k, i, doux) { const b = await coffre.lire(k); if (!b) return; if (!b.f) return deballer(await desceller(coffre.cle, b, k)); const c = await this.cle(i, doux); return c ? deballer(await desceller(c, b, k)) : null; },
  /** range une chose qui vient des voix, fermée si la pièce l'est */
  async poser(k, i, v) { if (!await coffre.lire('k/' + i)) return coffre.garder(k, v); const c = await this.cle(i); if (!c) throw Error('fermée'); await coffre.ranger(k, { ...await sceller(c, emballer(v), k), f: 1 }); },
  refermer() { this.ouvertes.clear(); if (REC.bobine) REC.bobine.garde.clear(); },

  /** les pièces écrites dont les vraies voix ne sont pas encore fermées */
  async restent() { const F = []; for (const f of Bibli.L) if (f.etat === 'pret' && f.duree && !f.muet && !f.refaire && (!await coffre.lire('k/' + f.id) || await coffre.lire('kk/' + f.id)) && await coffre.lire('n/' + f.id)) F.push(f); return F; },
  /** ferme tout ce qui peut l'être, sauf la pièce qu'on est en train de lire */
  ranger() { return this.range ||= (async () => {
    if (!coffre.ouvert || !await this.lire()) return; this.montrer();
    for (const f of await this.restent()) { if (Plumes.f?.id === f.id || vueActuelle === 'livre' && P.id === f.id) continue; if (!await this.fermer(f.id)) { this.manque = true; break; } }
  })().catch(x => console.warn('voûte :', x)).finally(() => { this.range = null; this.montrer(); }); },
  /** sur l'accueil : un seul bouton, tant qu'il reste des voix ouvertes */
  async montrer() { const b = $('#b-voute'), n = coffre.ouvert && await this.peut() ? (await this.restent()).filter(f => !(vueActuelle === 'livre' && P.id === f.id)).length : 0; b.hidden = !n || this.range || !!this.S && !this.manque; if (n) b.lastChild.textContent = n > 1 ? `Protéger ${n} enregistrements avec ton empreinte` : 'Protéger l’enregistrement avec ton empreinte'; },
  async toucher() { if (!await this.lire()) return this.proposer(); try { await this.renfort(); await this.tout(); } catch (x) { console.warn(x); mot('Rien n’a changé. Tu pourras le refaire ici.'); } },
  /** autant de gestes qu'il faut : chacun ferme deux pièces */
  async tout() { mot('Je verrouille…', 600000); try { for (let k = 0; k < 40; k++) { await this.ranger(); if (!this.manque) break; await this.renfort(); } } catch (x) { this.manque = true; this.montrer(); throw x; } mot('C’est verrouillé. Pour réécouter l’enregistrement, il faudra ton empreinte.', 5000); },
  proposer(suite) {
    const d = el('p', { class: 'dit', role: 'status', hidden: true }), b = el('button', { class: 'principal', onclick: async () => { b.disabled = true; try { await this.creer(); fermer(); suite ? suite() : null; await this.tout(); } catch (x) { console.warn('voûte :', x.name, x.message); b.disabled = false; d.hidden = false; d.textContent = x.message === 'prf' ? 'Cet appareil ne sait pas verrouiller par empreinte. Tu peux toujours effacer l’enregistrement une fois la pièce écrite : menu ⋯ de la pièce.' : 'Rien n’a été verrouillé. Réessaie quand tu veux.'; if (x.message === 'prf') b.hidden = true; } } }, ic('cadenas', 22), 'Protéger');
    volet('Protéger tes enregistrements', [el('p', { class: 'dit' }, 'Comme une appli de banque : pour réécouter l’enregistrement d’origine, il faudra ton empreinte, ton visage ou le code de ton écran. Quelqu’un qui prend ton téléphone ne peut pas l’écouter.'), el('p', { class: 'dit' }, 'Si tu perds ce téléphone ou le remets à zéro, ces enregistrements sont perdus. Le texte, lui, reste.'), d, el('div', { class: 'pied' }, el('button', { class: 'puce', onclick: () => { fermer(); reglages.garder({ voutePlusTard: Date.now() }); suite?.(); } }, 'Plus tard'), b)]);
  },
  /** au moment d'enregistrer ou d'écrire : on propose la voûte une fois, ou on refait une serrure s'il n'en reste plus */
  async avant(suite) { if (!coffre.ouvert || !await this.peut()) return suite(); if (await this.lire()) { if (!this.S.libres.length) await this.renfort().catch(() => { this.manque = true; }); return suite(); } if (Date.now() - (reglages.lire().voutePlusTard || 0) < 7 * 864e5) return suite(); this.proposer(suite); },

  /** les vraies voix disparaissent ; le texte, les têtes et les voix de lecture restent */
  effacer(f) { demander('Effacer l’enregistrement ?', 'L’enregistrement disparaît de cet appareil, pour toujours. La pièce reste, avec ses voix de lecture. On ne pourra plus la réécouter ni la réanalyser.', 'Effacer', async () => { if (P.id === f.id) await ecrireMaintenant(); await Ton.retenir(f.id).catch(() => 0); for (const k of ['n/', 'v/', 'w/', 'm/', 'k/', 'kk/']) await coffre.oter(k + f.id); for (const k of ['s/', 'l/']) await coffre.oterTout(k + f.id + '/'); this.ouvertes.delete(f.id); const p = await coffre.sortir('p/' + f.id); if (p) { p.muet = true; delete p.voix; await coffre.garder('p/' + f.id, p); } if (P.id === f.id) { P.muet = true; delete P.voix; oublierSon(); } await Bibli.maj(f, { muet: 1 }); fermer(); vueActuelle === 'livre' ? misenpage() : Bibli.montrer(); mot('L’enregistrement est effacé.'); }, { grave: true }); },
};
/* une minute hors de l'appli : tout se referme */
{ let t0 = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) t0 = Date.now(); else if (t0 && Date.now() - t0 > 60000) { taire(); Voute.refermer(); } }); }

/* ── le ton de chaque phrase ────────────────────────────────
   Pour que la lecture garde le rythme et l'intonation des gens quand leurs voix sont fermées ou effacées, on retient d'avance comment chaque phrase a été dite :
   la mélodie, la force, et les sons de la langue débarrassés du timbre de la personne. De quoi guider un comédien ; pas de quoi refaire la voix. */
const Ton = {
  id: null, S: null,
  async retenir(i) {
    if (await coffre.lire('y/' + i)) return; const p = await coffre.sortir('p/' + i), s = await coffre.sortir('n/' + i); if (!p || !s) return; const Z = []; for (const l of p.l.filter(l => l.k === 'r' && l.o && !l.sec && !l.muet && !p.livrets?.[l.p] && l.b - l.a > .25).sort((a, b) => a.a - b.a)) { const a = Math.max(0, l.a - .04), b = Math.min(l.a + 28, l.b + .1), d = Z.at(-1); if (d && a < d[1] + .3 && b - d[0] < 28) d[1] = Math.max(d[1], b); else Z.push([a, b]); } if (!Z.length) return;
    const w = await ouvrirAtelier('ateliers/ton-atelier.js'), B = new Bobine(i, s.n, null, true), S = []; await signalPret; try { for (const [a, b] of Z) { const x = await B.lire(Math.round(a * SR), Math.round(b * SR)), r = await new Promise((ok, non) => { w.onmessage = e => ok(e.data.r); w.onerror = () => non(Error('ton')); w.postMessage({ x }, [x.buffer]); }); if (r) S.push({ a, ...r }); } } finally { w.terminate(); } await coffre.garder('y/' + i, S);
  },
  /** comment cette phrase a été dite, si on l'a retenu */
  async de(l) { if (this.id !== P.id) { this.id = P.id; this.S = coffre.sortir('y/' + P.id).catch(() => null); } const S = await this.S, a = Math.max(0, l.a - .04), b = Math.min(l.a + 28, l.b + .1), s = (S || (this.id = null))?.find(s => s.a <= a + .02 && s.a + s.n * .01 >= b - .12); return s ? { ...s, de: Math.max(0, Math.round((a - s.a) * 100)), a: Math.min(s.n, Math.round((b - s.a) * 100)) } : null; },
};
