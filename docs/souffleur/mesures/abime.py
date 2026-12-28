# Abîme des dialogues publics comme le ferait une vraie soirée : voix jouées, distance, objet devant le micro, bruit.
# python3 abime.py <dossier des .wav et .rttm> <dossier de sortie>
import numpy as np, glob, os, subprocess, sys, shutil, scipy.signal as sg, soundfile as sf
rng=np.random.default_rng(5); SR=16000
def hauteur(x,k):
    if k==1: return x
    p=subprocess.run(['ffmpeg','-loglevel','error','-f','f32le','-ar','16000','-ac','1','-i','-','-af',f'asetrate={int(16000*k)},aresample=16000,atempo={1/k:.5f}','-f','f32le','-'],input=x.astype('<f4').tobytes(),capture_output=True).stdout
    y=np.frombuffer(p,'<f4'); r=np.zeros_like(x); n=min(len(x),len(y)); r[:n]=y[:n]; return r
rir=rng.standard_normal(int(.45*SR))*np.exp(-np.arange(int(.45*SR))/SR*14); rir/=np.sqrt((rir**2).sum()); rir=np.concatenate([[.55],np.zeros(150),rir*.9])
b,a=sg.butter(4,1700/8000); bn,an=sg.butter(2,[90/8000,3500/8000],'band')
for f in sorted(glob.glob(sys.argv[1]+'/*.wav')):
    n=os.path.basename(f)[:-4]; x,_=sf.read(f,dtype='float32'); y=np.zeros_like(x); i=0; H=[1,1,.84,1.16,1.27,.92]; 
    while i<len(x):
        d=int(rng.uniform(14,34)*SR); s=x[i:i+d].copy(); s=hauteur(s,H[rng.integers(len(H))]); q=rng.integers(4)
        if q==1: s=np.convolve(s,rir)[:len(s)]*.22
        if q==2: s=sg.lfilter(b,a,s)*.8
        if q==3: s=np.convolve(s,rir)[:len(s)]*.5
        y[i:i+d]=s[:len(y[i:i+d])]; i+=d
    niv=np.sqrt((y**2).mean()); z=sg.lfilter(bn,an,rng.standard_normal(len(y))); z*=niv*10**(-14/20)/np.sqrt((z**2).mean()); y=y+z.astype('float32'); y*=.7/max(.01,np.abs(y).max()); os.makedirs(sys.argv[2],exist_ok=True); sf.write(f'{sys.argv[2]}/{n}.wav',y,SR); shutil.copy(f[:-4]+'.rttm',sys.argv[2])
