"""Generate Russian CSV and Markdown from Blender measurements and cohort percentiles."""
import json,sys,csv
from pathlib import Path
out=Path(sys.argv[1])
def read(k):return json.loads((out/'data'/(k+'.json')).read_text())
m=read('metrics');a=m['arms'];b=m['body'];ctrl=read('control');ref=read('cohort');ranges={**ref['ansur'],**ref['fingers']}
j=read('bends');d=j['poses']
rows=[];lines=['# V5 · Размеры модели и ориентиры','', 'Длины приведены в сантиметрах. Л / П — стороны героини. В столбцах A и A* центральная величина — медиана, границы — P5 и P95 для 249 женщин ANSUR II ростом 168–172 см. Звёздочка означает различие методик или поз. В F* указаны среднее и расчётная полоса ±1,645 SD для 88 взрослых женщин без отбора по росту. Для больших пальцев ориентиры различаются, поэтому разница в длине неинтерпретируема. R — измерение модели без прямого антропометрического аналога. Δ — размер модели минус ориентир. Границы описывают выборку, не задают медицинскую норму.','', '[Источники и методика](Report_V5.md#sources) · [Числа в CSV](Measurements_V5.csv)']
sides=['Left','Right']
def tab(t):
 lines.extend(['','## '+t,'','| Показатель | V5 | Центр | Диапазон | Δ | Ист. | Интерпретация |','|---|---:|---:|---:|---:|:---:|---|'])
def fmt(x,sign=False):
 if x is None:return '—'
 if isinstance(x,list):return ' / '.join(fmt(v,sign)for v in x)
 if abs(x)<.005:x=0.
 return (('%+.2f' if sign else '%.2f')%x).replace('.',',')
def row(name,val,key,note,src='A*',unit='см'):
 if type(val)==str:val=[a[s][val]for s in sides]
 val=val if type(val)==list else [val]
 lo,med,hi=ranges[key] if key else [None]*3
 dif=[v-med if med!=None and key!='Thumb' else None for v in val]
 interval='—' if not key else fmt(lo)+'–'+fmt(hi)
 if not key:src='R'
 lines.append('| '+' | '.join([name,fmt(val),fmt(med),interval,fmt(dif,True) if dif[0]!=None else '—',src,note])+' |')
 for i,v in enumerate(val):rows.append([name,('Л','П')[i]if len(val)==2 else '—',unit,fmt(v),fmt(med),fmt(lo),fmt(hi),fmt(dif[i],True),src,key or '',note])
tab('Размах, плечи и руки')
row('Рост',170,'stature','Задан как калибровка','A')
row('Размах по коже',b['span'],'span','Выраженный дефицит. Ниже минимума группы','A*')
row('Размах / рост, %',b['span']/1.7,'span_pct','Δ в процентных пунктах','A*','%')
row('Размах по терминальным узлам',b['span_rig'],None,'Близок к кончикам на сетке')
row('Расчётный предел размаха',b['upper_bound'],None,'Фиксированы центры плеч и форма кистей')
row('Между центрами плеч',b['centres'],None,'Внутренние точки рига')
row('Между гребнями плеч',b['crest'],'biacromialbreadth','Приближение по верхнему контуру Т-позы')
row('Ширина по дельтам',d['neutral']['shoulder_envelope'],'bideltoidbreadth','Узкая даже при небольшом отведении рук')
row('Плечо по центрам','Arm',None,'Плечевой сустав → локоть')
row('Плечо по поверхности','surface_upper','acromionradialelength','Выраженно короткое, ориентиры оценочные')
row('Предплечье по центрам','ForeArm',None,'Асимметрия осей рига')
row('Предплечье по поверхности','surface_fore','radialestylionlength','Короче выборки')
row('Плечо / предплечье по поверхности','arm_ratio','upper_ratio','Малая доля плеча','A*','раз')
row('Кисть по ригу','hand_rig',None,'Запястье → Middle4')
row('Кисть от центра запястья','hand_hybrid',None,'До кожи кончика III пальца')
row('Кисть по поверхности','surface_hand','handlength','В нижней части интервала')
row('Ладонь по поверхности','palm_length','palmlength','Оценка до проекции Middle1')
row('Ширина ладони','palm_width','handbreadth','На верхней границе, пальцы разведены')
row('Между основаниями II и V','palm_center_width',None,'Внутренний поперечник')
row('Вся рука по центрам','rig_total',None,'Включая кисть до Middle4')
row('Вся рука по поверхности','surface_total','total_arm','Сумма трёх продольных проекций')
tab('Пальцы')
for k,t in zip(['Thumb','Index','Middle','Ring','Pinky'],['Большой','Указательный','Средний','Безымянный','Мизинец']):
 vals=lambda field:[a[s]['digits'][k][field]for s in sides]
 row(t+' · по ригу',vals('chain'),None,'Сумма трёх отрезков 1→4')
 row(t+' · по поверхности',vals('longitudinal'),k,'Основание в ладони. Несовпадающие ориентиры'if k=='Thumb' else 'В полосе F*, метод приблизительный','F*')
 row(t+' · узел 4 до кончика',vals('tip_delta'),None,'Смещение до крайней точки вдоль пальца')
row('Большой от второй точки',[ctrl['skin'][s]['thumb_distal_cm']for s in sides],None,'Проверка чувствительности к выбору основания')
tab('Голова, корпус, ноги')
row('Высота головы',b['crown_chin'],None,'От подбородка до макушки. Head length в ANSUR — глубина')
row('Шея по ригу',b['neck_bone'],None,'Neck → Head')
row('Шея спереди',b['neck_visible'],None,'Высота открытого участка до основания шеи')
row('Туловище по ригу',b['trunk_bones'],None,'Прямая Hips → Neck')
row('Туловище по высоте спереди',b['trunk_front'],'trunk','Внутри интервала. Ориентиры оценочные')
row('Ширина грудной клетки',b['chest_width'],'chestbreadth','Малая наружная ширина, дыхание не моделируется')
row('Таз по внешнему контуру',b['hip_width'],'hipbreadth','Близок к медиане')
row('Высота промежности',b['crotch_height'],'crotchheight','Высокая граница с учётом одежды')
row('Высота промежности / рост, %',b['crotch_pct'],'crotch_pct','Относительно длинные ноги','A*','%')
row('Высота тазобедренного узла / рост, %','leg_ratio','leg_pct','Узел расположен внутри, поверхностный ориентир отличается','A*','%')
row('Бедро по ригу','UpLeg',None,'Центр бедра → колено')
row('Голень по ригу','Leg',None,'Колено → голеностоп')
for key,name,analog,note in [('hip_knee','От бедра до выступа колена','thigh','Уровень бедра по ригу, колена по коже'),('knee_ankle','От колена до выступа лодыжки','shin','Приближённо у верхней границы'),('knee_front','Уровень переднего выступа колена','kneeheightmidpatella','Высоко, контур совпадает с уровнем сгиба'),('ankle_bulge','Уровень выступа лодыжки','lateralmalleolusheight','Поперечный максимум, ориентир приблизительный')]:
 row(name,[ctrl['skin'][s][key]for s in sides],analog,note)
row('Стопа по поверхности','foot_length','footlength','В пределах выборки')
row('Стопа по ригу','foot_rig',None,'Сумма до Toe_End, пятка не входит')
tab('Центры и масштаб')
for k,n in [('Arm','Плечо'),('ForeArm','Локоть'),('Hand','Запястье'),('UpLeg','Бедро'),('Leg','Колено'),('Foot','Голеностоп')]:
 row(n+' · до поверхности',[m['centering_cm'][s+k]['depth']for s in sides],None,'Кратчайшее расстояние от центра сустава')
for k,n in [('ForeArm','Локоть'),('Hand','Запястье')]:
 row(n+' · смещение поперёк',[m['centering_cm'][s+k]['offset']for s in sides],None,'От центра двух хорд поперечного сечения')
for k,n in [('elbow_x_delta','Локоть'),('wrist_x_delta','Запястье')]:
 row(n+' · смещение вдоль',k,None,'От минимума сечения, плюс в сторону пальцев')
ranges['prop']=[120,120,120]
row('Реквизит V4',m['prop']['length'],'prop','Задано по проекту, без антропометрического интервала','ТЗ')
row('Реквизит V5',read('verification')['prop_cm'],'prop','Только сравнительная сцена','ТЗ')
(out/'Measurements_V5.md').write_text('\n'.join(lines)+'\n')
with open(out/'Measurements_V5.csv','w',encoding='utf-8-sig',newline='')as f:
 w=csv.writer(f,delimiter=';');w.writerow(['Показатель','Сторона','Единица','Размер','Центр','Нижняя граница','Верхняя граница','Разница','Источник','Переменная','Интерпретация']);w.writerows(rows)
print('Rows',len(rows))
