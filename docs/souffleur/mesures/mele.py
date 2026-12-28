# Une soirée avec une télé ou une chanson en fond, fabriquée à partir de dialogues publics.
# python3 mele.py <dialogues .wav et .rttm> <télé : émissions .wav et .rttm, ou chansons .mp3> <sortie>
# Le fond passe par un haut-parleur et une pièce qui résonne, 6 ou 12 décibels sous les voix. Dans le .rttm de sortie, ses voix s'appellent « fond:… ».
# Essais de décembre 2026 : dialogues SimSamu, émissions VoxConverse, chansons FMA (domaine public ou CC BY : 20094, 83514, 142249, 107590, 107597, 107470, 10550, 115553), à partir de la trentième seconde.
import numpy as np, glob, os, subprocess, sys, scipy.signal as sg, soundfile as sf
D, F, S = sys.argv[1:4]; os.makedirs(S, exist_ok=True); rng = np.random.default_rng(8); SR = 16000; MAX = 150
def lire(f, ss=0): return np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-ss', str(ss), '-t', str(MAX), '-i', f, '-ac', '1', '-ar', '16000', '-f', 'f32le', '-'], capture_output=True).stdout, '<f4').copy()
def dit(f): return [(float(c[3]), float(c[3]) + float(c[4]), c[7]) for c in (l.split() for l in open(f) if l.strip())] if os.path.exists(f) else []
def piece(rt, wet):
    n = int(rt * SR); h = rng.standard_normal(n) * np.exp(-6.9 * np.arange(n) / n); b, a = sg.butter(2, [200 / 8000, 6000 / 8000], 'band'); h = sg.lfilter(b, a, h); h /= np.sqrt((h ** 2).sum()); h = h * wet; h[0] += 1; return h
hp = sg.butter(2, [140 / 8000, 7000 / 8000], 'band'); fonds = sorted(glob.glob(F + '/*.wav') + glob.glob(F + '/*.mp3'))
for i, f in enumerate(sorted(glob.glob(D + '/*.wav'))):
    n = os.path.basename(f)[:-4]; g = fonds[i % len(fonds)]; x = lire(f); L = len(x); V = [v for v in dit(f[:-4] + '.rttm') if v[0] < L / SR]; W = [v for v in dit(g[:-4] + '.rttm') if v[0] < L / SR]
    par = np.zeros(L, bool)
    for a, b, _ in V: par[int(a * SR):int(b * SR)] = True
    y = sg.fftconvolve(x, piece(.3, .5))[:L]; niv = np.sqrt((y[par] ** 2).mean()); z = lire(g, 0 if W else 30); z = np.resize(z, L) if len(z) < L else z[:L]
    z = sg.fftconvolve(np.tanh(sg.lfilter(*hp, z) * 3) / 3, piece(.45, 1.1))[:L]; act = np.abs(z) > 1e-3; z *= niv * 10 ** (-(6 if i % 2 else 12) / 20) / np.sqrt((z[act] ** 2).mean()); w = y + z
    sf.write(f'{S}/{n}.wav', w * .7 / np.abs(w).max(), SR); open(f'{S}/{n}.rttm', 'w').write(''.join(f'SPEAKER x 1 {a} {b - a} <NA> <NA> {q}\n' for a, b, q in V) + ''.join(f'SPEAKER x 1 {a} {b - a} <NA> <NA> fond:{q}\n' for a, b, q in W))
