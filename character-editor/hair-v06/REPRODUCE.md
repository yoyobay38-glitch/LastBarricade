# Last Barricade · Проверка и пересборка волос v06 i10

## Автономный режим

Откройте REVIEW.html в современном браузере с поддержкой WebP. Выберите ракурс и перемещайте границу. Кнопка меняет v04 на v05. Листы открываются в полном размере. Внизу пять пар последовательностей по 48 кадров. Для свободного вращения откройте GLB в локальном просмотрщике glTF 2.0. Для проверки освещения загрузите BLEND. Сеть и npm для готовой галереи не нужны.

Из каталога, содержащего этот документ, выполните команды в PowerShell. Если Blender установлен в другом месте, поменяйте только первую строку.

```powershell
$blender = 'C:\Blender-5.3\blender.exe'
$python = Join-Path (Split-Path $blender) '5.3/python/bin/python.exe'
& $python -B Scripts/sums.py
& $blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P Scripts/isolate.py
```

Первая команда проверяет все файлы выдачи по SHA-256, в том числе обе модели, и размеры контейнеров WebP. Для проверки нужен Python 3.11+. Вторая требует Blender 5.3.0 с NumPy. Она собирает временное дерево из Inputs, Scripts и сохранённой внутри GLB двоичной части исходника. Проверяет SHA-256 входа, заново строит 13 карт и геометрию, затем отдельно применяет модуль из ZIP. Оба GLB должны совпасть с эталоном побайтно. Временное дерево очищается. Используйте тот же Blender, версии NumPy и zlib влияют на байты. Файл BLEND проверяется по хешу, повторное сохранение сцены не гарантирует равенства метаданных.

## Перенос на совместимую основу

Распакуйте Hair_v06_package.zip целиком в отдельный каталог. Из него запустите Python 3.11+ с NumPy. Не используйте режим -O.

```powershell
& $python -B transfer_v06.py 'D:\Project\Heroine_Eyes_Prototype_v04.glb' 'D:\Project\Hair_Test.glb'
```

Укажите свои пути. Выходной файл должен отсутствовать. Допускаются локальные правки нижней части тела на совместимом исходнике. Проверяются расположение мешей, скелет, inverse bind, топология, исходные волосы, глаза и позиции тела выше Y=0,78 м. Другие риги, ранее применённый патч и простая замена имени GLB не поддерживаются. Для отмены используйте входной файл. Любая новая основа требует повторения поз и проверки контактов.

## Рабочее дерево художественной разработки

Далее приведены команды для исходной рабочей папки Heroine_Hair_Upgrade с архивными моделями и диагностикой v04/v05. Они нужны для изменения направляющих или пересъёмки предыдущих версий. В Git доступны готовые сравнения и автономная сборка выше. Архивы прежних ассетов, фото, Blender и node_modules в поставку не входят.

Работайте в отдельной копии проекта. Сохраните Source/Heroine_Eyes_Prototype_v04.glb, Transfer/v04 и v05, Reports/v04 и v05, Textures/v04 и v05, старшие Output/v04_Review и v05_Review, общие Scripts/data_h.py, studio_finish_v04.py, game_v04.py, pose_v04.py и morph_v04.py. Положите этот каталог в Output/v06_Review. В папках Reports, Textures, Prototypes, Renders и Transfer нужна подпапка v06. Для сравнения с прежними версиями используйте их сохранённые данные. Не заменяйте исходный Reports/v06/base.json, он фиксирует защищённые файлы до работы. В режиме разработки Node использует три уже принятые зависимости, three@0.180.0 и playwright-core@1.56.1 в Scripts/v04, gltf-validator@2.0.0-dev.3.10 в Output/v05_Review/Scripts. Нужен также Edge с WebGL 2.

```powershell
# Из корня рабочей копии
$d = 'Output/v06_Review/Scripts'
function Invoke-HairBlender($scriptName, [string[]]$options) {
  & $blender -b --factory-startup --disable-autoexec --python-exit-code 1 -P "$d/$scriptName.py" -- @options
  if ($LASTEXITCODE) { throw $scriptName }
}
& $python -B "$d/atlas.py"
Invoke-HairBlender rebuild @('i10')
& $python -B "$d/publish.py"
node "$d/validate.cjs" v04 v05 v06
foreach ($tag in 'v04','v05','v06') {
  Invoke-HairBlender studio @($tag,'final')
  Invoke-HairBlender studio @($tag,'game')
}
Invoke-HairBlender audit @('v06')
Invoke-HairBlender poses @('v06')
Invoke-HairBlender pose_coverage @()
Invoke-HairBlender coverage @('v06')
Invoke-HairBlender measure @('v04','v05','v06')
foreach ($mode in 'full','section','outline') { node "$d/web.mjs" $mode v04 v05 v06 }
foreach ($mode in 'film','noaa') { node "$d/web.mjs" $mode v05 v06 }
node "$d/web.mjs" public v06
foreach ($step in 'verify','metrics','replay') { Invoke-HairBlender $step @() }
& $python -B "$d/package.py"
& $python -B "$d/inputs.py"
node "$d/web.mjs" sheets
node "$d/web.mjs" review
& $python -B "$d/evidence.py"
```

В режиме public загружается страница glTF Viewer, затем браузер переводится в офлайн до выбора GLB. Для полностью автономной сборки используйте isolate.py. Контрольные PNG и JSON хранятся по тегам. В режиме разработки publish.py останавливается при несовпадении уже существующей модели. Для новой редакции используйте новый каталог. После визуальной проверки обновите соответствующие отчёты, затем запишите новый манифест командой `& $python -B "$d/sums.py" --write` и проверьте его без --write.
