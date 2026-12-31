"""Ce que le comédien a vraiment prononcé, en alphabet phonétique, comparé à la prononciation attendue (espeak).
Il faut : pip install torch transformers phonemizer espeakng-loader soundfile, et le modèle Cnam-LMSSC/wav2vec2-french-phonemizer dans MODELE.
Lancer : python3 diction.py phrases.json dossier_de_sons sortie.json
phrases.json : [{"t": "Quel con !", "v": "F1"}, …] ; dossier_de_sons : 0.wav, 1.wav… dans le même ordre, à 16 kHz.
Le reconnaisseur se trompe aussi : ne retenir qu'une erreur entendue chez plusieurs voix, dans une vraie phrase."""
import json,sys,os,re,numpy as np,soundfile as sf,torch
from transformers import Wav2Vec2ForCTC,Wav2Vec2FeatureExtractor
import espeakng_loader; from phonemizer.backend.espeak.wrapper import EspeakWrapper
EspeakWrapper.set_library(espeakng_loader.get_library_path()); os.environ['ESPEAK_DATA_PATH']=espeakng_loader.get_data_path()
from phonemizer import phonemize
torch.set_num_threads(2); D=os.environ.get('MODELE','modele'); V={v:k for k,v in json.load(open(D+'/vocab.json')).items()}; M=Wav2Vec2ForCTC.from_pretrained(D).eval(); X=Wav2Vec2FeatureExtractor.from_pretrained(D)
G={'ɑ':'a','ɒ':'o','ʌ':'œ','ɜ':'ɛ','ɐ':'a','ʁ':'r','ɹ':'r','ə':'œ','ø':'œ','ː':'','ˈ':'','ˌ':'','-':'','|':'','ɡ':'g','e':'ɛ','ɔ':'o',' ':'','̃':'','͡':'','ɪ':'i','ʊ':'u','ɚ':'œr'}
def simple(s): # fermé/ouvert : on ne juge pas ; nasales, consonnes, voyelles : si
    s=re.sub(r'\([a-z]{2}\)','',s).replace('ɑ̃','A').replace('ɔ̃','O').replace('ɛ̃','E').replace('œ̃','E').replace('ɲ','nj').replace('ŋ','ng'); return ''.join(G.get(c,c) for c in s)
def attendu(T,l='fr-fr'): return phonemize(T,language=l,backend='espeak',strip=True,with_stress=False,preserve_punctuation=False)
def ecart(a,b):
    d=list(range(len(b)+1))
    for i,x in enumerate(a):
        p=d;d=[i+1]
        for j,y in enumerate(b): d.append(min(p[j+1]+1,d[-1]+1,p[j]+(x!=y)))
    return d[-1]
def plusieurs(FS):
    X2=[]
    for f in FS:
        x,sr=sf.read(f,dtype='float32'); i=np.where(np.abs(x)>.01)[0]; X2.append(x[max(0,(i[0] if len(i) else 0)-1600):(i[-1] if len(i) else len(x))+3200])
    e=X(X2,sampling_rate=16000,return_tensors='pt',padding=True); 
    with torch.inference_mode(): R=M(e.input_values,attention_mask=e.get('attention_mask')).logits.argmax(-1)
    O=[]
    for k,x in enumerate(X2):
        n=int(M._get_feat_extract_output_lengths(len(x))); o=[];p=None
        for c in R[k][:n].tolist():
            if c!=p: o.append(V.get(c,''))
            p=c
        O.append(''.join(c for c in o if len(c)==1 or c in('ɑ̃','ɔ̃','ɛ̃','œ̃')))
    return O
if __name__=='__main__':
    L=json.load(open(sys.argv[1])); A=attendu([re.sub('[.!?…]','',t.get('dit',t['t'])) for t in L]); fic=sys.argv[3]; R=json.load(open(fic)) if os.path.exists(fic) else {}
    K=[i for i in range(len(L)) if str(i) not in R and os.path.exists(f'{sys.argv[2]}/{i}.wav')]; K.sort(key=lambda i:os.path.getsize(f'{sys.argv[2]}/{i}.wav')//16000*100000+i); N=12
    for z in range(0,len(K),N):
        B=K[z:z+N]
        for i,h in zip(B,plusieurs([f'{sys.argv[2]}/{i}.wav' for i in B])): a,b=simple(A[i]),simple(h); R[str(i)]=dict(L[i],a=A[i],h=h,sa=a,sh=b,e=ecart(a,b))
        if z//N%20==0: json.dump(R,open(fic,'w'),ensure_ascii=False)
    json.dump(R,open(fic,'w'),ensure_ascii=False); print(len(R),'justes',sum(r['e']==0 for r in R.values()))
