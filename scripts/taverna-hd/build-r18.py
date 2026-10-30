"""Technical atlas assembly from validated PNGs. Never modifies the source package."""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json,hashlib,sys,importlib.util
ROOT=Path(sys.argv[1]);REPO=Path(sys.argv[2]);OUT=REPO/'public/taverna/sprites';AUDIT=REPO/'.local-taverna/r18-sprites';AUDIT.mkdir(parents=True,exist_ok=True)
spec=importlib.util.spec_from_file_location('head_match',Path(__file__).with_name('alignment.py'));match=importlib.util.module_from_spec(spec);spec.loader.exec_module(match)
manifest=json.loads((ROOT/'manifesto-producao.json').read_text(encoding='utf-8-sig'))
entries=manifest['arquivos'];required=[f'{v}-{g}' for v in ['frente','perfil','costas'] for g in ['parado','andar','acenar','sentar']]+['frente-expressoes','perfil-expressoes']
approved=set(json.loads(Path(__file__).with_name('characters-r18.json').read_text()))
ids=sorted({a['id'] for a in entries if a.get('id') in approved and a['id']!='vico' and all(any(b.get('id')==a['id'] and f"{b.get('vista')}-{b.get('grupo')}"==k for b in entries) for k in required)})
oldconfig={c['id']:c for c in json.loads(Path(__file__).with_name('native-framing.json').read_text(encoding='utf-8-sig'))}
cachefile=AUDIT/'head-alignments.json';align=json.loads(cachefile.read_text()) if cachefile.exists() else {}
if not align:align=json.loads(Path(__file__).with_name('head-alignments-r18.json').read_text())
if len(sys.argv)>3:ids=[id for id in ids if id in sys.argv[3].split(',')]
# Frames drawn at another scale than their view's standing frame (see build-r4-entrega.py).
FIXES=json.loads(Path(__file__).with_name('scale-fixes-r18.json').read_text(encoding='utf-8'))
cached_ids=set(json.loads(Path(__file__).with_name('head-alignments.json').read_text()))
OUT.mkdir(parents=True,exist_ok=True)
W=H=384;BASE=340;DENSITY=2;catalog=[];stats=[]
def bbox(im):return match.bbox(im)
def clear_magenta(im):
 if all(im.getpixel(point)[3]==0 for point in [(0,0),(im.width-1,0),(0,im.height-1),(im.width-1,im.height-1),(im.width//2,0),(0,im.height//2)]):return im
 # Remove only magenta components connected to the outside; purple costumes remain intact.
 a=np.array(im);r,g,b=a[:,:,0].astype(int),a[:,:,1].astype(int),a[:,:,2].astype(int)
 mask=(r>150)&(b>150)&(r-g>80)&(b-g>80)&(a[:,:,3]>0)
 if not (mask[0].any() or mask[-1].any() or mask[:,0].any() or mask[:,-1].any()):return im
 parents=[];runs=[];previous=[];edges=[]
 def root(i):
  while parents[i]!=i:parents[i]=parents[parents[i]];i=parents[i]
  return i
 for y,line in enumerate(mask):
  delta=np.diff(np.r_[False,line,False].astype(np.int8));current=[]
  for lo,hi in zip(np.where(delta==1)[0],np.where(delta==-1)[0]):
   i=len(parents);parents.append(i);edges.append(y==0 or y==im.height-1 or lo==0 or hi==im.width)
   for left,right,j in previous:
    if right>=lo and left<=hi:parents[root(i)]=root(j)
   runs.append((y,int(lo),int(hi),i));current.append((lo,hi,i))
  previous=current
 outside={root(i) for i,e in enumerate(edges) if e}
 for y,lo,hi,i in runs:
  if root(i) in outside:a[y,lo:hi]=0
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
 key=entry['arquivo']
 if key not in source_cache:source_cache[key]=Image.open(ROOT/key).convert('RGBA')
 im=source_cache[key];cw,ch=entry['celula'];cell=clear_magenta(im.crop((index*cw,0,(index+1)*cw,ch)))
 native=oldconfig.get(id,{}).get('native',{}).get(Path(entry['arquivo']).name)
 if (cw,ch)==(1024,1296):
  canvas=Image.new('RGBA',(1024,1280));canvas.alpha_composite(cell,(0,-16));cell=canvas
 elif (cw,ch)!=(1024,1280) and native:
  pose=native['poses'][index];bounds=bbox(cell);cut=cell.crop(bounds)
  cut=cut.resize((round(cut.width*pose['scale']),round(cut.height*pose['scale'])),Image.Resampling.LANCZOS)
  cell=Image.new('RGBA',(1024,1280));cell.alpha_composite(cut,(round(512-(pose['cx']-bounds[0])*pose['scale']),1217-cut.height))
 cell.info['baseline']=1217 if cell.height==1280 else round(cell.height*.95)
 return cell
def stabilize(im,id,entry,index):
 arr=np.array(im);mask=arr[:,:,3]>80;b=bbox(im);anchor=im.width/2;floor=im.info['baseline'];centres=[]
 lo=max(0,round(anchor-262));hi=min(im.width,round(anchor+262))
 for y in range(b[1]+round((b[3]-b[1])*.50),b[1]+round((b[3]-b[1])*.78),3):
  xs=np.where(mask[y,lo:hi])[0]+lo
  if len(xs)>20:centres.append(float(np.median(xs)))
 centre=float(np.median(centres)) if centres else (b[0]+b[2])/2
 dx=round(anchor-centre);dy=0 if entry['grupo']=='comemorar' else floor-b[3]
 if entry['grupo']=='nocaute':dx=round(anchor-(b[0]+b[2])/2)
 canvas=Image.new('RGBA',im.size);canvas.alpha_composite(im,(dx,dy));canvas.info['baseline']=floor
 entry.setdefault('_translations',[]).append({'pose':index+1,'x':dx,'y':dy})
 return canvas
def fit(im,scale):
 b=bbox(im);anchor=im.width/2;floor=im.info['baseline'];left=W/2+(b[0]-anchor)*scale;top=BASE-(floor-b[1])*scale
 if min(left,top)<0 or left+(b[2]-b[0])*scale>W or top+(b[3]-b[1])*scale>H:raise ValueError(('clipped',b))
 resized=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)
 canvas=Image.new('RGBA',(W,H));canvas.alpha_composite(resized,(round(W/2-anchor*scale),round(BASE-floor*scale)));return canvas
for id in ids:
 source_cache={}
 table={f"{a['vista']}-{a['grupo']}":a for a in entries if a.get('id')==id};frames={};hashes=[]
 for entry in table.values():assert hashlib.sha256((ROOT/entry['arquivo']).read_bytes()).hexdigest()==entry['sha256'],entry['arquivo']
 bodies={}
 for key,entry in table.items():
  if entry['grupo'] in ['expressoes','olho'] or entry.get('bloqueada'):continue
  for i in range(entry['poses']):
   im=bodycell(id,entry,i)
   bodies[f'{key}-{i+1}']=stabilize(im,id,entry,i)

 b=bbox(bodies['frente-parado-1']);scale=84*DENSITY/(b[3]-b[1]);limits=[];fixes=FIXES.get(id,{})
 fixed=lambda name:fixes.get(name.replace('perfil-','direita-'),1.)
 for name,im in bodies.items():
  box=bbox(im);anchor=im.width/2;floor=im.info['baseline'];limits.extend([l/fixed(name) for l in [(W/2-3)/max(1,anchor-box[0]),(W/2-3)/max(1,box[2]-anchor),(BASE-3)/max(1,floor-box[1])]])
 # Canvas has more gesture margin, so weapons/wings do not shrink the character's ordinary body.
 scale=min([scale]+limits)
 for name,im in bodies.items():frames[name.replace('perfil-','direita-')]=fit(im,scale*fixed(name))
 for name,im in list(frames.items()):
  if name.startswith('direita-'):frames[name.replace('direita-','esquerda-')]=im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
 align.setdefault(id,{})
 for view,side in [('frente','frente'),('perfil','direita')]:
  sheet=clear_magenta(Image.open(ROOT/table[f'{view}-expressoes']['arquivo']).convert('RGBA'));heads=[clean_edge_fragments(sheet.crop((i*704,0,(i+1)*704,512))) for i in range(11)];heads=[h.crop(bbox(h)) for h in heads]
  body=bodies[f'{view}-parado-1']
  was_cached=view in align[id]
  if not was_cached:
   score,box=match.locate(body,heads[0]);align[id][view]={'score':score,'box':box};cachefile.write_text(json.dumps(align,indent=2))
  info=align[id][view];x,y,w,h=info['box'];shift=table[f'{view}-parado']['_translations'][0]
  # Existing cached head matches predate the root translations; new matches already use the stable body.
  if was_cached and id in cached_ids:x+=shift['x'];y+=shift['y']
  factor=h/heads[0].height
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
  eye=table.get(f'{view}-olho')
  if eye:
   sheet=clear_magenta(Image.open(ROOT/eye['arquivo']).convert('RGBA'));eyeheads=[sheet.crop((i*704,0,(i+1)*704,512)) for i in range(2)];eyeheads=[h.crop(bbox(h)) for h in eyeheads]
   for i,head in enumerate(eyeheads):
    factor=h/eyeheads[0].height;cut=head.resize((round(head.width*factor),round(head.height*factor)),Image.Resampling.LANCZOS)
    layer=Image.new('RGBA',body.size);layer.alpha_composite(cut,(round(x+w/2-cut.width/2),y+h-cut.height));pixels=np.array(layer);pixels[:,:,3]=np.minimum(pixels[:,:,3],np.array(body)[:,:,3]);merged=body.copy();merged.alpha_composite(Image.fromarray(pixels));merged.putalpha(body.getchannel('A'))
    frames[f'{side}-olho-{i+1}']=fit(merged,scale)
    if side=='direita':frames[f'esquerda-olho-{i+1}']=frames[f'{side}-olho-{i+1}'].transpose(Image.Transpose.FLIP_LEFT_RIGHT)
 aliases={}
 for side in ['frente','costas','direita','esquerda']:
  aliases[f'{side}-parado']=f'{side}-parado-1';aliases[f'{side}-passo-1']=f'{side}-andar-1';aliases[f'{side}-passo-2']=f'{side}-andar-3'
 aliases.update({'acenar-1':'frente-acenar-2','acenar-2':'frente-acenar-3','sentado-frente':'frente-sentar-2','sentado-costas':'costas-sentar-2','sentado-direita':'direita-sentar-2','sentado-esquerda':'esquerda-sentar-2'})
 name=id+'-r18';placements=[];px=py=rowheight=0;atlaswidth=2048
 for key,im in frames.items():
  bb=bbox(im);cut=im.crop(bb)
  if px+cut.width+2>atlaswidth:px=0;py+=rowheight+2;rowheight=0
  placements.append((key,cut,bb,px,py));px+=cut.width+2;rowheight=max(rowheight,cut.height)
 atlas=Image.new('RGBA',(atlaswidth,py+rowheight+2));data={'frames':{},'meta':{'image':name+'.png','size':{'w':atlas.width,'h':atlas.height},'scale':'1','density':DENSITY,'baseline':BASE,'bodyHeight':(b[3]-b[1])*scale/DENSITY,'revision':'r18'}}
 for key,cut,bb,x,y in placements:
  atlas.alpha_composite(cut,(x,y));data['frames'][key]={'frame':{'x':x,'y':y,'w':cut.width,'h':cut.height},'rotated':False,'trimmed':True,'spriteSourceSize':{'x':bb[0],'y':bb[1],'w':cut.width,'h':cut.height},'sourceSize':{'w':W,'h':H}}
 for alias,target in aliases.items():data['frames'][alias]=data['frames'][target]
 atlas.save(OUT/(name+'.png'),optimize=True);(OUT/(name+'.json')).write_text(json.dumps(data,ensure_ascii=False),encoding='utf-8')
 for e in table.values():
  f=ROOT/e['arquivo'];actual=hashlib.sha256(f.read_bytes()).hexdigest();assert actual==e['sha256'],str(f);hashes.append({'file':e['arquivo'],'sha256':actual})
 audit={'character':id,'revision':'r18','sourceManifestUpdated':manifest['atualizado'],'sources':hashes,'frames':len(frames),'density':DENSITY,'baseline':BASE,'frame':[W,H],'translations':{k:e.get('_translations',[]) for k,e in table.items()},'standingHeight':(b[3]-b[1])*scale/DENSITY,'scale':scale,'scaleFixes':fixes,'headAlignment':align[id],'composition':'alpha overlay; original body alpha never erased','mirroredLeft':True,'originalsPreserved':True}
 (OUT/(name+'-origem.json')).write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding='utf-8');stats.append(audit)
 contact=Image.new('RGB',(1536,768),'#a7b3b9');draw=ImageDraw.Draw(contact)
 for n,key in enumerate(['frente-parado-1','frente-expressao-2','frente-expressao-3','frente-expressao-8','direita-parado-1','direita-expressao-3','direita-expressao-8','costas-andar-2']):
  im=frames[key];contact.paste(im,((n%4)*384,(n//4)*384),im);draw.text(((n%4)*384+5,(n//4)*384+4),key,fill='black')
 contact.save(AUDIT/(id+'-conferencia.png'));print('BUILT',id,len(frames),scale,flush=True)
(AUDIT/'build-report.json').write_text(json.dumps({'updated':manifest['atualizado'],'characters':stats,'inputSheets':len(entries)},ensure_ascii=False,indent=2),encoding='utf-8')
print('COMPLETE',len(stats),flush=True)
