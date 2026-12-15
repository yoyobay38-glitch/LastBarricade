"""Export palm-side and dorsal measurements from control.json. No mesh manipulation."""
from pathlib import Path
import sys,json,csv
out=Path(sys.argv[1])
r=json.loads((out/'data/control.json').read_text())
m=json.loads((out/'data/metrics.json').read_text())
with open(out/'Finger_Centers_V5.csv','w',encoding='utf-8-sig',newline='')as f:
 w=csv.writer(f,delimiter=';');w.writerow(['Сторона','Сустав','До ладонной поверхности, см','До тыльной поверхности, см','От центра хорды, см','Расстояние до ближайшей грани, см'])
 for sd in ('Left','Right'):
  for k,(a,b)in r['skin'][sd]['hand_z_cm'].items():
   assert min(a,b)>0
   w.writerow(['Л' if sd=='Left' else 'П',sd+'Hand'+k,*[('%.3f'%v).replace('.',',')for v in [a,b,abs(a-b)/2,m['centering_cm'][sd+'Hand'+k]['depth']]]])
