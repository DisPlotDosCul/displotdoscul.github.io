"""Prépare l'oreille fine : ReDimNet2+ (Lab260, licence Apache 2.0), poids en 8 bits (quatre fois moins à télécharger), remis en nombres à virgule sur l'appareil.
Source : https://huggingface.co/suprim/redimnet2-plus-onnx, version 9a2023b6956223baf85591b2db7ee62ae63c3603, speaker/redimnet2_plus_fp32.onnx
SHA-256 : 567e2056… (vérifié ci-dessous)
Lancer : python3 docs/souffleur/fine.py redimnet2_plus_fp32.onnx souffleur/oreille"""
import sys, json, hashlib, base64, numpy as np, onnx
from onnx import numpy_helper, TensorProto
src, d = sys.argv[1:3]; h = hashlib.sha256(open(src, 'rb').read()).hexdigest(); assert h.startswith('567e2056'), h
m = onnx.load(src); G = m.graph; q = bytearray(); r = bytearray(); T = []; pos = 0
for i in G.initializer:
    a = numpy_helper.to_array(i)
    if a.dtype != np.float32 or a.size < 1024: continue
    b = a.reshape(a.shape[0], -1) if a.ndim > 1 else a.reshape(1, -1)  # une échelle par ligne
    e = np.abs(b).max(1) / 127; e[e == 0] = 1; w = np.clip(np.rint(b / e[:, None]), -127, 127).astype(np.int8)
    T.append([pos, a.size, len(e)]); q += w.tobytes(); r += e.astype('<f4').tobytes()
    for c in list(i.external_data): i.external_data.remove(c)
    i.ClearField('raw_data'); i.ClearField('float_data'); i.data_location = TensorProto.EXTERNAL
    for k, v in (('location', 'fine.data'), ('offset', str(pos)), ('length', str(a.size * 4))): x = i.external_data.add(); x.key = k; x.value = v
    pos += a.size * 4
corps = bytes(r) + bytes(q)
open(d + '/fine.bin', 'wb').write(corps)
s = m.SerializeToString(); open(d + '/fine.onnx', 'wb').write(s)
json.dump({'octets': pos, 'echelles': len(r), 'h': base64.b64encode(hashlib.sha256(corps).digest()).decode(), 't': T}, open(d + '/fine.json', 'w'), separators=(',', ':'))
print('poids', len(corps), 'dessin', len(s), 'tenseurs', len(T))
