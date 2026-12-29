// La réserve : les modèles libres téléchargés une fois, vérifiés morceau par morceau, puis gardés sur l'appareil.
// Rien n'est envoyé : ce sont de simples téléchargements, sans identifiant ni information sur l'utilisateur.
import { CATALOGUE, CONVERTIS, MORCEAU, SOURCE } from './catalogue.js';
import { convertir } from './entiers.js';
const dossier = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('souffleur-modeles', { create: true });
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/=+$/, '');
const taille = async (d, f) => { try { return (await (await d.getFileHandle(f.n)).getFile()).size; } catch { return 0; } };
/** combien d'octets de ce fichier sont là ; un fichier déjà relu en 8 bits compte comme présent */
const dejaLa = async (d, f) => { const t = await taille(d, f), c = CONVERTIS[f.n]; return t !== f.t && c && await taille(d, { n: c[0] + '.bin' }) === c[1] ? f.t : t; };
export const poids = g => CATALOGUE[g].reduce((s, f) => s + f.t, 0);
export async function presents() { const d = await dossier(), o = {}; for (const g in CATALOGUE) { o[g] = true; for (const f of CATALOGUE[g]) if (await dejaLa(d, f) !== f.t) { o[g] = false; break; } } return o; }
/** la vraie place prise, groupe par groupe : les originaux, ou leur version relue en 8 bits */
export async function occupe() { const d = await dossier(), o = {}; for (const g in CATALOGUE) { o[g] = 0; for (const f of CATALOGUE[g]) o[g] += await taille(d, f) + (CONVERTIS[f.n] ? await taille(d, { n: CONVERTIS[f.n][0] + '.bin' }) : 0); } return o; }
export async function ouvrir(n) { return (await (await dossier()).getFileHandle(n)).getFile(); }
export async function octets(n) { return new Uint8Array(await (await ouvrir(n)).arrayBuffer()); }
export async function json(n) { return JSON.parse(await (await ouvrir(n)).text()); }
export async function ecrire(n, b) { const h = await (await (await dossier()).getFileHandle(n, { create: true })).createSyncAccessHandle(); try { h.truncate(0); h.write(b, { at: 0 }); h.flush(); } finally { h.close(); } }
export async function oublier(g) { const d = await dossier(); for (const f of CATALOGUE[g]) { await d.removeEntry(f.n).catch(() => 0); if (CONVERTIS[f.n]) await d.removeEntry(CONVERTIS[f.n][0] + '.bin').catch(() => 0); } }
export async function oter(n) { await (await dossier()).removeEntry(n).catch(() => 0); }
/** oublie un original dont la version relue en 8 bits est là */
export async function jeter(n) { const d = await dossier(), c = CONVERTIS[n]; if (await taille(d, { n: c[0] + '.bin' }) === c[1]) await d.removeEntry(n).catch(() => 0); }
/** Les poids relus en 8 bits : fabriqués une fois sur l'appareil, puis gardés à la place des originaux (sauf garder : la carte graphique s'en sert encore).
    S'il n'y a pas la place de les ranger, ils restent en mémoire le temps de l'écriture. */
export async function alleger(plan, sur, garder) {
  const d = await dossier(), jeter = () => garder ? 0 : d.removeEntry(plan.source).catch(() => 0); if (await taille(d, { n: plan.nom }) === plan.octets) { await jeter(); return octets(plan.nom); }
  const q = await (await d.getFileHandle(plan.source)).createSyncAccessHandle(), lire = (o, n) => { const b = new Uint8Array(n); if (q.read(b, { at: o }) !== n) throw Error('abime'); return b; };
  try {
    let h; try { h = await (await d.getFileHandle(plan.nom, { create: true })).createSyncAccessHandle(); h.truncate(0); convertir(plan, lire, (o, b) => { if (h.write(b, { at: o }) !== b.length) throw new DOMException('', 'QuotaExceededError'); }, sur); h.truncate(plan.octets); h.flush(); h.close(); }
    catch (x) { h?.close(); await d.removeEntry(plan.nom).catch(() => 0); if (x.name !== 'QuotaExceededError') throw x; const R = new Uint8Array(plan.octets); convertir(plan, lire, (o, b) => R.set(b, o), sur); return R; }
  } finally { q.close(); } await jeter(); return octets(plan.nom);
}
/** la grande oreille : deux moitiés dont les poids se partagent les mêmes fichiers ; les originaux ne partent qu'une fois les deux relues */
export async function allegerEnsemble(plans, sur) {
  const d = await dossier(), F = []; for (const p of plans) if (await taille(d, { n: p.nom }) !== p.octets) F.push(p);
  if (F.length) { const [a, b] = plans[0].source, Q = [await (await d.getFileHandle(a)).createSyncAccessHandle(), await (await d.getFileHandle(b)).createSyncAccessHandle()], coupe = plans[0].coupe, lire = (o, n) => { const x = new Uint8Array(n), k = o < coupe ? 0 : 1; if (Q[k].read(x, { at: o - k * coupe }) !== n) throw Error('abime'); return x; };
    try { for (const [i, p] of F.entries()) { const h = await (await d.getFileHandle(p.nom, { create: true })).createSyncAccessHandle(); try { h.truncate(0); convertir(p, lire, (o, x) => { if (h.write(x, { at: o }) !== x.length) throw Error('place'); }, v => sur?.((i + v) / F.length)); h.truncate(p.octets); h.flush(); } catch (x) { h.truncate(0); throw x.name === 'QuotaExceededError' ? Error('place') : x; } finally { h.close(); } } } finally { for (const q of Q) q.close(); } }
  for (const n of plans[0].source) await d.removeEntry(n).catch(() => 0);
}
/** télécharge ce qui manque, en reprenant là où on s'était arrêté */
export async function installer(groupes, sur, signal) {
  const d = await dossier(), F = groupes.flatMap(g => CATALOGUE[g]), total = F.reduce((s, f) => s + f.t, 0); let fait = 0;
  for (const f of F) {
    let la = Math.min(f.t, await dejaLa(d, f)); if (la !== f.t) la -= la % MORCEAU; if (la === f.t) { fait += f.t; sur(fait / total); continue; }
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
