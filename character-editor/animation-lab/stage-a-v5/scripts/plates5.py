"""Static review sheets. Usage: python plates5.py <stage folder> [--jpg] (Playwright + Chromium for --jpg)."""
import json,numpy as np,sys,base64,os,math
from pathlib import Path
out=Path(sys.argv[1]).resolve();im=out/'images'
def load(s):return json.loads((out/'data'/(s+'.json')).read_text())
cams={**load('cameras'),**load('scale_camera')};m=load('metrics');A=m['arms'];folds=load('folds_cm');ref=load('cohort')['ansur'];cm=m['cm_per_unit']
amber='#ffb879';mint='#67e4da';ash='#f1f8f6';lime='#d0ed8b';pink='#ff5275';deep='#0e1c28'
def f(n,dec=2):return f'{n:.{dec}f}'.replace('.',',')
def img(tag):return '<img alt="'+tag+'" src="data:image/jpeg;base64,'+base64.b64encode((im/(tag+'.jpg')).read_bytes()).decode()+'">'
def line(a,b,c,width=2,dash=''):
 return f'<path d="M{a[0]:.1f} {a[1]:.1f}L{b[0]:.1f} {b[1]:.1f}" stroke="{c}" stroke-width="{width}" fill="none" stroke-dasharray="{dash}"/>'
def dot(p,c,r=5):
 return f'<circle cx="{p[0]:.1f}" cy="{p[1]:.1f}" r="{r}" fill="{c}" stroke="{deep}" stroke-width="2"/>'
def txt(x,y,text,c=ash,size=21,anchor='middle',bg=True):
 return f'<text x="{x:.1f}" y="{y:.1f}" fill="{c}" font-size="{size}" font-weight="600" font-family="Arial,sans-serif" text-anchor="{anchor}" stroke="{deep if bg else "none"}" stroke-width="5" stroke-linejoin="round" paint-order="stroke">{text}</text>'
def horiz(a,b,y,text,c,size=21):
 x,x2=sorted([a[0],b[0]])
 return line((x,y),(x2,y),c)+''.join(line(p,(p[0],y),c,1.3,'4 4')+line((p[0],y-6),(p[0],y+6),c,2)for p in (a,b))+txt((x+x2)/2,y-9,text,c,size)
def vert(a,b,x,text,c,size=21):
 return line((x,a[1]),(x,b[1]),c)+''.join(line(p,(x,p[1]),c,1.3,'4 4')+line((x-6,p[1]),(x+6,p[1]),c) for p in (a,b))+txt(x,(a[1]+b[1])/2+7,text,c,size)
def project(tag):
 j=cams[tag];M=np.array(j['matrix']);w,h=j['w'],j['h'];k=w/j['width']
 def pt(p):
  x,y=(M@np.r_[p,1.])[:2]
  return (w/2+k*x,h/2-k*y)
 return pt
def layer(tag,mode):
 if not mode:return ''
 j=cams[tag];w,h=j['w'],j['h'];pt=project(tag);pts=j['bones'];s=f'<svg viewBox="0 0 {w} {h}">'
 def xy(n):return pt(pts[n][0])
 def pos(p):return pt(np.array(p)/cm)
 if mode in ('bones','hand'):
  for name,(a,b)in pts.items():
   if mode=='hand' and ('Hand' not in name or name.endswith('4') or name.endswith('Hand')):continue
   c=mint if name.startswith('Left') else amber if name.startswith('Right') else '#cbabff' if name.startswith(('tripo','bone')) else lime
   r=4 if mode=='hand' else 1.6 if 'Hand' in name or name.startswith(('tripo','bone')) else 4
   s+=line(pt(a),pt(b),deep,r+2.5)+line(pt(a),pt(b),c,r)+dot(pt(a),c,r*1.65)
  if mode=='hand':
   sd='Left' if tag.startswith('left') else 'Right';c=mint if sd=='Left' else amber
   for k,v in A[sd]['digits'].items():
    tip=pos(v['tip']);s+=dot(tip,lime,6)+dot(xy(sd+'Hand'+k+'4'),ash,4)
    t=xy(sd+'Hand'+k+'2');s+=txt(t[0],t[1]-20,f(v['longitudinal']),ash,23)
   s+=dot(xy(sd+'Hand'),c,9)
 if mode=='arm':
  tips=[];piv=[]
  for sd,c in [('Left',mint),('Right',amber)]:
   t=[xy(sd+n)for n in ('Arm','ForeArm','Hand','HandMiddle4')];piv.append(t[0])
   s+=txt((t[0][0]+t[-1][0])/2,124,'ЛЕВАЯ РУКА' if sd=='Left' else 'ПРАВАЯ РУКА',c,20)
   for a,b,n in zip(t,t[1:],('Arm','ForeArm','hand_rig')):
    s+=line(a,b,deep,6)+line(a,b,c,3)+horiz(a,b,216,f(A[sd][n]),c,23)
   s+=''.join(dot(v,c,6)for v in t)
   q=m['points_cm'][sd];t2=[pos(q[n])for n in ('shoulder','elbow','wrist')]+[pos(A[sd]['digits']['Middle']['tip'])];tips.append(t2[-1])
   for a,b,n in zip(t2,t2[1:],('surface_upper','surface_fore','surface_hand')):s+=horiz(a,b,382,f(A[sd][n]),lime,23)
   s+=''.join(dot(v,lime,5)for v in t2)
  s+=horiz(*tips,460,'Размах по коже   134,98 см',ash,24)
  s+=horiz(*piv,322,'22,48',ash,21)
  s+=vert(pt((0,0,1)),pt((0,0,0)),48,'170',ash,25)
  s+=txt(108,610,'Центры рига',mint,24,'start')+txt(108,645,'Проекция по коже',lime,24,'start')
  s+=txt(108,701,'Все длины в см',ash,21,'start')
 if mode=='scale':
  s+=vert(pt((0,0,1)),pt((0,0,0)),105,'170,00',mint,27)
  s+=vert(pt((.313,0,120/cm)),pt((.313,0,0)),808,'120,00',lime,25)
  y=pt((0,0,m['prop']['length']/cm))[1]
  s+=line((590,y),(788,y),amber,3,'7 5')+txt(612,y-12,'V4 · 101,09',amber,22,'start')
  s+=txt(690,304,'V5 · 120,00',lime,24)
 if mode=='fold':
  key={'front':'neutral','knee':'step'}.get(tag,tag.split('_')[0])
  for xyz in folds[key]:
   x,y=pos(xyz);s+=f'<circle cx="{x:.1f}" cy="{y:.1f}" r="2.8" fill="{pink}" opacity=".72"/>'
 if mode=='legs':
  s+=vert(pt((0,0,1.)),pos(m['body']['head_base']),155,'22,69',mint)
  s+=vert(pos(m['body']['notch']),pos(m['body']['crotch']),91,'55,43',lime)
  s+=vert(xy('LeftUpLeg'),xy('LeftLeg'),561,'39,04',mint)
  s+=vert(xy('LeftLeg'),xy('LeftFoot'),561,'44,51',mint)
  s+=vert(pos(m['body']['crotch']),pt((0,0,0)),126,'88,44',lime)
  for n in ('LeftUpLeg','LeftLeg','LeftFoot'):s+=dot(xy(n),mint)
  for z,sz in [(127.2,23.54),(84,36.63)]:
   s+=horiz(pos((-sz/2,0,z)),pos((sz/2,0,z)),pos((0,0,z))[1],f(sz),ash)
 return s+'</svg>'
def panel(tag,mode,title,subtitle):
 return '<figure><div class="art">'+img(tag)+layer(tag,mode)+'</div><figcaption><b>'+title+'</b>'+subtitle+'</figcaption></figure>'
def grid(*li):return f'<div class="grid c{len(li)}">'+''.join(li)+'</div>'
def p(*a):return panel(*a)
def table(headers,rows):
 return '<table><thead><tr>'+''.join('<th>'+v+'</th>'for v in headers)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+str(c)+'</td>'for c in t)+'</tr>'for t in rows)+'</tbody></table>'
def sidebox(title,html):return '<aside><h3>'+title+'</h3>'+html+'</aside>'
def graph():
 g=''
 for n,v,key in [('Размах рук',134.98,'span'),('Ширина по дельтам',32.83,'bideltoidbreadth'),('Плечо',17.68,'acromionradialelength'),('Предплечье',18.90,'radialestylionlength'),('Кисть',17.75,'handlength'),('Ширина таза',36.63,'hipbreadth'),('Стопа',24.77,'footlength')]:
  a,b,c=ref[key];q=lambda x:(x/b-.4)*125
  g+=f'<div class="item"><div>{n} <b>{f(v)}</b></div><div class="bar"><span style="left:{q(a)}%;width:{q(c)-q(a)}%"></span><i style="left:{q(v)}%"></i></div><small>P5–P95　{f(a)} – {f(c)} см</small></div>'
 return sidebox('Сопоставление с ANSUR II', '<p>Зелёная точка — модель. Голубая полоса — центральные 90% выборки. Белая линия — медиана.</p>'+g)
pages=[]
def sheet(n,title,note,art,end):
 pages.append((n,title,f'<section id="{n}"><header><b>LAST BARRICADE <i>/</i> STAGE A <i>/</i> V5</b><span>АНТРОПОМЕТРИЯ　·　0{len(pages)+1} / 06</span></header><h2>{title}</h2><p>{note}</p>'+art+'<footer>'+end+'</footer></section>'))
sheet('Proportions','Размах рук и длина сегментов','Сверху показаны расстояния между суставами рига. Снизу — продольные размеры по внешним ориентирам.',
 '<div class="split">'+p('T','arm','Т-поза · рост 170 см','Плечо / предплечье / кисть. Число между плечами — расстояние между центрами суставов.')+graph()+'</div>',
 'ANSUR II · 249 женщин 18–55 лет, рост 168–172 см. Для парных наружных размеров показано среднее двух сторон. Ориентиры на сетке приближённые.')
sheet('Neutral','Контур и размеры тела','Ортографические камеры с общим масштабом. Положение стоп и рук одинаковое во всех трёх видах.',
 grid(p('front','legs','Спереди','Размеры в см. Голова, корпус, ширина груди и таза, ноги.'),p('side','','Профиль','Длина стопы 24,79 см слева и 24,75 см справа.'),p('back','','Сзади','Наружная ширина по дельтам около 32,83 см.')),
 'Бирюзовые точки на ноге отмечают центры суставов. Длины бедра и голени измерены в 3D. Зелёные линии показывают вертикальные размеры по поверхности.')
sheet('Skeleton','Скелет и центры суставов','Проекция реальных координат 72 костей. Бирюзовый — левая сторона героини, оранжевый — правая. Фиолетовым показан риг волос.',
 grid(p('front','bones','Спереди','Круги обозначают начала костей.'),p('side','bones','Сбоку','Отображены также кости дальней стороны.'),p('front','fold','Складки без реквизита','Розовые точки отмечают 530 пар пересекающихся треугольников.')),
 'В 529 парах центры пересечений лежат в зонах плеч. Соседние треугольники и совпадающие вершины UV-швов исключены. Одна складка даёт много пар.')
if 'left_hand'in cams and 'right_hand'in cams:
 rows=[]
 for t,k in zip(['Большой*','Указательный','Средний','Безымянный','Мизинец'],['Thumb','Index','Middle','Ring','Pinky']):
  rows.append([t]+[f(A[s]['digits'][k][col])for col in ('chain','longitudinal') for s in ('Left','Right')])
 sheet('Hands','Кисти и фаланги','Все размеры в см. Белые точки — конечные узлы, зелёные — крайние точки кожи. Цифры у пальцев показывают продольную длину по сетке.',
 grid(p('left_hand','hand','Левая кисть','Ширина ладони 8,60 см. Длина кисти 17,78 см.'),p('right_hand','hand','Правая кисть','Ширина ладони 8,63 см. Длина кисти 17,72 см.'))+table(['Палец','Риг · Л','Риг · П','Поверхность · Л','Поверхность · П'],rows),
 '* Для большого пальца начало цепи находится в ладони. Длина от этого узла включает часть пясти. Сопоставление с длиной свободного пальца некорректно.')
if all(t in cams for t in ['e45','e90','e45_elbow','e90_elbow','step','knee']):
 sheet('Deformation','Сгибание без реквизита','Углы в подписях измерены по направлениям костей. На крупных планах отмечены центры пересечений, в том числе с обратной стороны.',
 grid(p('e45','','Локти · 50,5° / 53,5°','Внутри локтевых зон пересечений нет.'),p('e90','','Локти · 95,3° / 98,3°','В локтевых зонах 197 и 249 пар.'),p('step','','Сгиб левого колена · 68,3°','В зоне колена 11 пар.'))+
 grid(p('e45_elbow','fold','Левый локоть · 50,5°','Изменение локального объёма −2,4%.'),p('e90_elbow','fold','Левый локоть · 95,3°','Изменение локального объёма −8,1%.'),p('knee','fold','Левое колено · 68,3°','Изменение локального объёма −8,8%.')),
 'Отдельный контроль при точном сгибе 90° с обеих сторон дал −7,5% слева и −11,7% справа. Участки сетки замкнуты одинаковыми границами во всех позах.')
sheet('Scale','Калибровка сцены','Обе модели стоят на одной нулевой плоскости. Длины указаны в сантиметрах. Волосы выше верхней точки головы.',
 '<div class="split">'+p('scale','scale','Сравнительная сцена V5','Копия игрового реквизита показана вертикально для измерения.')+sidebox('Масштаб и отклонение','<div class="big">−18,91 см</div><p>Разница исходной V4 с утверждённой длиной 120 см.</p>'+table(['Параметр','V4','V5'],[['Рост','170','170'],['Длина','101,09','120,00'],['Доля роста','59,47%','70,59%'],['Масштаб узла','1,4500','1,7212']])+'<p>Оранжевая отметка показывает исходную длину V4 от той же плоскости. Увеличение копии по трём осям составляет 18,70%.</p><p>В исходной сцене V4 и резервной копии сохранены прежние трансформации.</p>')+'</div>',
 '1 единица сцены = 170 см. Проверены мировые координаты вершин видимых сеток с учётом всех родительских преобразований.')
html='''<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Last Barricade · V5</title><style>
*{box-sizing:border-box}body{margin:0;background:#080e13;font:18px/1.46 Arial,sans-serif;color:#f1f5f8}nav,main{max-width:1520px;margin:auto}nav{display:flex;flex-wrap:wrap;gap:14px;padding:22px}a{color:#8ce4df;text-decoration:none;padding:6px}section{background:#101a23;padding:30px 36px;margin-bottom:24px}header{font-weight:bold;font-size:15px;letter-spacing:2px;display:flex;justify-content:space-between;color:#91ded9}header span{color:#b3c5d3}header i{padding:0 10px;color:#577283}h2{font-size:38px;line-height:1.16;letter-spacing:-.7px;margin:17px 0 7px}p,footer{margin:6px 0 21px;color:#bdcdd7}footer{margin:19px 0 0;font-size:16px;border-top:1px solid #394858;padding-top:16px}.split,.grid{display:grid;gap:16px;grid-template-columns:1.7fr 1fr}.c3{grid-template-columns:repeat(3,minmax(0,1fr))}.c2{grid-template-columns:repeat(2,minmax(0,1fr))}.grid+.grid{margin-top:16px}figure,aside{margin:0;border-radius:8px;overflow:hidden;background:#1a2731}aside{padding:25px}aside h3{margin:0 0 8px;font-size:24px}aside p{font-size:17px;margin:16px 0}.art{position:relative}.art img,.art svg{width:100%;display:block}.art svg{position:absolute;inset:0;height:100%}figcaption{font-size:16px;padding:13px 15px;color:#bfced9}figcaption b{font-size:19px;color:#f2f6f7;display:block;margin-bottom:3px}.item{margin:22px 0}.item b{float:right;color:#d0ed8b}.bar{position:relative;height:9px;border-radius:3px;background:#0e1821;margin:11px 0 5px}.bar span{display:block;position:absolute;top:0;height:9px;border-radius:3px;background:#468da3}.bar i{position:absolute;top:-3px;background:#d0ed8b;border-radius:50%;height:15px;width:15px;margin-left:-7px;box-shadow:0 0 0 2px #101a23}.bar:before{content:"";position:absolute;left:75%;width:2px;background:#fff;height:19px;top:-5px;z-index:1}small{color:#b5c7d3;font-size:15px}.big{font-size:51px;line-height:1.3;margin:32px 0 7px;color:#ffbe87}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;margin:20px 0}td,th{padding:9px 10px;border-bottom:1px solid #374957;text-align:right}th{font-size:16px;color:#99dfd7}td:first-child,th:first-child{text-align:left}
@media(max-width:980px){.split{display:block}aside{margin-top:12px}section{padding:14px}h2{font-size:29px}header{font-size:12px;letter-spacing:1px}.grid{gap:9px}}@media(max-width:680px){.grid{display:block}figure{margin-bottom:13px}body{font-size:16px}table,th{font-size:12px;overflow-wrap:anywhere;table-layout:fixed}td,th{padding:6px 2px}header span{text-align:right}aside{padding:13px}.big{font-size:37px}}
</style><nav>'''+''.join(f'<a href="#{n}">{i:02} · {title}</a>'for i,(n,title,_)in enumerate(pages,1))+'''</nav><main>'''+''.join(s for n,t,s in pages)+'</main></html>'
(out/'Review_V5.html').write_text(html,encoding='utf8')
if '--jpg' in sys.argv:
 import functools,http.server,threading,shutil
 from playwright.sync_api import sync_playwright
 srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(out)))
 threading.Thread(target=srv.serve_forever,daemon=True).start()
 with sync_playwright()as api:
  browser=api.chromium.launch(executable_path=shutil.which('chromium'),headless=True,args=['--disable-dev-shm-usage','--disk-cache-size=1000000'])
  page=browser.new_page(viewport=dict(width=1500,height=1200))
  page.goto(f'http://127.0.0.1:{srv.server_port}/Review_V5.html')
  page.evaluate('Promise.all(Array.from(document.images,x=>x.decode()))')
  for panel in page.locator('section').all():
   tag=panel.get_attribute('id');print(tag,panel.bounding_box(),flush=True)
   panel.screenshot(path=str(im/(tag+'.jpg')),quality=95)
  page.set_viewport_size(dict(width=390,height=844))
  print('Mobile',page.evaluate('document.documentElement.scrollWidth'))
  browser.close()
 srv.shutdown()
