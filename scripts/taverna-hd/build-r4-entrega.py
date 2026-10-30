"""R18 atlases from an R4 pose delivery (a folder with manifesto.json and one folder per character),
for the characters that are not in the consolidated archive yet. Never modifies the delivery.
Usage: python scripts/taverna-hd/build-r4-entrega.py <delivery folder> <repo> [id,id,...]

Same output as build-r18.py (384 x 384 cells, density 2, feet on 340, standing height 84 x 2,
right profile mirrored to the left, expressions laid over the neutral body and clipped to it).
The delivery's sheets come from different rounds at different drawing scales, so each sheet gets
one uniform factor: upright poses (parado, andar, acenar, falar, beber) of every view match the front
height; the others (sentar, comemorar, combate, dano, nocaute) take the factor of the upright
sheets drawn at the same sheet height, the same round. Jumps keep their height above the floor.
"""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json,hashlib,sys,importlib.util,statistics
ROOT=Path(sys.argv[1]);REPO=Path(sys.argv[2]);OUT=REPO/'public/taverna/sprites';AUDIT=REPO/'.local-taverna/r18-sprites';AUDIT.mkdir(parents=True,exist_ok=True)
here=Path(__file__).parent
def load(name,file):
 spec=importlib.util.spec_from_file_location(name,here/file);mod=importlib.util.module_from_spec(spec);spec.loader.exec_module(mod);return mod
match=load('head_match','alignment.py')
# Frames measured against the standing frame of their view (whole silhouette overlap) and found drawn
# at another scale, with the multiplier that brings each back. Reviewed by eye, shared with build-r18.
FIXES=json.loads((here/'scale-fixes-r18.json').read_text(encoding='utf-8'))
manifest=json.loads((ROOT/'manifesto.json').read_text(encoding='utf-8-sig'))
PEOPLE=['anya','sr-composto','olziro','mr-flowers','pramex','ultra-mesmo','mana-francis']
# The dogs (Mollie, the cão do Pramex) only have parado, andar, sentar and deitar: no gestures, no faces.
PETS=['anya-yorkshire','pramex-cao']
ids=sys.argv[3].split(',') if len(sys.argv)>3 else PEOPLE+PETS
W=H=384;BASE=340;DENSITY=2
CW,CH,FLOOR,STAND=2560,1280,1217,720 # working canvas: wide for weapons; alignment.locate gets its central 1024 x 1280
UPRIGHT=['parado','andar','acenar','falar','beber']
def bbox(im):return match.bbox(im)
def components(mask):
 parent=[];runs=[];previous=[]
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
 return runs,find
def clear_magenta(im):
 # Only magenta connected to the outside; purple costumes stay.
 a=np.array(im);r,g,b=a[:,:,0].astype(int),a[:,:,1].astype(int),a[:,:,2].astype(int)
 mask=(r>150)&(b>150)&(r-g>80)&(b-g>80)&(a[:,:,3]>0)
 if not (mask[0].any() or mask[-1].any() or mask[:,0].any() or mask[:,-1].any()):return im
 runs,find=components(mask);outside={find(i) for y,lo,hi,i in runs if y==0 or y==im.height-1 or lo==0 or hi==im.width}
 for y,lo,hi,i in runs:
  if find(i) in outside:a[y,lo:hi]=0
 return Image.fromarray(a)
def clean_edge_fragments(im):
 # Scraps of the neighbouring pose at the cell's border; interior details stay.
 arr=np.array(im);runs,find=components(arr[:,:,3]>8);counts={}
 for y,a,b,i in runs:
  root=find(i);n,edge=counts.get(root,(0,False));counts[root]=(n+b-a,edge or a==0 or b==im.width)
 largest=max([v[0] for v in counts.values()] or [0]);rejected={k for k,(n,edge) in counts.items() if edge and n<largest*.08}
 for y,a,b,i in runs:
  if find(i) in rejected:arr[y,a:b]=0
 return Image.fromarray(arr)
def torso_centre(im,b):
 mask=np.array(im)[:,:,3]>80;centres=[]
 for y in range(b[1]+round((b[3]-b[1])*.50),b[1]+round((b[3]-b[1])*.78),3):
  xs=np.where(mask[y,b[0]:b[2]])[0]+b[0]
  if len(xs)>20:centres.append(float(np.median(xs)))
 return float(np.median(centres)) if centres else (b[0]+b[2])/2
def crown(cell,b):
 # Height of the top of the head over the feet, read in a band around the torso: a hand or a mug
 # raised beside or above the head does not count (the median column top in the band).
 mask=np.array(cell)[:,:,3]>80;cx=torso_centre(cell,b);half=max(2,round((b[3]-b[1])*.12))
 band=mask[:,max(0,round(cx-half)):round(cx+half)];tops=[int(np.argmax(col)) for col in band.T if col.any()]
 return b[3]-float(np.median(tops)) if tops else b[3]-b[1]
reduced={}
def fit(im,scale,name=''):
 # Only a pose that would not fit the frame (a long staff, a shot) is drawn smaller; the character
 # keeps its standing height everywhere else.
 b=bbox(im);room=min((W/2-3)/max(1,CW/2-b[0]),(W/2-3)/max(1,b[2]-CW/2),(BASE-3)/max(1,FLOOR-b[1]))
 if room<scale:reduced[name]=round(room/scale,3);scale=room
 resized=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.LANCZOS)
 canvas=Image.new('RGBA',(W,H));canvas.alpha_composite(resized,(round(W/2-CW/2*scale),round(BASE-FLOOR*scale)));return canvas
def refine(canvas,template,box):
 # alignment.locate measures the head in steps of 8 pixels; this looks again around its answer at half
 # resolution, in 1% steps of scale. Returns the score and the head's scale against the template.
 x0,y0,w0,h0=box;c=np.asarray(canvas.resize((CW//2,CH//2),Image.Resampling.BOX),dtype=np.float32)/255;best=(1e9,1.)
 for s in np.arange(.9,1.105,.01):
  th=max(4,round(h0*s/2));tw=max(4,round(th*template.width/template.height))
  t=np.asarray(template.resize((tw,th),Image.Resampling.BOX),dtype=np.float32)/255
  yy,xx=np.mgrid[0:th:2,0:tw:2];yy=yy.ravel();xx=xx.ravel();val=t[yy,xx];mask=val[:,3]>.6
  cx=round((x0+w0/2)/2-tw/2);cy=round((y0+h0/2)/2-th/2)
  for dy in range(-6,7):
   ys=cy+dy+yy
   if ys.min()<0 or ys.max()>=c.shape[0]:continue
   xs=np.arange(-6,7)[:,None]+cx+xx[None,:]
   if xs.min()<0 or xs.max()>=c.shape[1]:continue
   patches=c[ys[None,:],xs]
   score=np.abs(patches[:,:,3]-val[None,:,3]).mean(axis=1)*.25+np.abs(patches[:,mask,:3]-val[None,mask,:3]).mean(axis=(1,2))*.75
   if score.min()<best[0]:best=(float(score.min()),template.height/(th*2))
 return best
# Groups scaled pose by pose (standing and walking set the height; a fall turns the head).
PER_POSE=['acenar','falar','beber','comemorar','sentar','combate','dano','deitar']
stats=[]
for id in ids:
 sheets={f"{f['vista']}-{f['grupo']}":f for f in manifest['folhas'] if f['id']==id}
 assert sheets,f'{id}: not in the delivery'
 for f in sheets.values():assert hashlib.sha256((ROOT/f['arquivo']).read_bytes()).hexdigest()==f['sha256'],f['arquivo']
 # 1. Cut each pose out of its sheet (equal columns), magenta and neighbour scraps removed.
 cuts={}
 for key,f in sheets.items():
  if f['grupo']=='expressoes':continue
  sheet=Image.open(ROOT/f['arquivo']).convert('RGBA');cw=sheet.width//f['poses'];poses=[]
  for i in range(f['poses']):
   cell=clean_edge_fragments(clear_magenta(sheet.crop((i*cw,0,(i+1)*cw,sheet.height))));b=bbox(cell)
   poses.append((cell,b))
  cuts[key]=(f,poses,max(b[3] for _,b in poses))
 # 2. One factor per sheet.
 # (A dog's crown in profile would be its back: the dogs are measured whole.)
 crowns={key:[b[3]-b[1] if id in PETS else crown(cell,b) for cell,b in poses] for key,(f,poses,floor) in cuts.items()}
 height=lambda key:statistics.median(crowns[key])
 factors={}
 for view in ['frente','perfil','costas']:
  ref=height("frente-parado") # the three views stand equally tall
  for g in UPRIGHT:
   if f'{view}-{g}' in cuts:factors[f'{view}-{g}']=ref/height(f'{view}-{g}')
 base=STAND/height('frente-parado')
 # Sheets drawn new for this delivery already share the physical scale of the standing figure of their
 # view (every RELATORIO.md: hair, hood or head as the marker), pose by pose: they take its factor as
 # they are, when that standing sheet is new as well. Sheets kept from earlier rounds are measured.
 new=lambda key:sheets[key].get('origem')=='nova'
 trusted={key for key in cuts if new(key) and not key.endswith('-parado') and new(key.split('-')[0]+'-parado')}
 for key in trusted:factors[key]=factors[key.split('-')[0]+'-parado']
 for key,(f,poses,floor) in cuts.items():
  if key in factors:continue
  view=key.split('-')[0];h=Image.open(ROOT/f['arquivo']).height
  same=[factors[k] for k in factors if k.startswith(view) and abs(Image.open(ROOT/sheets[k]['arquivo']).height-h)<=8]
  if not same:same=[factors[k] for k in factors if abs(Image.open(ROOT/sheets[k]['arquivo']).height-h)<=8]
  if not same:
   near=min((k for k in factors if k.startswith(view)),key=lambda k:abs(Image.open(ROOT/sheets[k]['arquivo']).height-h))
   same=[factors[near]]
  factors[key]=statistics.median(same)
 # 3. Each pose on the working canvas: one scale per sheet, centred on the torso, feet on the floor
 #    (a jump keeps its lift above the sheet's lowest feet).
 def place(key,k,each=None):
  f,poses,floor=cuts[key];out=[]
  for i,(cell,b) in enumerate(poses):
   k=each[i] if each else k
   cut=cell.crop(b);cut=cut.resize((max(1,round(cut.width*k)),max(1,round(cut.height*k))),Image.Resampling.LANCZOS)
   centre=(b[0]+b[2])/2 if f['grupo']=='nocaute' else torso_centre(cell,b)
   lift=round((floor-b[3])*k) if f['grupo']=='comemorar' else 0
   x=round(CW/2-(centre-b[0])*k);y=FLOOR-lift-cut.height
   assert x>=0 and x+cut.width<=CW and y>=0,(id,key,i,x,y,cut.size)
   canvas=Image.new('RGBA',(CW,CH));canvas.alpha_composite(cut,(x,y))
   out.append((canvas,{'pose':i+1,'x':x,'y':y,'w':cut.width,'h':cut.height}))
  return out
 # Sitting, jumping, fighting and falling poses cannot be measured by height: the sheet's scale is
 # corrected so the head matches the head of the same view standing (median over its poses).
 edge=(CW-1024)//2;centre_of=lambda im:im.crop((edge,0,edge+1024,CH))
 templates={}
 for view in ['frente','perfil','costas']:
  body=place(f'{view}-parado',factors[f'{view}-parado']*base)[0][0];b=bbox(body)
  templates[view]=body.crop((b[0],b[1],b[2],b[1]+round((b[3]-b[1])*.36)))
 # Within one sheet the poses can come from different rounds, drawn at different scales, so some
 # groups also get one multiplier per pose: standing ones by the crown height, the others by the head,
 # relative to the rest of their sheet (the head match is steady within a sheet, not across sheets).
 # A pose drawn at another scale than the rest of its sheet is not found here: the head match is
 # fooled by a hood or a tilted head. Those poses are listed by hand in scale-fixes-r18.json (step 4).
 heads={};each={}
 for key in cuts:
  group=key.split('-',1)[1]
  if key in trusted:
   continue
  if group in UPRIGHT:
   if group in PER_POSE:each[key]=[height(key)/c for c in crowns[key]]
   continue
  view=key.split('-')[0];template=templates[view];found=[]
  for canvas,_ in place(key,factors[key]*base):
   score,box=match.locate(centre_of(canvas),template)
   ratio=refine(canvas,template,(box[0]+edge,box[1],box[2],box[3]))[1] if box and score<.16 else None
   found.append(ratio if ratio and .8<ratio<1.25 else None)
  matched=[c for c in found if c]
  if matched:
   correction=statistics.median(matched);heads[key]={'correction':correction,'matches':len(matched)}
   factors[key]*=correction
   if group in PER_POSE:each[key]=[c/correction if c else 1. for c in found]
  print(id,key,'head correction',heads.get(key),'per pose',[round(m,3) for m in each.get(key,[])],flush=True)
 bodies={};placement={}
 for key in cuts:
  k=factors[key]*base;poses=[k*m for m in each[key]] if key in each else None
  placement[key]={'factor':k,'head':heads.get(key),'perPose':poses,'poses':[]}
  for i,(canvas,where) in enumerate(place(key,k,poses)):bodies[f'{key}-{i+1}']=canvas;placement[key]['poses'].append(where)
 # 4. Into the 384 frame: standing height 84 x 2, times the frame's fix when it was drawn at another scale.
 b=bbox(bodies['frente-parado-1']);scale=84*DENSITY/(b[3]-b[1]);frames={};reduced.clear();fixes=FIXES.get(id,{})
 for name,im in bodies.items():side=name.replace('perfil-','direita-');frames[side]=fit(im,scale*fixes.get(side,1.),name)
 for name,im in list(frames.items()):
  if name.startswith('direita-'):frames[name.replace('direita-','esquerda-')]=im.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
 # 5. Expressions: the 11 heads over the neutral body, one scale, clipped to its silhouette.
 heads_at={}
 for view,side in [('frente','frente'),('perfil','direita')]:
  f=sheets.get(f'{view}-expressoes')
  if not f:continue
  sheet=clear_magenta(Image.open(ROOT/f['arquivo']).convert('RGBA'));cw=sheet.width//11
  heads=[clean_edge_fragments(sheet.crop((i*cw,0,(i+1)*cw,sheet.height))) for i in range(11)];heads=[h.crop(bbox(h)) for h in heads]
  body=bodies[f"{view}-parado-1"];edge=(CW-1024)//2;score,box=match.locate(body.crop((edge,0,edge+1024,CH)),heads[0]);x,y,w,h=box;x+=edge;heads_at[view]={"score":score,"box":[x,y,w,h]}
  print(id,view,'head',score,box,flush=True)
  factor=h/heads[0].height
  for i,head in enumerate(heads):
   cut=head.resize((round(head.width*factor),round(head.height*factor)),Image.Resampling.LANCZOS)
   layer=Image.new('RGBA',body.size);layer.alpha_composite(cut,(round(x+w/2-cut.width/2),y+h-cut.height))
   pixels=np.array(layer);pixels[:,:,3]=np.minimum(pixels[:,:,3],np.array(body)[:,:,3]);layer=Image.fromarray(pixels)
   merged=body.copy();merged.alpha_composite(layer);merged.putalpha(body.getchannel('A'))
   frames[f'{side}-expressao-{i+1}']=fit(merged,scale)
   if side=='direita':frames[f'esquerda-expressao-{i+1}']=frames[f'{side}-expressao-{i+1}'].transpose(Image.Transpose.FLIP_LEFT_RIGHT)
 aliases={}
 for side in ['frente','costas','direita','esquerda']:
  aliases[f'{side}-parado']=f'{side}-parado-1';aliases[f'{side}-passo-1']=f'{side}-andar-1';aliases[f'{side}-passo-2']=f'{side}-andar-3'
 aliases.update({'acenar-1':'frente-acenar-2','acenar-2':'frente-acenar-3','sentado-frente':'frente-sentar-2','sentado-costas':'costas-sentar-2','sentado-direita':'direita-sentar-2','sentado-esquerda':'esquerda-sentar-2'})
 aliases={alias:target for alias,target in aliases.items() if target in frames}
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
 audit={'character':id,'revision':'r18','delivery':str(ROOT),'sources':[{'file':f['arquivo'],'sha256':f['sha256'],'origin':f.get('origem')} for f in sheets.values()],'frames':len(frames),'density':DENSITY,'baseline':BASE,'frame':[W,H],'placement':placement,'scaleFixes':fixes,'standingHeight':(b[3]-b[1])*scale/DENSITY,'scale':scale,'headAlignment':heads_at,'reducedPoses':dict(reduced),'composition':'alpha overlay; original body alpha never erased','mirroredLeft':True,'originalsPreserved':True,'approvedByUser':False}
 (OUT/(name+'-origem.json')).write_text(json.dumps(audit,ensure_ascii=False,indent=2),encoding='utf-8');stats.append(audit)
 # Review sheet: every body pose of each view in a row, plus faces.
 rows=[[k for k in frames if k.startswith(v+'-') and 'expressao' not in k] for v in ['frente','direita','costas']]+[[f'frente-expressao-{i}' for i in range(1,12) if f'frente-expressao-{i}' in frames]]
 cols=max(len(r) for r in rows);sheet=Image.new('RGB',(cols*192,len(rows)*192),'#a7b3b9');draw=ImageDraw.Draw(sheet)
 for r,row in enumerate(rows):
  for c,key in enumerate(row):
   im=frames[key].resize((192,192),Image.Resampling.LANCZOS);sheet.paste(im,(c*192,r*192),im);draw.line([(c*192,r*192+170),(c*192+191,r*192+170)],fill='#7c8a90');draw.text((c*192+3,r*192+3),key.replace('direita-','perfil-'),fill='black')
 sheet.save(AUDIT/(id+'-conferencia.png'));print('BUILT',id,len(frames),round(scale,4),flush=True)
print('COMPLETE',len(stats),flush=True)
