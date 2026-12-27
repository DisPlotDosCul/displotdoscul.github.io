"""Fabrique souffleur/ateliers/catalogue.js : adresses figées, tailles et empreintes de chaque modèle.
Lancer : python3 docs/souffleur/catalogue.py <dossier où ranger les modèles, hors du dépôt>"""
import json,urllib.request,hashlib,base64,os,sys,ssl
M=8*1024*1024; C=(sys.argv[1] if len(sys.argv)>1 else 'modeles')+'/'; os.makedirs(C,exist_ok=True)  # dossier de travail, à ne pas mettre dans le dépôt
G={'oreille':[('onnx-community/cohere-transcribe-2.0-nano-ONNX',[('onnx/encoder_model_q4.onnx','plume-e.onnx'),('onnx/encoder_model_q4.onnx_data','encoder_model_q4.onnx_data'),('onnx/decoder_model_merged_q4.onnx_data','decoder_model_merged_q4.onnx_data'),('tokenizer.json','plume-mots.json'),('alignment_tokenizer/tokenizer.json','plume-reperes.json')]),
 ('onnx-community/Nemotron-3-Diarization-ONNX',[('onnx/model_q4.onnx','voix.onnx'),('onnx/model_q4.onnx_data','model_q4.onnx_data')]),
 ('csukuangfj/speaker-embedding-models',[('3dspeaker_speech_campplus_sv_en_voxceleb_16k.onnx','empreinte.onnx')]),
 ('mispeech/ced-tiny',[('model.onnx','bruits.onnx')])],
 'grande':[('onnx-community/cohere-transcribe-2.0-ONNX',[('onnx/encoder_model_q4f16.onnx_data','grande-1.data'),('onnx/encoder_model_q4f16.onnx_data_1','grande-2.data'),('onnx/decoder_model_merged_q4.onnx_data','grande-d.data')])],
 'visages':[('senty-au/selfie_multiclass_256x256-ONNX',[('onnx/model.onnx','visage-zones.onnx')]),('t9749/mediapipe-face-landmarker-onnx',[('face_landmarks_detector.onnx','visage-reperes.onnx')])],
 'dico':[('Xenova/opus-mt-es-fr',[('onnx/encoder_model_quantized.onnx','dico-e.onnx'),('onnx/decoder_model_merged_quantized.onnx','dico-d.onnx'),('tokenizer.json','dico-mots.json')])],
 'troupe':[('Supertone/supertonic-3',[('onnx/duration_predictor.onnx','tts-duree.onnx'),('onnx/text_encoder.onnx','tts-texte.onnx'),('onnx/vector_estimator.onnx','tts-son.onnx'),('onnx/vocoder.onnx','tts-voix.onnx'),('onnx/tts.json','tts.json'),('onnx/unicode_indexer.json','tts-lettres.json')]+[(f'voice_styles/{v}.json',f'tts-{v}.json') for v in 'F1 F2 F3 F4 F5 M1 M2 M3 M4 M5'.split()])]}
# versions figées : changer une ligne ici, c'est changer de modèle pour tout le monde
SHA={'onnx-community/cohere-transcribe-2.0-ONNX': '03597dd031704c6ca168d70cfe7026176dd952b5',
 'onnx-community/cohere-transcribe-2.0-nano-ONNX': '772ddbc4c50b683b944afd58dc48e1bbc9040797',
 'onnx-community/Nemotron-3-Diarization-ONNX': '353b6f8ad2cac3580e982d7fbdf0a010786b0406',
 'csukuangfj/speaker-embedding-models': '7829dca2f727a909e19d85983779c16db91a8f98',
 'mispeech/ced-tiny': 'ace276d29dd0bb3f3517b0fa8cf300738c409019',
 'Xenova/opus-mt-es-fr': '3bef5f612825d503f6fb85e0527a1fe30f2578c2',
 'Supertone/supertonic-3': '3cadd1ee6394adea1bd021217a0e650ede09a323',
 'senty-au/selfie_multiclass_256x256-ONNX': '6db8421a7150ac20558f2c24675078eb3a1a04d0',
 't9749/mediapipe-face-landmarker-onnx': '5c3cc92b90fee044d05504404ed52983b3fd8eab'}
out={}
for g,R in G.items():
    out[g]=[]
    for repo,F in R:
        sha=SHA[repo]
        for u,n in F:
            p=C+n
            if not os.path.exists(p): os.system(f"curl -sL --fail --retry 5 -o '{p}.part' 'https://huggingface.co/{repo}/resolve/{sha}/{u}' && mv '{p}.part' '{p}'")
            t=os.path.getsize(p); h=[]
            with open(p,'rb') as f:
                while b:=f.read(M): h.append(base64.b64encode(hashlib.sha256(b).digest()).decode().rstrip('='))
            out[g].append({'n':n,'u':f'{repo}/resolve/{sha}/{u}','t':t,'h':h}); print(g,n,t,len(h),flush=True)
js="// Fichier fabriqué : adresses figées à une version précise, tailles, et empreintes SHA-256 de chaque morceau de 8 Mo.\n// Un modèle remplacé ou abîmé en route est refusé.\nexport const SOURCE = 'https://huggingface.co/';\nexport const MORCEAU = 8388608;\nexport const CATALOGUE = {\n"
for g in out: js+=f'  {g}: [\n'+''.join('    '+json.dumps(f,separators=(', ',': '))+',\n' for f in out[g])+'  ],\n'
js+='};\n// Sans carte graphique, l’appareil relit ces poids en 8 bits (voir entiers.js), puis oublie les originaux : { fichier d’origine: [nom du plan, taille du résultat] }.\nexport const CONVERTIS = '+json.dumps({(q:=json.load(open(os.path.join(os.path.dirname(__file__),'../../souffleur/oreille/'+p+'.json'))))and(f or q['source']):[p,q['octets']] for p,f in (('plume-e8',0),('plume-d8',0),('voix8',0),('tts-son8',0),('tts-voix8',0),('grande-a8','grande-1.data'),('grande-b8','grande-2.data'),('grande-d8',0))})+';\n'
open(os.path.join(os.path.dirname(__file__),'../../souffleur/ateliers/catalogue.js'),'w').write(js); print(len(js))
