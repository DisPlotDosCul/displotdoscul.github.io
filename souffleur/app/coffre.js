/* ── le coffre ──────────────────────────────────────────────
   Tout ce qui vient des gens (sons, textes, noms, portraits) est chiffré avant d'être rangé dans l'appareil : AES-GCM 256 bits.
   La clé est fabriquée ici, la première fois. Le navigateur la garde et ne la laisse sortir sous aucune forme : l'appli s'ouvre donc sans code,
   et les données copiées ailleurs ne se lisent pas. Ce qui protège l'appli elle-même, c'est le verrouillage du téléphone. */
const TOURS = 600000, utf = s => new TextEncoder().encode(s), hasard = n => crypto.getRandomValues(new Uint8Array(n));
const TABLEAUX = { Uint8Array, Int16Array, Float32Array, BigInt64Array };
/* un objet, avec ses tableaux de nombres, devient une suite d'octets (et retour) */
function emballer(v) {
  const M = []; let n = 0; const j = utf(JSON.stringify(v, (k, x) => { if (ArrayBuffer.isView(x)) { const t = x.constructor.name; if (!TABLEAUX[t]) throw Error('type ' + t); while (n % 8) n++; const o = { $t: t, o: n, n: x.length }; M.push([n, new Uint8Array(x.buffer, x.byteOffset, x.byteLength)]); n += x.byteLength; return o; } return x; }));
  const d = Math.ceil((4 + j.length) / 8) * 8, r = new Uint8Array(d + n); new DataView(r.buffer).setUint32(0, j.length, true); r.set(j, 4); for (const [o, b] of M) r.set(b, d + o); return r;
}
function deballer(r) { const b = r.buffer, n = new DataView(b).getUint32(0, true), d = Math.ceil((4 + n) / 8) * 8; return JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n)), (k, x) => x && x.$t ? new TABLEAUX[x.$t](b.slice(d + x.o, d + x.o + x.n * TABLEAUX[x.$t].BYTES_PER_ELEMENT)) : x); }
async function cleDuCode(code, sel, tours = TOURS) { const m = await crypto.subtle.importKey('raw', utf(code.normalize('NFKC')), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: tours }, m, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
const sceller = async (cle, octets, nom) => { const iv = hasard(12); return { iv, c: new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf(nom) }, cle, octets)) }; };
const desceller = async (cle, b, nom) => new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.iv, additionalData: utf(nom) }, cle, b.c));

const coffre = {
  db: null, cle: null,
  base() { return this.db ||= new Promise((r, j) => { const q = indexedDB.open('souffleur', 1); q.onupgradeneeded = () => q.result.createObjectStore('k'); q.onsuccess = () => r(q.result); q.onerror = () => j(q.error); }); },
  async fais(mode, f) { const d = await this.base(); return new Promise((r, j) => { const t = d.transaction('k', mode), q = f(t.objectStore('k')); t.oncomplete = () => r(q?.result); t.onerror = t.onabort = () => j(t.error || Error('coffre')); }); },
  lire(k) { return this.fais('readonly', s => s.get(k)); },
  ranger(k, v) { return this.fais('readwrite', s => s.put(v, k)); },
  oter(k) { return this.fais('readwrite', s => s.delete(k)); },
  oterTout(debut) { return this.fais('readwrite', s => s.delete(IDBKeyRange.bound(debut, debut + '\uffff'))); },
  cles(debut) { return this.fais('readonly', s => s.getAllKeys(IDBKeyRange.bound(debut, debut + '\uffff'))); },
  /** ouvre sans rien demander. Rend faux s'il reste un coffre d'avant, fermé par un code : il faudra ce code une dernière fois */
  async preparer() {
    let k = await this.lire('clef'); if (!k) { if (await this.lire('serrure')) return false; const c = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); await this.fais('readwrite', s => s.add(c, 'clef')).catch(() => 0); k = await this.lire('clef'); }
    this.cle = k; navigator.storage?.persist?.().catch(() => 0); return true;
  },
  /** le coffre d'avant s'ouvre avec son code, puis n'en demande plus jamais */
  async liberer(code) { const s = await this.lire('serrure'); let b; try { b = await desceller(await cleDuCode(code, s.sel, s.tours), s, 'serrure'); } catch { return false; } await this.ranger('clef', await crypto.subtle.importKey('raw', b, 'AES-GCM', false, ['encrypt', 'decrypt'])); b.fill(0); await this.oter('serrure'); return this.preparer(); },
  get ouvert() { return !!this.cle; },
  async garder(k, v, cle = this.cle) { if (!cle) throw Error('coffre fermé'); await this.ranger(k, await sceller(cle, emballer(v), k)); },
  async sortir(k, cle = this.cle) { const b = await this.lire(k); return b && cle ? deballer(await desceller(cle, b, k)) : undefined; },
  /** tout disparaît : les pièces, les sons, les portraits et la clé */
  async detruire() { this.cle = null; await this.fais('readwrite', s => s.clear()); await this.preparer(); },
};

/* ── ce qu'une personne garde pour elle : seule la réponse à sa question secrète l'ouvre ── */
const EC = { name: 'ECDH', namedCurve: 'P-256' }, b64 = b => { const u = new Uint8Array(b); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); }, deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
/** « Médor », « medor » et « MÉDOR ! » sont la même réponse */
const reponseNue = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const secret = {
  /** Fabrique une paire de clés ; la clé privée est enfermée avec la réponse. Une réponse est plus facile à deviner qu'un code : chaque essai coûte trois fois plus de calcul. */
  async creer(reponse, q) { const p = await crypto.subtle.generateKey(EC, true, ['deriveKey']), sel = hasard(16), tours = TOURS * 3, s = await sceller(await cleDuCode(reponseNue(reponse), sel, tours), new Uint8Array(await crypto.subtle.exportKey('pkcs8', p.privateKey)), 'moi'); return { q, pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)), sel: b64(sel), tours, iv: b64(s.iv), c: b64(s.c) }; },
  async commune(priv, pub) { return crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); },
  /** ferme un objet pour cette personne : même l'appareil qui l'écrit ne peut plus le relire */
  async fermer(cles, objet) { const e = await crypto.subtle.generateKey(EC, true, ['deriveKey']), k = await this.commune(e.privateKey, await crypto.subtle.importKey('raw', deB64(cles.pub), EC, false, [])), s = await sceller(k, utf(JSON.stringify(objet)), 'livret'); return { e: b64(await crypto.subtle.exportKey('raw', e.publicKey)), iv: b64(s.iv), c: b64(s.c) }; },
  /** les livrets d'avant n'ont pas de question (q) : ils s'ouvrent toujours avec leur code */
  async clePrivee(cles, reponse) { try { return await crypto.subtle.importKey('pkcs8', await desceller(await cleDuCode(cles.q ? reponseNue(reponse) : reponse, deB64(cles.sel), cles.tours), { iv: deB64(cles.iv), c: deB64(cles.c) }, 'moi'), EC, false, ['deriveKey']); } catch { return null; } },
  async ouvrir(priv, b) { const k = await this.commune(priv, await crypto.subtle.importKey('raw', deB64(b.e), EC, false, [])); return JSON.parse(new TextDecoder().decode(await desceller(k, { iv: deB64(b.iv), c: deB64(b.c) }, 'livret'))); },
};
