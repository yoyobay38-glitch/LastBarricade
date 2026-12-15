# Воспроизведение проверки V5

Для работы нужны Blender 5.0 с NumPy и обычный Python 3 с NumPy. Проверка выполнялась в Blender 5.0.1. Запускайте команды из папки stage-a-v5. Для запуска без GUI можно также использовать модуль bpy 5.0.1 в совместимом Python. Папка результатов должна отличаться от исходной. Скрипт записи не перезаписывает существующий BLEND.

~~~sh
mkdir -p rerun
v4=backup/V4_backup.blend
blender -b -t 3 --python-exit-code 1 -P scripts/measure5.py -- "$v4" rerun
blender -b -t 3 --python-exit-code 1 -P scripts/bends5.py -- "$v4" rerun
blender -b -t 3 --python-exit-code 1 -P scripts/extra5.py -- "$v4" rerun
blender -b -t 3 --python-exit-code 1 -P scripts/studio5.py -- "$v4" rerun save rerun/V5_Anthropometry.blend
blender -b -t 3 --python-exit-code 1 -P scripts/verify5.py -- "$v4" rerun rerun/V5_Anthropometry.blend
blender -b -t 3 --python-exit-code 1 -P scripts/studio5.py -- "$v4" rerun
python scripts/cohort5.py rerun
python scripts/tables5.py rerun
python scripts/centers5.py rerun
python scripts/plates5.py rerun
~~~

Для сверки уже выданного файла последним аргументом verify5.py можно передать V5_Anthropometry.blend из корневой папки. При новом сохранении бинарный хеш Blender может измениться. Сопоставляйте данные и матрицы из verification.json. При использовании модуля bpy замените префикс до имени файла скрипта на python.

cohort5.py получает публичную таблицу по закреплённому адресу. Для автономного расчёта передайте локальный CSV вторым аргументом или скопируйте готовый data/cohort.json в rerun/data вместо выполнения cohort5.py. Строки участниц в репозиторий не выводятся. Команда plates5.py создаёт автономный HTML. Для экспорта шести JPG с подписями добавьте параметр --jpg при наличии Playwright и Chromium в PATH.

В metrics.json координаты с суффиксом cm выражены в сантиметрах. У prop поля lo и hi, матрицы и исходная ширина ортокамер хранятся в единицах сцены для точного восстановления проекций. В bends.json объёмы patch_volume выражены в см³, median_radius в см. Варианты с суффиксом _off получены при временном отключении влияния ключей на несохранённой копии. Поле morphs в этих вариантах показывает вычисленные драйверами значения до блокировки влияния. В control.json находятся отдельные пробы равных углов. При оценке пальцев используйте hand_z_cm, поскольку поперечные лучи через основания могут пересечь соседний палец или общую ладонь. Внутренние диагностические поля knee_z_delta и ankle_z_delta измеряют расстояния до самых узких сечений. Для таблицы используются передний выступ и уровень бокового выступа из control.json.
