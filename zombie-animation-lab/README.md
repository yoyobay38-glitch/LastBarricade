# LAST BARRICADE · Zombie Animation Lab 2

Изолированный стенд на Three.js r180 и Jolt Physics 1.1.2. Основная модель ZombieMale_AAB_BodyParts. В каталоге 71 утверждённый клип, 12 вариантов ползания и падение LB_Collapse. Ветка не подключает лабораторию к игре. Код утверждённой версии сохранён в коммите `25fdf32`. Бинарные модели и исходные ассеты поставляются отдельно от публичного репозитория.

## Запуск

В поставке откройте **Zombie_Animation_Lab.html** из распакованного архива в браузере с WebGL 2 и WebAssembly. Обе модели, физика и шрифты встроены. В веб-версии ссылка «Версия 1» открывает предыдущий стенд из подкаталога v1.

Для разработки положите Zombie_Animated.glb версии 2 и Zombie_BaseGeometry.glb рядом с HTML из ветки. Выполните `python3 -m http.server 3000 --bind 127.0.0.1` в папке zombie-animation-lab и откройте [лабораторию](http://127.0.0.1:3000/Zombie_Animation_Lab.html). Сборка lab.js уже входит в ветку. Для меню загрузок нужны дополнительные файлы поставки.

- Пробел переключает паузу, стрелки меняют кадр. Мышь управляет камерой, значок рамки возвращает автоматический ракурс.
- Выберите клип и кадр, укажите направление и импульс, нажмите **K**. Повторное нажатие передаёт импульс грудной клетке. На паузе стрелка вправо продвигает физику на 1/30 с. Перемотка доступна только до смерти. Выключатель физики замораживает тела. **R** сбрасывает сцену.
- В разделе потери ног выберите сторону или обе ноги. «Ползти к игроку» без предыдущего отделения запускает потерю обеих голеней. Для смены опоры используйте «Тест реакций» → «Отделение». На цельной модели доступен просмотр движений без отделения.
- Выбор клипа из библиотеки начинает новый тест с соответствующим набором частей. В «Сценариях переходов» доступны попадания и падение. Счётчик группы создаёт 1, 10, 20 или 40 экземпляров. Все события применяются ко всей группе.
- В Zombie_Retargeted.blend выберите действие арматуры root. Для настройки диапазона и видимости частей запустите встроенный текст **LB_Preview_Action.py** из Text Editor. Для восстановления всех частей выберите обычное действие и снова запустите текст. Физика работает в модуле JavaScript.

## Пример интеграции

Распакуйте Zombie_Integration.zip, выполните `npm ci` и импортируйте модуль через сборщик ES-модулей. Для запуска нужны загруженные через GLTFLoader данные Zombie_Animated.glb и JSON-каталог той же версии. Используйте один физический мир на сцену. Оси Y вверх, +Z вперёд. Единицы измерения — метры, секунды, килограммы и Н·с. Помещайте модель и фрагменты под корень сцены без дополнительного масштаба. Плоскость пола находится на Y=0.

```js
import * as THREE from 'three';
import { Zombie, bodyParts, createPhysics } from './Zombie_Integration.js';

const world = await createPhysics();
const actor = new Zombie(gltf, catalog, {
  parts: bodyParts, physics: world, index: 0,
  cancelAttack: () => combat.cancelPendingAttack(),
  onLegLoss: key => ai.onLegLoss(key)
});
scene.add(actor.model);
const wall = world.addBox(new THREE.Vector3(0, .3, -1.2), new THREE.Vector3(3, .6, .35));

function tick(dt) {
  actor.update(dt);
  if (actor.alive) {
    actor.linearVelocity.set(0, 0, actor.velocity);
    actor.model.position.addScaledVector(actor.linearVelocity, dt);
  }
  world.step(dt); // один раз после обновления всех персонажей
}
function detach(key) {
  const part = actor.detach(key);
  if (!part) return;
  scene.add(part);
  world.fragment(part, new THREE.Vector3(1, 3, 0), actor.linearVelocity);
}
```

В примере combat и ai обозначают обработчики хоста. Все колбэки необязательны. Игра задаёт направление перемещения. Значение `actor.velocity` уже учитывает смешивание и индивидуальный темп. Для точной заданной скорости передавайте `actor.setSpeed(target / actor.rate)`, для возврата к каталогу используйте `actor.setSpeed(null)`. Для толпы задавайте уникальные index начиная с нуля.

| Событие | Вызов |
|---|---|
| Атака с выбором доступной руки | `actor.attack()` |
| Лёгкая и сильная реакции | `actor.hit('arm_l')` и `actor.hit('torso', {strong:true})` |
| Потеря голени с переходом к ползанию | `detach('leg_l')` |
| Смерть в текущем кадре | `actor.hit('torso', {lethal:true, impulse:new THREE.Vector3(0, 3, -30)})` |
| Остановка перед смертью с паузы | `actor.stopMomentum()` |
| Удаление препятствия | `world.removeBox(wall)` |

Ключи отделения — head, arm_l, arm_r, forearm_l, forearm_r, leg_l, leg_r. Переход на физику происходит один раз. После него позициями управляет мир Jolt. Состояние покоя доступно в `actor.physicsState.sleeping`. При перезапуске вызовите `world.clear()`, затем `dispose()` у старых экземпляров. При закрытии сцены вызовите `world.dispose()` и освободите общие материалы, текстуры и геометрии. Для игровой интеграции потребуется согласовать версию Three.js и порядок обновления с основной игрой.

## Воспроизведение сборки

Проверено в Blender 4.3.2, Python 3 с NumPy, SciPy и Pillow, Node 24. Команды выполняются из папки zombie-animation-lab. Для полной пересборки положите два FBX и распакованные папки Textures и Materials в assets, сохраните исходное дерево PSA и props.txt в Animations/InPlace. Если есть утверждённая версия, можно начать со второго блока при наличии её файлов в release/v1, исходного motion.npz для проверки и копий Zombie_BaseGeometry.glb, Zombie_Original.blend и FBX_Audit.json в release.

```sh
npm ci
mkdir -p release/v1
python3 tools/maps.py
blender -b -noaudio -P tools/setup.py
python3 tools/build.py --basic
node tools/test.mjs basic
python3 tools/build.py
blender -b -noaudio -P tools/bake.py
cp audit.json release/FBX_Audit.json
cp release/Zombie* release/v1/
```

```sh
python3 tools/crawl.py
python3 tools/seams.py
blender -b -noaudio -P tools/bake.py -- --append
python3 tools/preserved.py
blender -b -noaudio -P tools/reimport.py
node tools/test.mjs release
node tools/transitions.mjs release
node tools/physics.mjs release
cp release/Zombie_Animation_Catalog.json .
npm run build
cp -r fonts lab.js lab.css licenses.txt Zombie_Integration.js Zombie_Physics.js Seams.js Zombie_Technical_Report.md release/
cp Zombie_Animation_Lab.html release/index.html
python3 tools/portable.py
python3 tools/archive.py
```

Скрипты tools/offline.cjs, tools/bench.cjs и tools/crowd.cjs требуют Playwright и Chromium в /usr/bin/chromium. Первый загружает автономную сборку с отключённой сетью, второй измеряет стенд при запущенном HTTP-сервере на порту 3000 из release. Третий запускает в браузере одновременную смерть 40 экземпляров. Для ссылки «Версия 1» дополнительно сохраните в release/v1 предыдущую веб-сборку с index.html, стилями, шрифтами и lab.js из коммита 25fdf32.
