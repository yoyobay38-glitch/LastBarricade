# LAST BARRICADE · Лаборатория анимаций

Самостоятельная лаборатория на Three.js r180. Основная игра не импортирует этот каталог. Главный объект проверки — ZombieMale_AAB_BodyParts. Исходные ассеты и бинарные модели хранятся отдельно от публичного кода.

## Запуск

В готовом архиве Zombie_Lab.zip распакуйте файлы в одну папку и откройте Zombie_Animation_Lab.html в браузере с WebGL 2. Модели встроены в этот HTML. Пункт «Файлы» позволяет сохранить основной GLB.

Для запуска из ветки положите Zombie_Animated.glb и Zombie_BaseGeometry.glb рядом с HTML, выполните `python3 -m http.server 3000 --bind 127.0.0.1` из этой папки и откройте [лабораторию](http://127.0.0.1:3000/Zombie_Animation_Lab.html). Подключения к CDN нет. Сборка lab.js уже входит в ветку.

Клик по клипу сразу запускает его. Пробел переключает паузу, стрелки перемещают на один кадр. Мышь вращает камеру, колесо меняет дистанцию, правая кнопка сдвигает цель. После ручного управления кнопка с рамкой возвращает автоматический ракурс. «К камере» запускает прямой проход с возвратом в начало дорожки. В меню «Сценарии» доступны прерывания. Вторая модель использует материалы и клипы первой, отделение доступно на BodyParts в одиночном режиме.

## Воспроизведение сборки

Из каталога zombie-animation-lab. Проверенные версии включают Blender 4.3.2, Python 3 с numpy, scipy и Pillow, Node 24. В assets разместите два FBX и распакованные в одну папку Textures и Materials. В Animations/InPlace сохраните каталоги с PSA и props.txt. Скрипты рассчитаны на эту пару моделей и этот экспорт UModel.

```sh
mkdir -p release
python3 tools/maps.py
blender -b -noaudio -P tools/setup.py
python3 tools/build.py --basic
npm install
node tools/test.mjs basic
python3 tools/build.py
blender -b -noaudio -P tools/bake.py
blender -b -noaudio -P tools/reimport.py
node tools/test.mjs release
node tools/transitions.mjs release
cp release/Zombie_Animation_Catalog.json .
cp audit.json release/FBX_Audit.json
npm run build
cp -r fonts lab.js lab.css licenses.txt Zombie_Animation_Lab.html Zombie_Integration.js Zombie_Technical_Report.md release/
python3 tools/portable.py
```

Тесты в Node проверяют матрицы скелета и скиннинг без декодирования изображений. Для отдельного теста WebGL запустите HTTP-сервер в release на 3000, скопировав HTML также как index.html. Скрипту tools/bench.cjs требуются Playwright и Chromium в /usr/bin/chromium. Замеры зависят от машины.

## Контракт для будущей интеграции

```js
import { Zombie, bodyParts } from './Zombie_Integration.js';
const actor = new Zombie(gltf, catalog, {
  parts: bodyParts,
  cancelAttack: () => combat.cancelPendingAttack(),
  onRagdoll: ({model, bones, zone}) => physics.takePose(model, bones, zone),
  onLegLoss: (zone, actor) => ai.onLegLoss(zone, actor),
  selectLOD: (model, level, missing) => lod.select(model, level, missing)
});
scene.add(actor.model);
actor.play('IP_Run_Front');
actor.setSpeed(1.65);
actor.update(deltaSeconds);
actor.model.position.addScaledVector(direction, actor.velocity * deltaSeconds);
```

В примере combat, physics, ai и lod обозначают будущие адаптеры игры. Вызовы решения об уроне остаются снаружи. Варианты `actor.hit('head')`, `actor.hit('torso', {strong:true})`, `actor.hit('leg_l',{lethal:true})`. Метод `detach('forearm_l')` отдаёт статическую группу в мировых координатах для добавления в сцену. Владелец группы освобождает её геометрии, материалы общие. `registerCrawl(clip, speed)` принимает отдельный совместимый клип. В конце жизни экземпляра вызовите `actor.dispose()`. Исходные геометрии и материалы освобождаются при выгрузке общего набора.

В репозитории игра подключает старую версию Three.js. Перед фактической интеграцией потребуется согласовать загрузчик, модули и версию движка. Код этой ветки не подключает второй движок в игру.
