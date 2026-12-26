/* ── est-ce que quelqu'un parle ? ───────────────────────────
   Chaque téléphone règle son micro à sa façon : le même mot peut arriver cent fois plus faible d'un appareil à l'autre.
   Rien n'est donc comparé à un niveau fixe. On retient le bruit de la pièce, et une voix, c'est ce qui en dépasse nettement. */
class Veilleur {
  constructor() { this.creux = []; this.env = [-120, -120, -120]; this.syl = 0; this.parle = 0; this.tait = 0; this.mort = 0; this.temps = 0; this.force = 0; this.voix = false; this.haut = -120; this.sommet = -120; this.vallee = -120; this.monte = true; this.hp = 0; this.av = 0; }
  /** une phrase nouvelle : on oublie ce qui a été dit, pas le bruit de la pièce */
  phrase() { this.syl = this.parle = this.tait = 0; this.voix = false; }
  get bruit() { const t = this.creux.filter(d => d > -95); if (t.length < 5) return -80; t.sort((a, b) => a - b); return t[Math.floor(t.length * .1)]; }
  /** de combien la voix dépasse le bruit, en décibels */
  get marge() { return this.haut - this.bruit; }
  /** 100 ms de son */
  bloc(x) {
    const N = 320, b = this.bruit; let vus = 0, fort = -120, nul = true;
    for (let i = 0; i + N <= x.length; i += N) {
      let s = 0; for (let j = i; j < i + N; j++) { const v = x[j]; if (v) nul = false; this.hp = .955 * (this.hp + v - this.av); this.av = v; s += this.hp * this.hp; } /* sans les grondements : table, vent, moteur */
      const d = 10 * Math.log10(s / N + 1e-12); this.creux.push(d); if (this.creux.length > 400) this.creux.shift(); this.env.push(d); this.env.shift(); const e = (this.env[0] + this.env[1] * 2 + this.env[2]) / 4; if (d > fort) fort = d; if (d > b + 9) vus++;
      if (this.monte) { if (e > this.sommet) this.sommet = e; else if (e < this.sommet - 2.2) { if (this.sommet > b + 10 && this.sommet > this.haut - 22) this.syl++; this.monte = false; this.vallee = e; } } else if (e < this.vallee) this.vallee = e; else if (e > this.vallee + 2.2) { this.monte = true; this.sommet = e; } /* chaque bosse du son est une syllabe */
    }
    this.temps += .1; this.mort = nul ? this.mort + .1 : 0; const on = vus >= 2; if (on) { this.parle += vus * .02; this.tait = 0; this.haut = Math.max(fort, this.haut < -110 ? fort : this.haut - .15); } else this.tait += .1;
    this.voix = on; this.force += (clamp((fort - b - 5) / 26, 0, 1) - this.force) * .6; return on;
  }
}
/** combien de syllabes on entend dans un mot */
const syllabes = m => Math.max(1, (m.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '').replace(/(?<=..)(es|e|ent)$/, '').match(/[aeiouy]+/g) || []).length);

/** l'onde : plate et pâle quand il n'y a que le bruit de la pièce, vivante dès qu'une voix passe */
function onde(couleur) {
  const c = el('canvas', { class: 'onde-voix', role: 'img', 'aria-label': 'Ce que le micro entend' }), g = c.getContext('2d'); let but = 0, a = 0, t0 = 0, tour = 0, phase = 0;
  const dessiner = t => {
    if (!c.isConnected) { if (t0 && t - t0 > 1500) return; } else t0 = t; const r = Math.min(2, devicePixelRatio || 1), L = c.clientWidth * r, H = c.clientHeight * r; if (L && (c.width !== Math.round(L) || c.height !== Math.round(H))) { c.width = Math.round(L); c.height = Math.round(H); }
    a += (but - a) * .22; phase += calme ? 0 : .05 + a * .16; g.clearRect(0, 0, c.width, c.height); const s = getComputedStyle(c), vif = a > .1; g.lineWidth = 3 * r; g.lineCap = 'round'; g.strokeStyle = s.color;
    for (const [k, h, v] of vif ? [[1, 1, 1], [1.7, .6, -1.3], [2.6, .34, 1.9]] : [[1, .5, 1]]) { g.globalAlpha = !vif ? .35 : k === 1 ? 1 : k < 2 ? .5 : .28; g.beginPath(); for (let x = 0; x <= c.width; x += 4 * r) { const u = x / c.width, y = c.height / 2 + Math.sin(u * 13 * k + phase * v * 2) * Math.sin(Math.PI * u) ** 2 * (a * .46 * h + .012) * c.height; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    g.globalAlpha = 1; tour = requestAnimationFrame(dessiner);
  };
  if (couleur) c.style.color = couleur; t0 = performance.now(); tour = requestAnimationFrame(dessiner); c.niveau = v => { but = v; }; return c;
}
/** la phrase à dire : chaque mot se colore quand il a été entendu */
function phraseAJauge(texte, lg) {
  const M = texte.split(/\s+/).map(m => ({ m, n: syllabes(m) })), tot = M.reduce((s, x) => s + x.n, 0), p = el('p', { class: 'grande-phrase jauge', lang: lg }, el('span', {}, M.flatMap((x, i) => [i ? ' ' : '', x.e = el('b', {}, x.m)])));
  p.total = tot; p.avancer = part => { let r = part * tot; for (const x of M) { x.e.style.setProperty('--p', clamp(r / x.n, 0, 1).toFixed(2)); r -= x.n; } }; p.avancer(0); return p;
}
