from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json,time
def bbox(im):
 a=np.asarray(im)[:,:,3];y,x=np.where(a>80);return int(x.min()),int(y.min()),int(x.max()+1),int(y.max()+1)
def locate(body,head):
 # Analytical template alignment: one uniform scale, no changes to the original drawing.
 small=body.resize((128,160),Image.Resampling.NEAREST);ar=np.asarray(small,dtype=np.float32)/255
 b=bbox(body);best=(1e9,None)
 for ht in range(25,91,1):
  tw=max(8,round(ht*head.width/head.height));th=ht
  if tw>=126:continue
  temp=np.asarray(head.resize((tw,th),Image.Resampling.NEAREST),dtype=np.float32)/255
  yy,xx=np.mgrid[0:th:2,0:tw:2];yy=yy.ravel();xx=xx.ravel();val=temp[yy,xx];mask=val[:,3]>.6
  for y in range(max(0,b[1]//8-7),min(105,160-th),1):
   xs=np.arange(12,128-tw-8,1)
   if not len(xs):continue
   patches=ar[y+yy[None,:],xs[:,None]+xx[None,:]]
   # Compare silhouette and colors, including alpha to penalize a head floating above the body.
   alpha=np.abs(patches[:,:,3]-val[None,:,3]).mean(axis=1)
   color=np.abs(patches[:,mask,:3]-val[None,mask,:3]).mean(axis=(1,2))
   score=alpha*.25+color*.75
   k=int(score.argmin())
   if score[k]<best[0]:best=(float(score[k]),(int(xs[k])*8,y*8,tw*8,th*8))
 return best
