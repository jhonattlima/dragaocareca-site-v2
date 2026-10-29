"""Technical atlas assembly from approved PNGs. Never modifies the source package."""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json,hashlib,sys,importlib.util
ROOT=Path(sys.argv[1]);REPO=Path(sys.argv[2]);OUT=REPO/'public/taverna/sprites';AUDIT=REPO/'.local-taverna/r12';AUDIT.mkdir(parents=True,exist_ok=True)
spec=importlib.util.spec_from_file_location('head_match',Path(__file__).with_name('alignment.py'));match=importlib.util.module_from_spec(spec);spec.loader.exec_module(match)
manifest=json.loads((ROOT/'manifesto-producao.json').read_text(encoding='utf-8-sig'))
entries=manifest['arquivos'];required=[f'{v}-{g}' for v in ['frente','perfil','costas'] for g in ['parado','andar','acenar','sentar']]+['frente-expressoes','perfil-expressoes']
approved=set(json.loads(Path(__file__).with_name('characters.json').read_text()))
ids=sorted({a['id'] for a in entries if a.get('id') in approved and a['id']!='vico' and all(any(b.get('id')==a['id'] and f"{b.get('vista')}-{b.get('grupo')}"==k for b in entries) for k in required)})
oldconfig={c['id']:c for c in json.loads(Path(__file__).with_name('native-framing.json').read_text(encoding='utf-8-sig'))}
cachefile=AUDIT/'head-alignments.json';align=json.loads(cachefile.read_text()) if cachefile.exists() else {}
if not align:align=json.loads(Path(__file__).with_name('head-alignments.json').read_text())
if len(sys.argv)>3:ids=[id for id in ids if id==sys.argv[3]]
OUT.mkdir(parents=True,exist_ok=True)
W=H=256;BASE=244;DENSITY=2;catalog=[];stats=[]
def bbox(im):return match.bbox(im)
def clear_magenta(im):
 a=np.array(im);r,g,b=a[:,:,0].astype(int),a[:,:,1].astype(int),a[:,:,2].astype(int)
 mask=(r>150)&(b>150)&(r-g>80)&(b-g>80);a[mask]=0
 return Image.fromarray(a)
def clean_edge_fragments(im):
 # Some head rows contain tiny disconnected fragments from the neighboring column.
 # Remove only components touching the extraction boundary, never isolated interior details.
 arr=np.array(im);mask=arr[:,:,3]>8;parent=[];runs=[];previous=[]
 def find(i):
  while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
  return i
 for y,line in enumerate(mask):
  delta=np.diff(np.r_[False,line,False].astype(np.int8));current=[]
  for a,b in zip(np.where(delta==1)[0],np.where(delta==-1)[0]):
   i=len(parent);parent.append(i)
   for c,d,j in previous:
    if d>=a and c<=b:parent[find(i)]=find(j)
   runs.append((y,int(a),int(b),i));current.append((a,b,i))
  previous=current
 counts={}
 for y,a,b,i in runs:
  root=find(i);n,edge=counts.get(root,(0,False));counts[root]=(n+b-a,edge or a==0 or b==im.width)
 largest=max([v[0] for v in counts.values()] or [0]);rejected={k for k,(n,edge) in counts.items() if edge and n<largest*.08}
 for y,a,b,i in runs:
  if find(i) in rejected:arr[y,a:b]=0
 return Image.fromarray(arr)
def bodycell(id,entry,index):
 im=Image.open(ROOT/entry['arquivo']).convert('RGBA');cw,ch=entry['celula'];cell=im.crop((index*cw,0,(index+1)*cw,ch))
 if entry.get('fundo'):cell=clear_magenta(cell)
 if (cw,ch)!=(1024,1280):
  pose=oldconfig[id]['native'][Path(entry['arquivo']).name]['poses'][index];bounds=bbox(cell)
  cut=cell.crop(bounds);cut=cut.resize((round(cut.width*pose['scale']),round(cut.height*pose['scale'])),Image.Resampling.LANCZOS)
  left=round(512-(pose['cx']-bounds[0])*pose['scale']);canvas=Image.new('RGBA',(1024,1280));canvas.alpha_composite(cut,(left,1217-cut.height));cell=canvas
 return cell
def fit(im,scale):
 b=bbox(im);left=W/2+(b[0]-512)*scale;top=BASE-(1217-b[1])*scale
 if min(left,top)<0 or left+(b[2]-b[0])*scale>W or top+(b[3]-b[1])*scale>H:raise ValueError(('clipped',b))
 # Every frame uses exactly the same sampling grid. Trimming each expression separately
 # changes rounding at the body edges and makes the character jitter when its face changes.
 resized=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)
 canvas=Image.new('RGBA',(W,H));canvas.alpha_composite(resized,(round(W/2-512*scale),round(BASE-1217*scale)));return canvas
for id in ids:
 table={f"{a['vista']}-{a['grupo']}":a for a in entries if a.get('id')==id};frames={};hashes=[]
 bodies={f'{v}-{g}-{i+1}':bodycell(id,table[f'{v}-{g}'],i) for v in ['frente','perfil','costas'] for g,n in [('parado',2),('andar',4),('acenar',3),('sentar',2)] for i in range(n)}
 b=bbox(bodies['frente-parado-1']);scale=84*DENSITY/(b[3]-b[1]);limits=[]
 for im in bodies.values():
  box=bbox(im);limits.extend([ (W/2-3)/max(1,512-box[0]),(W/2-3)/max(1,box[2]-512),(BASE-3)/max(1,1217-box[1]) ])
 # Canvas has more gesture margin, so weapons/wings do not shrink the character's ordinary body.
 scale=min([scale]+limits)
 for name,im in bodies.items():frames[name.replace('perfil-','direita-')]=fit(im,scale)
 for name,im in list(frames.items()):
  if name.startswith('direita-'):frames[name.replace('direita-','esquerda-')]=im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
 align.setdefault(id,{})
 for view,side in [('frente','frente'),('perfil','direita')]:
  sheet=Image.open(ROOT/table[f'{view}-expressoes']['arquivo']).convert('RGBA');heads=[clean_edge_fragments(sheet.crop((i*704,0,(i+1)*704,512))) for i in range(11)];heads=[h.crop(bbox(h)) for h in heads]
  body=bodies[f'{view}-parado-1']
  if view not in align[id]:
   score,box=match.locate(body,heads[0]);align[id][view]={'score':score,'box':box};cachefile.write_text(json.dumps(align,indent=2))
  info=align[id][view];x,y,w,h=info['box'];factor=h/heads[0].height
  print(id,view,info,flush=True)
  # Alpha-composite onto the untouched body. Never clear a rectangular head box: hair,
  # shoulders, collars and the neck remain intact below the opaque expression artwork.
  # All expressions keep one scale and a shared chin/baseline anchor from the neutral head.
  for i,head in enumerate(heads):
   cut=head.resize((round(head.width*factor),round(head.height*factor)),Image.Resampling.LANCZOS)
   layer=Image.new('RGBA',body.size);layer.alpha_composite(cut,(round(x+w/2-cut.width/2),y+h-cut.height))
   # The neutral character owns the silhouette. Clip expression pixels to it so different
   # generated hat/hair contours cannot leave a second outline, floating scraps or a gap.
   pixels=np.array(layer);pixels[:,:,3]=np.minimum(pixels[:,:,3],np.array(body)[:,:,3]);layer=Image.fromarray(pixels)
   merged=body.copy();merged.alpha_composite(layer);merged.putalpha(body.getchannel('A'))
   # Composition cannot create transparent gaps in the base silhouette.
   assert np.all(np.array(merged)[:,:,3]>=np.array(body)[:,:,3])
   frames[f'{side}-expressao-{i+1}']=fit(merged,scale)
   if side=='direita':frames[f'esquerda-expressao-{i+1}']=frames[f'{side}-expressao-{i+1}'].transpose(Image.Transpose.FLIP_LEFT_RIGHT)
 aliases={}
 for side in ['frente','costas','direita','esquerda']:
  aliases[f'{side}-parado']=f'{side}-parado-1';aliases[f'{side}-passo-1']=f'{side}-andar-1';aliases[f'{side}-passo-2']=f'{side}-andar-3'
 aliases.update({'acenar-1':'frente-acenar-2','acenar-2':'frente-acenar-3','sentado-frente':'frente-sentar-2','sentado-costas':'costas-sentar-2','sentado-direita':'direita-sentar-2','sentado-esquerda':'esquerda-sentar-2'})
 name=id+'-r12';rows=(len(frames)+7)//8;atlas=Image.new('RGBA',(W*8,H*rows));data={'frames':{},'meta':{'image':name+'.png','size':{'w':W*8,'h':H*rows},'scale':'1','density':DENSITY,'baseline':BASE,'bodyHeight':84,'revision':'r12'}}
 for n,(key,im) in enumerate(frames.items()):
  x=(n%8)*W;y=(n//8)*H;atlas.alpha_composite(im,(x,y));data['frames'][key]={'frame':{'x':x,'y':y,'w':W,'h':H},'rotated':False,'trimmed':False,'spriteSourceSize':{'x':0,'y':0,'w':W,'h':H},'sourceSize':{'w':W,'h':H}}
 for alias,target in aliases.items():data['frames'][alias]=data['frames'][target]
 atlas.save(OUT/(name+'.png'),optimize=True);(OUT/(name+'.json')).write_text(json.dumps(data,ensure_ascii=False),encoding='utf-8')
 for e in table.values():
  f=ROOT/e['arquivo'];actual=hashlib.sha256(f.read_bytes()).hexdigest();assert actual==e['sha256'],str(f);hashes.append({'file':e['arquivo'],'sha256':actual})
 audit={'character':id,'revision':'r12','sourceManifestUpdated':manifest['atualizado'],'sources':hashes,'frames':len(frames),'density':DENSITY,'baseline':BASE,'frame':[W,H],'scale':scale,'headAlignment':align[id],'composition':'alpha overlay; original body alpha never erased','mirroredLeft':True,'originalsPreserved':True}
 (OUT/(name+'-origem.json')).write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding='utf-8');stats.append(audit)
 contact=Image.new('RGB',(1024,512),'#a7b3b9');draw=ImageDraw.Draw(contact)
 for n,key in enumerate(['frente-parado-1','frente-expressao-2','frente-expressao-3','frente-expressao-8','direita-parado-1','direita-expressao-3','direita-expressao-8','costas-andar-2']):
  im=frames[key];contact.paste(im,((n%4)*256,(n//4)*256),im);draw.text(((n%4)*256+5,(n//4)*256+4),key,fill='black')
 contact.save(AUDIT/(id+'-conferencia.png'));print('BUILT',id,len(frames),scale,flush=True)
(AUDIT/'build-report.json').write_text(json.dumps({'updated':manifest['atualizado'],'characters':stats,'partial':[a['arquivo'] for a in entries if a.get('id')=='filha-jaci']},ensure_ascii=False,indent=2),encoding='utf-8')
print('COMPLETE',len(stats),flush=True)
