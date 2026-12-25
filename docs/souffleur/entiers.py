"""Prépare une version d'un modèle où les poids 4 bits sont relus en 8 bits : le calcul est deux à quatre fois plus rapide dans un navigateur.
Les poids ne sont pas redistribués : l'appareil les convertit lui-même après téléchargement, d'après le plan écrit ici.
Chaque ligne (chaque instant de son) est ramenée à la même force avant le calcul, puis remise à la sienne : elle garde toute la finesse des 8 bits.
Lancer : python3 docs/souffleur/entiers.py modele_q4.onnx sortie.onnx plan.json poids_q4.onnx_data poids8.bin [--points]
--tous : le modèle qui écrit répond pour chaque mot, et pas seulement pour le dernier.
--points : les convolutions à un point (32 bits) passent aussi en 8 bits.
--dedans : les poids sont rangés dans le modèle lui-même (les voix de comédiens) ; on retient à quel endroit du fichier."""
import onnx,sys,json
from onnx import helper,TensorProto,numpy_helper
src,gr,plan,ext,new=sys.argv[1:6]; POINTS='--points' in sys.argv; m=onnx.load(src,load_external_data=False); g=m.graph
if '--tous' in sys.argv: # rendre une réponse pour chaque mot donné, et pas seulement pour le dernier : on peut alors en vérifier plusieurs d'un coup
    n=next(n for n in g.node if n.op_type=='Slice' and n.output[0]=='/Slice_1_output_0'); g.node.remove(n)
    for k in g.node:
        for i,x in enumerate(k.input):
            if x==n.output[0]: k.input[i]=n.input[0]
    for o in g.output:
        if o.name=='logits' and o.type.tensor_type.HasField('shape') and len(o.type.tensor_type.shape.dim)>1: d=o.type.tensor_type.shape.dim[1]; d.ClearField('dim_value'); d.dim_param='mots'
if '--dedans' in sys.argv:
    F=open(src,'rb').read()
    for i in g.initializer:
        if len(i.raw_data)<4096: continue
        o=F.find(i.raw_data); assert o>0 and F.find(i.raw_data,o+1)<0 or len(i.raw_data)<200000,i.name; l=len(i.raw_data); i.ClearField('raw_data'); i.data_location=TensorProto.EXTERNAL
        for k,v in(('location',ext),('offset',str(o)),('length',str(l))): e=i.external_data.add(); e.key=k; e.value=v
I={i.name:i for i in g.initializer}; P=[]; C32=[]; copies=[]; pos=0; rm=set(); add=[]
def E(t): d={e.key:e.value for e in t.external_data}; return int(d.get('offset',0)),int(d['length'])
def al(n): return (n+63)//64*64
def vers(t,off,ln):
    del t.external_data[:]; t.data_location=TensorProto.EXTERNAL
    for k,v in(('location',new),('offset',str(off)),('length',str(ln))): e=t.external_data.add(); e.key=k; e.value=v
def init(name,dims,typ,off,ln): t=TensorProto(); t.name=name; t.data_type=typ; t.dims.extend(dims); vers(t,off,ln); return t
def poids(nm,K,N):
    global pos,add
    w=pos; pos=al(pos+K*N); s=pos; pos=al(pos+N*4)
    if nm+'_i8' not in faits: add+=[init(nm+'_i8',[K,N],TensorProto.INT8,w,K*N),init(nm+'_e8',[N],TensorProto.FLOAT,s,N*4)]; faits[nm+'_i8']=1
    return w,s
def ligne(x,nm,y,p,biais=None):
    o=p+'r' if biais else y
    return [helper.make_node('Abs',[x],[p+'a'],name=p+'a'),helper.make_node('ReduceMax',[p+'a','ligne_axe'],[p+'m'],name=p+'m',keepdims=1),helper.make_node('Add',[p+'m','ligne_eps'],[p+'s'],name=p+'s'),helper.make_node('Div',[x,p+'s'],[p+'d'],name=p+'d'),
      helper.make_node('DynamicQuantizeMatMul',[p+'d',nm+'_i8',nm+'_e8'],[p+'o'],name=p+'i8',domain='com.microsoft'),helper.make_node('Mul',[p+'o',p+'s'],[o],name=p+'r')]+([helper.make_node('Add',[o,biais],[y],name=p+'b')] if biais else [])
N=[]; faits={}
for n in g.node:
    a={x.name:(x.i if x.type==2 else list(x.ints)) for x in n.attribute}; p=(n.name or n.output[0])+'_l'
    if n.op_type=='MatMulNBits' and all(I[x].external_data for x in n.input[1:] if x):   # les toutes petites couches, rangées dans le modèle lui-même, restent telles quelles
        K,C,B,b=a['K'],a['N'],a['block_size'],a['bits']; assert b in(4,8) and B==32; q,s=I[n.input[1]],I[n.input[2]]; z=I[n.input[3]] if len(n.input)>3 and n.input[3] else None; assert not(len(n.input)>4 and any(n.input[4:])),'biais'
        nm=n.input[1]; w,sc=poids(nm,K,C); P.append([K,C,E(q)[0],E(s)[0],E(z)[0] if z is not None else -1,w,sc]+([8] if b==8 else [])); rm|={x for x in n.input[1:] if x}; N+=ligne(n.input[0],nm,n.output[0],p)
    elif POINTS and n.op_type=='Conv' and n.input[1] in I and list(I[n.input[1]].dims)[2:]==[1] and a.get('group',1)==1 and I[n.input[1]].external_data:
        t=I[n.input[1]]; C,K=t.dims[0],t.dims[1]; nm=n.input[1]; w,sc=poids(nm,K,C); C32.append([K,C,E(t)[0],w,sc]); rm.add(nm)
        N+=[helper.make_node('Transpose',[n.input[0]],[p+'t'],name=p+'t',perm=[0,2,1])]+ligne(p+'t',nm,p+'y',p,n.input[2] if len(n.input)>2 and n.input[2] else None)+[helper.make_node('Transpose',[p+'y'],[n.output[0]],name=p+'u',perm=[0,2,1])]
    else: N.append(n)
del g.node[:]; g.node.extend(N); reste={x for n in N for x in n.input}; keep=[]
for i in g.initializer:
    if i.name in rm and i.name not in reste: continue
    if i.external_data: o,l=E(i); copies.append([o,l,pos]); vers(i,pos,l); pos=al(pos+l)
    keep.append(i)
add+=[helper.make_tensor('ligne_axe',TensorProto.INT64,[1],[-1]),helper.make_tensor('ligne_eps',TensorProto.FLOAT,[],[1e-9])]
del g.initializer[:]; g.initializer.extend(keep+add); onnx.save(m,gr); json.dump({'octets':pos,'source':ext,'nom':new,'couches':P,'points':C32,'copies':copies},open(plan,'w'),separators=(',',':')); print(len(P),'couches',len(C32),'points',len(copies),'copies',round(pos/1e6,1),'Mo')
