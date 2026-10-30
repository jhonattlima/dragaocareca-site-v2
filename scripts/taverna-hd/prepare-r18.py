"""Build a reproducible, ignored input adapter from the preserved DC art archive.
Usage: python scripts/taverna-hd/prepare-r18.py D:/.../Assets-Personagens
"""
from pathlib import Path
from PIL import Image
import json,sys,os,subprocess
archive=Path(sys.argv[1]).resolve();repo=Path(__file__).resolve().parents[2]
destination=repo/'.local-taverna/r18-source';destination.mkdir(parents=True,exist_ok=True)
source=json.loads((archive/'manifest.json').read_text(encoding='utf-8-sig'))
groups={'parado':2,'andar':4,'acenar':3,'sentar':2,'beber':3,'comemorar':3,'falar':1,'combate':3,'dano':1,'nocaute':3,'conjurar':3,'tocar-musica':2,'manipular-bonecos':2,'transformar':2,'expressoes':11,'olho':2}
entries=[];skipped=[]
for item in source['arquivos']:
 name=item['nome_arquivo'];id=item['id']
 if id.startswith('_') or '-' not in name:continue
 view,group=name[:-4].split('-',1)
 if view not in ['frente','perfil','costas'] or group not in groups:
  skipped.append({'id':id,'file':name,'reason':'camada isolada sem corpo em camadas'});continue
 count=groups[group]
 with Image.open(archive/item['arquivo']) as im:w,h=im.size
 if w%count or (group in ['expressoes','olho'] and (w//count,h)!=(704,512)):
  skipped.append({'id':id,'file':name,'reason':'grade incompatível'});continue
 entries.append({'id':id,'vista':view,'grupo':group,'poses':count,'celula':[w//count,h],'arquivo':item['arquivo'],'sha256':item['sha256']})
(destination/'manifesto-producao.json').write_text(json.dumps({'atualizado':source.get('atualizado',source.get('data_consolidacao')),'arquivos':entries,'skipped':skipped},ensure_ascii=False,indent=2),encoding='utf-8')
link=destination/'personagens'
if not link.exists():
 if os.name=='nt':subprocess.run(['cmd','/c','mklink','/J',str(link),str(archive/'personagens')],capture_output=True,check=True)
 else:link.symlink_to(archive/'personagens',target_is_directory=True)
print(f'Adapter: {destination}; {len(entries)} source sheets. Originals preserved.')
