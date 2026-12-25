/* ── ouvrir un très long enregistrement ─────────────────────
   Une heure de son décodée d'un coup ferait tomber un téléphone. Les fichiers MP3, M4A et WAV sont lus par tranches d'une minute et demie ;
   les autres formats, plus rares, passent d'un bloc. */
const Tranches = {
  async tete(f, a, n) { return new DataView(await f.slice(a, a + n).arrayBuffer()); },
  /** rend, une par une, les tranches de son à 16 kHz et la part du fichier déjà lue ; de : combien de tranches sont déjà rangées */
  async *lire(f, de = 0, voie) {
    this.voie = new Voie(voie);
    const t = new Uint8Array(await f.slice(0, 16).arrayBuffer()), s = String.fromCharCode(...t); let v = null;
    if (s.startsWith('ID3') || t[0] === 0xff && (t[1] & 0xe6) === 0xe2) v = this.mp3(f, de); else if (s.slice(4, 8) === 'ftyp') v = this.mp4(f, de); else if (s.startsWith('RIFF') && s.slice(8, 12) === 'WAVE') v = this.wav(f, de);
    if (v) { let n = de; try { for await (const x of v) { n++; yield x; } if (n) return; } catch (e) { if (n) throw e; console.warn('lecture d’un bloc :', e.message); } }
    if (de) return; this.voie = new Voie(); yield { x: await decoder(await f.arrayBuffer(), this.voie), p: 1 };
  },
  /** décode une suite d'images audio complètes ; les premières servent d'élan et sont ôtées */
  async rendre(octets, attendu, elan) { const x = await decoder(octets, this.voie), manque = attendu - x.length; return x.subarray(Math.max(0, Math.round(elan - (Math.abs(manque) < 3000 ? manque : 0)))); },
  async *mp3(f, de) {
    const D1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], D2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160], F1 = [44100, 48000, 32000], ELAN = 12; let o = 0; const id = new Uint8Array(await f.slice(0, 10).arrayBuffer()); if (id[0] === 0x49) o = 10 + ((id[6] & 127) << 21 | (id[7] & 127) << 14 | (id[8] & 127) << 7 | id[9] & 127);
    let G = [], sr = 0, spf = 1152, perdu = 0, B = new Uint8Array(0), b0 = o; let fait = 0; const vider = async () => { const a = G[0][0], z = G[G.length - 1], e = G.elan || 0; const x = fait++ < de ? null : await this.rendre(await f.slice(a, z[0] + z[1]).arrayBuffer(), G.length * spf * SR / sr, e * spf * SR / sr); const N = G.slice(-ELAN); N.elan = N.length; G = N; return { x, p: Math.min(1, z[0] / f.size) }; };
    while (o + 4 < f.size) {
      if (o + 4 > b0 + B.length) { b0 = o; B = new Uint8Array(await f.slice(o, o + 4194304).arrayBuffer()); } const i = o - b0, h = B[i + 1], v = h >> 3 & 3, br = B[i + 2] >> 4, fr2 = B[i + 2] >> 2 & 3;
      if (B[i] !== 0xff || (h & 0xe0) !== 0xe0 || (h >> 1 & 3) !== 1 || v === 1 || !br || br === 15 || fr2 === 3) { o++; if (++perdu > 2e6) throw Error('mp3 illisible'); continue; }
      const s = F1[fr2] / (v === 3 ? 1 : v === 2 ? 2 : 4), n = Math.floor((v === 3 ? 144 : 72) * (v === 3 ? D1 : D2)[br] * 1000 / s) + (B[i + 2] >> 1 & 1); if (sr && s !== sr) { o++; perdu++; continue; } sr = s; spf = v === 3 ? 1152 : 576; perdu = 0; if (o + n > f.size) break; G.push([o, n]); o += n;
      if ((G.length - (G.elan || 0)) * spf / sr >= 90) { const r = await vider(); if (r.x) yield r; }
    } if (G.length > (G.elan || 0)) { const r = await vider(); if (r.x) yield r; }
  },
  async *mp4(f, de) {
    const nom = (d, i) => String.fromCharCode(d.getUint8(i), d.getUint8(i + 1), d.getUint8(i + 2), d.getUint8(i + 3)); let o = 0, moov = null; while (o + 8 < f.size && !moov) { const d = await this.tete(f, o, 16); let n = d.getUint32(0); const t = nom(d, 4), h = n === 1 ? 16 : 8; if (n === 1) n = Number(d.getBigUint64(8)); if (!n) n = f.size - o; if (t === 'moov') moov = await this.tete(f, o + h, n - h); o += n; } if (!moov) throw Error('mp4 sans sommaire');
    const boites = function* (a, z) { while (a + 8 <= z) { const n = moov.getUint32(a) || z - a; yield [nom(moov, a + 4), a + 8, a + n]; a += Math.max(8, n); } }, trouve = (a, z, ...C) => { for (const [t, x, y] of boites(a, z)) if (t === C[0]) { const r = C.length > 1 ? trouve(x, y, ...C.slice(1)) : [x, y]; if (r) return r; } return null; };
    for (const [t, a, z] of boites(0, moov.byteLength)) {
      if (t !== 'trak') continue; const st = trouve(a, z, 'mdia', 'minf', 'stbl'); if (!st) continue; const sd = trouve(...st, 'stsd'); if (nom(moov, sd[0] + 12) !== 'mp4a') continue; let k = -1; for (let i = sd[0]; i < sd[1] - 4; i++) if (nom(moov, i) === 'esds') { k = i; break; } if (k < 0) throw Error('aac sans réglages');
      let i = k + 8; const lon = () => { let n = 0, b; do { b = moov.getUint8(i++); n = n << 7 | b & 127; } while (b & 128); return n; }; if (moov.getUint8(i++) !== 3) throw Error('esds'); lon(); i += 3; if (moov.getUint8(i++) !== 4) throw Error('esds'); lon(); i += 13; if (moov.getUint8(i++) !== 5) throw Error('esds'); lon(); const c = moov.getUint16(i), obj = c >> 11, fi = c >> 7 & 15, ch = c >> 3 & 15; if (fi === 15 || !ch || ch > 2) throw Error('aac rare'); const sr = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350][fi];
      const [sz] = trouve(...st, 'stsz'), n = moov.getUint32(sz + 8), fixe = moov.getUint32(sz + 4), taille = i => fixe || moov.getUint32(sz + 12 + 4 * i), [sc] = trouve(...st, 'stsc'), nc = moov.getUint32(sc + 4), so = trouve(...st, 'stco'), co = so || trouve(...st, 'co64'), no = moov.getUint32(co[0] + 4), ici = i => so ? moov.getUint32(co[0] + 8 + 4 * i) : Number(moov.getBigUint64(co[0] + 8 + 8 * i)), O = new Float64Array(n); let e = 0, q = 0;
      for (let c = 0; c < no && e < n; c++) { while (q + 1 < nc && moov.getUint32(sc + 8 + 12 * (q + 1)) <= c + 1) q++; let p = ici(c); for (let s = moov.getUint32(sc + 12 + 12 * q); s > 0 && e < n; s--) { O[e] = p; p += taille(e++); } }
      const PAS = Math.round(90 * sr / 1024), ELAN = 4; for (let d = de * PAS; d < e; d += PAS) { const a0 = Math.max(0, d - ELAN), z0 = Math.min(e, d + PAS); let mn = Infinity, mx = 0, tot = 0; for (let j = a0; j < z0; j++) { mn = Math.min(mn, O[j]); mx = Math.max(mx, O[j] + taille(j)); tot += taille(j) + 7; } const src = new Uint8Array(await f.slice(mn, mx).arrayBuffer()), r = new Uint8Array(tot); let w = 0; for (let j = a0; j < z0; j++) { const m = taille(j), L = m + 7; r.set([0xff, 0xf1, Math.min(3, Math.max(0, (obj > 4 ? 2 : obj) - 1)) << 6 | fi << 2 | ch >> 2, (ch & 3) << 6 | L >> 11, L >> 3 & 255, (L & 7) << 5 | 31, 0xfc], w); r.set(src.subarray(O[j] - mn, O[j] - mn + m), w + 7); w += L; } yield { x: await this.rendre(r.buffer, (z0 - a0) * 1024 * SR / sr, (d - a0) * 1024 * SR / sr), p: z0 / e }; } return;
    } throw Error('pas de piste aac');
  },
  async *wav(f, de) {
    let o = 12, F2 = null; while (o + 8 < f.size) { const d = await this.tete(f, o, 32), t = String.fromCharCode(d.getUint8(0), d.getUint8(1), d.getUint8(2), d.getUint8(3)), n = d.getUint32(4, true); if (t === 'fmt ') F2 = { f: d.getUint16(8, true), c: d.getUint16(10, true), sr: d.getUint32(12, true), b: d.getUint16(20, true), bits: d.getUint16(22, true) }; else if (t === 'data') { if (!F2 || ![1, 3, 65534].includes(F2.f)) throw Error('wav rare'); const a = o + 8, z = Math.min(f.size, a + (n && n !== 0xffffffff ? n : f.size)), pas = Math.round(90 * F2.sr) * F2.b, h = new Uint8Array(await f.slice(0, a).arrayBuffer()); for (let p = a + de * pas; p < z; p += pas) { const c = f.slice(p, Math.min(z, p + pas)), H3 = h.slice(); new DataView(H3.buffer).setUint32(4, h.length - 8 + c.size, true); new DataView(H3.buffer).setUint32(o + 4, c.size, true); yield { x: await decoder(await new Blob([H3, await c.arrayBuffer()]).arrayBuffer(), this.voie), p: Math.min(1, (p + pas - a) / (z - a)) }; } return; } o += 8 + n + (n & 1); } throw Error('wav sans son');
  },
};
