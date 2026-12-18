from PIL import Image,ImageChops
from pathlib import Path
import glob
Path('maps').mkdir(exist_ok=True)
for key in ['Head','Body','LowerBody','Shirt','Eyes']:
 mask=Image.open(glob.glob('assets/Textures/*_'+key+'_*MaskMap.png')[0])
 r,g,b,a=mask.split()
 sm=Image.open(glob.glob('assets/Textures/*_'+('Head' if key=='Body' else key)+'_MAT_MetallicSmoothness_'+dict(Body='V7_2',Head='V2',Eyes='V1').get(key,'V7')+'.png')[0])
 print(key,ImageChops.difference(sm.getchannel('A'),a).getextrema())
 ao=Image.open(glob.glob('assets/Textures/*_'+key+'_MAT_AO*.png')[0]) if key!='Eyes' else g
 Image.merge('RGB',(ao,ImageChops.invert(a),r)).save('maps/'+key+'.png',compress_level=2)
