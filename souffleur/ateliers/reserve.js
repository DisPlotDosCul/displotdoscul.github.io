// La réserve : les modèles libres téléchargés une fois, vérifiés morceau par morceau, puis gardés sur l'appareil.
// Rien n'est envoyé : ce sont de simples téléchargements, sans identifiant ni information sur l'utilisateur.
import { CATALOGUE, MORCEAU, SOURCE } from './catalogue.js';
const dossier = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('souffleur-modeles', { create: true });
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=+$/, '');
const taille = async (d, f) => { try { return (await (await d.getFileHandle(f.n)).getFile()).size; } catch { return 0; } };
export const poids = g => CATALOGUE[g].reduce((s, f) => s + f.t, 0);
export async function presents() { const d = await dossier(), o = {}; for (const g in CATALOGUE) { o[g] = true; for (const f of CATALOGUE[g]) if (await taille(d, f) !== f.t) { o[g] = false; break; } } return o; }
export async function ouvrir(n) { return (await (await dossier()).getFileHandle(n)).getFile(); }
export async function octets(n) { return new Uint8Array(await (await ouvrir(n)).arrayBuffer()); }
export async function json(n) { return JSON.parse(await (await ouvrir(n)).text()); }
export async function ecrire(n, b) { const h = await (await (await dossier()).getFileHandle(n, { create: true })).createSyncAccessHandle(); try { h.truncate(0); h.write(b, { at: 0 }); h.flush(); } finally { h.close(); } }
export async function oublier(g) { const d = await dossier(); for (const f of CATALOGUE[g]) await d.removeEntry(f.n).catch(() => 0); }
/** télécharge ce qui manque, en reprenant là où on s'était arrêté */
export async function installer(groupes, sur, signal) {
  const d = await dossier(), F = groupes.flatMap(g => CATALOGUE[g]), total = F.reduce((s, f) => s + f.t, 0); let fait = 0;
  for (const f of F) {
    let la = Math.min(f.t, await taille(d, f)); if (la !== f.t) la -= la % MORCEAU; if (la === f.t) { fait += f.t; sur(fait / total); continue; }
    const h = await (await d.getFileHandle(f.n, { create: true })).createSyncAccessHandle(); let essais = 0;
    try {
      h.truncate(la);
      while (la < f.t) {
        try {
          const r = await fetch(SOURCE + f.u, { headers: la ? { Range: `bytes=${la}-` } : {}, credentials: 'omit', referrerPolicy: 'no-referrer', signal }); if (!r.ok) throw Error('refus ' + r.status);
          let saut = la && r.status !== 206 ? la : 0; const lec = r.body.getReader(), b = new Uint8Array(MORCEAU); let n = 0;
          for (;;) {
            const { done, value } = await lec.read(); if (done) break; let v = value; if (saut) { const s = Math.min(saut, v.length); saut -= s; v = v.subarray(s); }
            while (v.length) {
              const but = Math.min(MORCEAU, f.t - la), k = Math.min(but - n, v.length); if (k <= 0) throw Error('trop long'); b.set(v.subarray(0, k), n); n += k; v = v.subarray(k); sur((fait + la + n) / total);
              if (n === but) { if (b64(await crypto.subtle.digest('SHA-256', b.subarray(0, n))) !== f.h[la / MORCEAU]) throw Error('morceau abîmé'); h.write(b.subarray(0, n), { at: la }); h.flush(); la += n; n = 0; essais = 0; if (la === f.t) break; }
            }
          }
          if (la < f.t) throw Error('coupure');
        } catch (e) { if (signal?.aborted) throw e; if (e.name === 'QuotaExceededError') throw Error('place'); if (++essais > 6) throw Error(e.message === 'morceau abîmé' ? 'abime' : 'reseau'); await new Promise(r => setTimeout(r, 800 * essais)); }
      }
      h.flush();
    } finally { h.close(); }
    fait += f.t;
  }
}
