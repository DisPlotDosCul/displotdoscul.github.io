"""La grande oreille (Cohere Transcribe 2.0, 2 milliards de paramètres) pour un navigateur d'ordinateur.
Télécharger la version en demi-précision (1,5 Go), calculer en 8 bits, et couper l'encodeur en deux moitiés : chacune se charge à son tour, la mémoire monte moins haut.
Le dessin du modèle vient de la version q4 (32 bits), les poids de la version q4f16. Les poids ne sont pas redistribués : l'appareil les convertit d'après le plan écrit ici.
Lancer : python3 docs/souffleur/grande.py encoder_model_q4.onnx encoder_model_q4.onnx_data encoder_model_q4f16.onnx encoder_model_q4f16.onnx_data dossier_de_sortie"""
import onnx,sys,json,os,re,numpy as np
from onnx import helper,TensorProto
src,srcd,demi,demid,out=sys.argv[1:6]; m=onnx.load(src,load_external_data=False); g=m.graph; h=onnx.load(demi,load_external_data=False).graph
I={i.name:i for i in g.initializer}; H={i.name:i for i in h.initializer}; base={os.path.basename(demid):0,os.path.basename(demid)+'_1':os.path.getsize(demid)}
def ext(t): d={e.key:e.value for e in t.external_data}; return d['location'],int(d.get('offset',0)),int(d['length'])
def ici(n): l,o,k=ext(H[n]); return base[l]+o,k
def dedans(t): # une petite couche absente du fichier léger : elle est écrite dans le dessin lui-même
    l,o,k=ext(t); f=open(os.path.join(os.path.dirname(srcd) or '.',l),'rb'); f.seek(o); b=f.read(k); del t.external_data[:]; t.data_location=TensorProto.DEFAULT; t.raw_data=b
al=lambda n:(n+63)//64*64
prod={o:i for i,n in enumerate(g.node) for o in n.output}; deux=set(); T=set()
for i,n in enumerate(g.node):
    k=[int(x) for x in re.findall(r'layers\.(\d+)/',n.name)]
    if (k and k[0]>=24) or any(x in T for x in n.input): deux.add(i); T|=set(n.output)
passe=sorted({x for i in deux for x in g.node[i].input if x in prod and prod[x] not in deux}); cst={o:i for i,n in enumerate(g.node) if n.op_type=='Constant' for o in n.output}; deux|={cst[x] for x in passe if x in cst}; passe=[x for x in passe if x not in cst]; print('passent de l’une à l’autre :',passe) # une constante est recopiée des deux côtés
V={v.name:v for v in list(onnx.shape_inference.infer_shapes(m).graph.value_info)+list(g.output)+list(g.input)}
def moitie(nom,noeuds,entrees,sorties):
    P=[];C32=[];copies=[];add=[];pos=0;faits={};N=[]
    def poids(nm,K,C):
        nonlocal pos
        w=pos; pos=al(pos+K*C); s=pos; pos=al(pos+C*4)
        if nm not in faits:
            for q,d,t,o,l in((nm+'_i8',[K,C],TensorProto.INT8,w,K*C),(nm+'_e8',[C],TensorProto.FLOAT,s,C*4)):
                x=TensorProto(); x.name=q; x.data_type=t; x.dims.extend(d); x.data_location=TensorProto.EXTERNAL
                for a,b in(('location',nom+'.bin'),('offset',str(o)),('length',str(l))): e=x.external_data.add(); e.key=a; e.value=b
                add.append(x)
            faits[nm]=1
        return w,s
    def ligne(x,nm,y,p,b=None):
        o=p+'r' if b else y
        return [helper.make_node('Abs',[x],[p+'a'],name=p+'a'),helper.make_node('ReduceMax',[p+'a','ligne_axe'],[p+'m'],name=p+'m',keepdims=1),helper.make_node('Add',[p+'m','ligne_eps'],[p+'s'],name=p+'s'),helper.make_node('Div',[x,p+'s'],[p+'d'],name=p+'d'),
          helper.make_node('DynamicQuantizeMatMul',[p+'d',nm+'_i8',nm+'_e8'],[p+'o'],name=p+'i8',domain='com.microsoft'),helper.make_node('Mul',[p+'o',p+'s'],[o],name=p+'r')]+([helper.make_node('Add',[o,b],[y],name=p+'b')] if b else [])
    for i in noeuds:
        n=g.node[i]; a={x.name:(x.i if x.type==2 else list(x.ints)) for x in n.attribute}; p=(n.name or n.output[0])+'_l'
        if n.op_type=='MatMulNBits':
            K,C=a['K'],a['N']; assert a['bits']==4 and a['block_size']==32 and not any(n.input[4:]),n.name; w,s=poids(n.input[1],K,C); P.append([K,C,ici(n.input[1])[0],ici(n.input[2])[0],ici(n.input[3])[0] if len(n.input)>3 and n.input[3] else -1,w,s]); N.extend(ligne(n.input[0],n.input[1],n.output[0],p))
        elif n.op_type=='Conv' and n.input[1] in I and list(I[n.input[1]].dims)[2:]==[1] and a.get('group',1)==1:
            C,K=I[n.input[1]].dims[:2]; w,s=poids(n.input[1],K,C); C32.append([K,C,ici(n.input[1])[0],w,s]); N.append(helper.make_node('Transpose',[n.input[0]],[p+'t'],name=p+'t',perm=[0,2,1])); N.extend(ligne(p+'t',n.input[1],p+'y',p,n.input[2] if len(n.input)>2 and n.input[2] else None)); N.append(helper.make_node('Transpose',[p+'y'],[n.output[0]],name=p+'u',perm=[0,2,1]))
        else: N.append(n)
    for x in sorted({x for n in N for x in n.input}):
        if x not in I: continue
        t=TensorProto(); t.CopyFrom(I[x]); 
        if t.external_data:
            if x in H and H[x].external_data:
                o,l=ici(x); k=ext(t)[2]; demie=H[x].data_type==TensorProto.FLOAT16; copies.append([o,l,pos]+([1] if demie else [])); del t.external_data[:]
                for a,b in(('location',nom+'.bin'),('offset',str(pos)),('length',str(k))): e=t.external_data.add(); e.key=a; e.value=b
                pos=al(pos+k)
            else: dedans(t)
        add.append(t)
    add.extend([helper.make_tensor('ligne_axe',TensorProto.INT64,[1],[-1]),helper.make_tensor('ligne_eps',TensorProto.FLOAT,[],[1e-9])])
    info=lambda x: V.get(x) or helper.make_tensor_value_info(x,TensorProto.FLOAT,None)
    G=helper.make_graph(N,nom,[info(x) for x in entrees],[info(x) for x in sorties],add); M=helper.make_model(G,opset_imports=m.opset_import); M.ir_version=m.ir_version; onnx.save(M,f'{out}/{nom}.onnx')
    json.dump({'octets':pos,'source':['grande-1.data','grande-2.data'],'coupe':base[os.path.basename(demid)+'_1'],'demi':1,'nom':nom+'.bin','couches':P,'points':C32,'copies':copies},open(f'{out}/{nom}.json','w'),separators=(',',':')); print(nom,len(P),'couches',len(C32),'points',len(copies),'copies',round(pos/1e6),'Mo, dessin',round(os.path.getsize(f'{out}/{nom}.onnx')/1e6,1),'Mo')
E1=[x.name for x in g.input]; un=[i for i in range(len(g.node)) if i not in deux]; dx=[i for i in range(len(g.node)) if i in deux]; S=[x.name for x in g.output]
moitie('grande-a8',un,E1,passe+[s for s in S if prod[s] not in deux]); moitie('grande-b8',dx,passe+[e for e in E1 if any(e in g.node[i].input for i in dx)],[s for s in S if prod[s] in deux])
