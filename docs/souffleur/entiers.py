"""Prépare une version du décodeur où les poids 4 bits sont relus en 8 bits (calcul bien plus rapide dans un navigateur).
Les poids ne sont pas redistribués : l'appareil les convertit lui-même après téléchargement, d'après le plan écrit ici.
Lancer : python3 docs/souffleur/entiers.py decoder_model_merged_q4.onnx souffleur/oreille/plume-d8.onnx souffleur/oreille/plume-d8.json decoder_model_merged_q4.onnx_data plume-d8.bin"""
import onnx,sys,json
from onnx import helper,TensorProto
src,gr,plan,ext,new=sys.argv[1:6]; m=onnx.load(src,load_external_data=False); g=m.graph; I={i.name:i for i in g.initializer}; P=[]; pos=0; rm=set(); add=[]
def E(t): d={e.key:e.value for e in t.external_data}; return int(d.get('offset',0)),int(d['length'])
def init(name,dims,typ,off,ln):
    t=TensorProto(); t.name=name; t.data_type=typ; t.dims.extend(dims); t.data_location=TensorProto.EXTERNAL
    for k,v in(('location',new),('offset',str(off)),('length',str(ln))): e=t.external_data.add(); e.key=k; e.value=v
    return t
N=[]
for n in g.node:
    if n.op_type!='MatMulNBits': N.append(n); continue
    a={x.name:x.i for x in n.attribute}; K,C,B=a['K'],a['N'],a['block_size']; assert a['bits']==4 and B==32
    q,s=I[n.input[1]],I[n.input[2]]; z=I[n.input[3]] if len(n.input)>3 and n.input[3] else None
    assert not(len(n.input)>4 and any(n.input[4:])),'biais'
    w=pos; pos+=K*C; pos=(pos+63)//64*64; sc=pos; pos+=C*4; pos=(pos+63)//64*64
    P.append([K,C,E(q)[0] if q.external_data else None,E(s)[0] if s.external_data else None,(E(z)[0] if z.external_data else None) if z is not None else -1,w,sc]); assert None not in P[-1],n.name
    nm=n.input[1]; add+=[init(nm+'_i8',[K,C],TensorProto.INT8,w,K*C),init(nm+'_e8',[C],TensorProto.FLOAT,sc,C*4)]; rm|={x for x in n.input[1:] if x}
    N.append(helper.make_node('DynamicQuantizeMatMul',[n.input[0],nm+'_i8',nm+'_e8'],[n.output[0]],name=n.name+'_i8',domain='com.microsoft'))
del g.node[:]; g.node.extend(N); keep=[i for i in g.initializer if i.name not in rm]+add; del g.initializer[:]; g.initializer.extend(keep)
onnx.save(m,gr); json.dump({'octets':pos,'source':ext,'nom':new,'couches':P},open(plan,'w'),separators=(',',':')); print(len(P),'couches',round(pos/1e6,1),'Mo'); print('autres données externes',sum(E(i)[1] for i in keep if i.external_data and i not in add)/1e6)
