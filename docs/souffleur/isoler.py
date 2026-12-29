"""Prépare l'isoleur de voix : VoxLock (Arbaz Siddiqui, licence Apache 2.0). Les poids en virgule voyagent en 8 bits et reprennent leur forme sur l'appareil (ateliers/poids.js).
Source : https://huggingface.co/arbazsiddiqui/voxlock, onnx/v2/enroll.onnx et onnx/v2/chunk_int8.onnx
Le dessin passe à la version 19 des opérations, et LpNormalization est écrite autrement : le moteur rapide de l'appli ne la connaît pas.
Lancer : python3 docs/souffleur/isoler.py enroll.onnx chunk_int8.onnx souffleur/oreille"""
import sys, json, hashlib, base64, numpy as np, onnx
from onnx import numpy_helper as h, helper, TensorProto, version_converter
en, tri, d = sys.argv[1:4]
for f, k in ((en, 'enroll'), (tri, 'chunk_int8')): print(k, hashlib.sha256(open(f, 'rb').read()).hexdigest())
EXACT = ('stft', 'istft', 'fbank')  # les ondes de référence restent exactes
def dix_neuf(f):
    m = onnx.load(f); dom = {i.domain: i.version for i in m.opset_import}; G = m.graph; N = list(G.node); O = []
    for n in N:
        if n.op_type == 'LpNormalization':
            a = {x.name: x.i for x in n.attribute}; ax = a.get('axis', -1); p = a.get('p', 2); x = n.input[0]; r = n.output[0] + '_norme'
            G.initializer.append(h.from_array(np.array([ax], 'i8'), r + '_axe')); G.initializer.append(h.from_array(np.array(1e-12, 'f4'), r + '_eps'))
            O += [helper.make_node('ReduceL2' if p == 2 else 'ReduceL1', [x, r + '_axe'], [r], keepdims=1), helper.make_node('Max', [r, r + '_eps'], [r + '_m']) if 0 else helper.make_node('Add', [r, r + '_eps'], [r + '_m']), helper.make_node('Div', [x, r + '_m'], [n.output[0]])]
        elif n.op_type in ('ReduceL2', 'ReduceMean') and dom[''] < 18 and any(x.name == 'axes' for x in n.attribute):
            ax = next(list(x.ints) for x in n.attribute if x.name == 'axes'); q = n.output[0] + '_axes'; G.initializer.append(h.from_array(np.array(ax, 'i8'), q)); keep = next((x.i for x in n.attribute if x.name == 'keepdims'), 1); O.append(helper.make_node(n.op_type, [n.input[0], q], list(n.output), keepdims=keep, name=n.name))
        else: O.append(n)
    del G.node[:]; G.node.extend(O); del m.opset_import[:]
    for k, v in dom.items(): m.opset_import.append(helper.make_opsetid(k, 19 if k == '' else v))
    return m
corps = bytearray(); plan = {}
for nom, f in (('ecoute', en), ('tri', tri)):
    m = dix_neuf(f); G = m.graph; pos = 0; T = []; B = []; E = bytearray(); Q = bytearray(); R = bytearray()
    for i in G.initializer:
        a = h.to_array(i)
        if a.nbytes < 4096: continue
        if a.dtype == np.float32 and not i.name.split('.')[0] in EXACT:
            b = a.reshape(a.shape[0] * a.shape[1], -1) if a.ndim == 3 and a.shape[2] >= 64 else a.reshape(a.shape[0], -1) if a.ndim > 1 else a.reshape(1, -1)  # une échelle par ligne
            e = np.abs(b).max(1) / 127; e[e == 0] = 1; w = np.clip(np.rint(b / e[:, None]), -127, 127).astype(np.int8); T.append([pos, a.size, len(e)]); E += e.astype('<f4').tobytes(); Q += w.tobytes()
        else: B.append([pos, len(R), a.nbytes]); R += a.tobytes()
        i.ClearField('raw_data'); i.ClearField('float_data'); i.ClearField('int32_data'); i.data_location = TensorProto.EXTERNAL
        for k, v in (('location', nom + '.data'), ('offset', str(pos)), ('length', str(a.nbytes))): x = i.external_data.add(); x.key = k; x.value = v
        pos += (a.nbytes + 63) // 64 * 64
    while len(E) % 4: E += b'\0'
    plan[nom] = {'octets': pos, 'debut': len(corps), 'e': len(E), 'q': len(Q), 'r': len(R), 't': T, 'b': B}; corps += E + Q + R
    while len(corps) % 4: corps += b'\0'
    s = m.SerializeToString(); open(f'{d}/duo-{nom}.onnx', 'wb').write(s); print(nom, 'dessin', len(s), 'poids', pos, len(T), len(B))
open(d + '/duo.bin', 'wb').write(corps); json.dump({'h': base64.b64encode(hashlib.sha256(corps).digest()).decode(), **plan}, open(d + '/duo.json', 'w'), separators=(',', ':')); print('voyage', len(corps))
