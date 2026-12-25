// Prend le son du micro tel quel et le ramène à 16 kHz, une seule voie.
registerProcessor('micro', class extends AudioWorkletProcessor {
  constructor() { super(); this.r = sampleRate / 16000; this.t = new Float32Array(1600); this.n = 0; this.pos = 0; this.q = new Float32Array(0); const c = 16000 * .46 / sampleRate, N = this.r > 1.01 ? 63 : 1; this.f = Float32Array.from({ length: N }, (_, i) => { const k = i - (N - 1) / 2; return N === 1 ? 1 : (k ? Math.sin(2 * Math.PI * c * k) / (Math.PI * k) : 2 * c) * (.54 - .46 * Math.cos(2 * Math.PI * i / (N - 1))); }); }
  process([e]) {
    const L = e.length; if (!L) return true; const m = e[0].length, x = new Float32Array(this.q.length + m); x.set(this.q); for (let i = 0; i < m; i++) { let s = 0; for (let c = 0; c < L; c++) s += e[c][i]; x[this.q.length + i] = s / L; }
    const F = this.f.length; while (Math.ceil(this.pos) + F < x.length) { const i = Math.floor(this.pos), g = this.pos - i; let a = 0, b = 0; for (let k = 0; k < F; k++) { a += x[i + k] * this.f[k]; b += x[i + k + 1] * this.f[k]; } this.t[this.n++] = a + (b - a) * g; this.pos += this.r; if (this.n === 1600) { const o = this.t; this.port.postMessage(o, [o.buffer]); this.t = new Float32Array(1600); this.n = 0; } }
    const j = Math.max(0, Math.floor(this.pos)); this.q = x.slice(j); this.pos -= j; return true;
  }
});
