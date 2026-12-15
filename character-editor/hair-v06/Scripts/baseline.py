import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from ctx import *
import csv
sums=R/'base.json'
records={}
for tag in ['v04','v05']:
 for p in (path(tag),path(tag).with_suffix('.blend')):records[str(p.relative_to(root))]=digest(p)
for p in [src,X.parent/'v05/v05.npz',X.parent/'v04/Hair_Review.npz',ref/'v06/Brief.txt',ref/'RealTimeHair.zip',v5.parent/'FILES.tsv',*S.glob('*v04.py')]:
 records[str(p.relative_to(root))]=digest(p)
for row in csv.DictReader((v5.parent/'FILES.tsv').read_text('utf8').splitlines(),delimiter='\t'):
 p=v5.parent/row['Relative path']
 assert digest(p)==row['SHA256'],p.name
 records[str(p.relative_to(root))]=row['SHA256']
if sums.exists():assert read(sums)==records
else:put(sums,records)
print(len(records),digest(v5))
