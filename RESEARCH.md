# Ресёрч: GitHub-библиотеки под пиксель-ферму (проверено, звёзды на момент ресёрча)

## Взяли в runtime (маленькие, MIT/BSD, ложатся в TS+Vite+Canvas2D)
| Repo | ★ | Зачем нам |
|---|---|---|
| [jwagner/simplex-noise.js](https://github.com/jwagner/simplex-noise.js) | 1857 | шум для кластеров зарослей/вариаций травы; seeded → карта из сейва |
| [yoannmoinet/nipplejs](https://github.com/yoannmoinet/nipplejs) | 1956 | виртуальный джойстик на мобиле |
| [KilledByAPixel/ZzFX](https://github.com/KilledByAPixel/ZzFX) | 828 | процедурные SFX без ассетов (шаги/полив/монеты/кудахтанье) |

## Паттерны и генераторы арта (используем как образец/инструмент)
| Repo | ★ | Зачем |
|---|---|---|
| [abagames/crisp-game-lib](https://github.com/abagames/crisp-game-lib) | 654 | образец «спрайт = матрица + палитра → bake», ретро-рендер; наш sprites.ts следует этому паттерну |
| [KilledByAPixel/ZzSprite](https://github.com/KilledByAPixel/ZzSprite) | 172 | процедурные вариации спрайтов (органика) |
| [zfedoran/pixel-sprite-generator](https://github.com/zfedoran/pixel-sprite-generator) | 630 | симметричные процедурные спрайты |
| [kchapelier/poisson-disk-sampling](https://github.com/kchapelier/poisson-disk-sampling) | 255 | естественный разброс объектов (опционально вместо noise-кластеров) |
| [kchapelier/wavefunctioncollapse](https://github.com/kchapelier/wavefunctioncollapse) | 529 | WFC-раскладка тайлов по соседству (опционально) |
| [ondras/rot.js](https://github.com/ondras/rot.js) | 2739 | seeded RNG / клеточные автоматы / pathfinding (модулями, опционально) |
| [gka/chroma.js](https://github.com/gka/chroma.js) | 10612 | палитра/hue-shift/day-night lerp (опционально; сейчас палитра вручную) |

## Звук/музыка
| Repo | ★ | Зачем |
|---|---|---|
| [keithclark/ZzFXM](https://github.com/keithclark/ZzFXM) | 474 | процедурная чиптюн-музыка (альтернатива нашему lo-fi-синту) |
| [chr15m/jsfxr](https://github.com/chr15m/jsfxr) | 488 | sfxr-порт, GUI-подбор звуков (sfxr.me) |

## QA / обвязка (dev)
| Repo | ★ | Зачем |
|---|---|---|
| [mapbox/pixelmatch](https://github.com/mapbox/pixelmatch) | 7047 | визуальные регресс-тесты спрайтов/кадров («не квадраты») |
| [Automattic/node-canvas](https://github.com/Automattic/node-canvas) | 10711 | headless-bake спрайтов + тесты без браузера |
| [spite/ccapture.js](https://github.com/spite/ccapture.js) | 3786 | запись canvas на фикс FPS → B-roll/GIF для ролика |
| [tweenjs/tween.js](https://github.com/tweenjs/tween.js) | 10183 | tween для juice (опционально; сейчас частицы вручную) |
| [colinhacks/zod](https://github.com/colinhacks/zod) | 44675 | схема/миграции сейва (опционально; сейчас ручная валидация) |
| [marcuswestin/store.js](https://github.com/marcuswestin/store.js) | 13958 | кросс-браузерное хранилище (опционально) |
| [eligrey/FileSaver.js](https://github.com/eligrey/FileSaver.js) | 21950 | saveAs для PNG/JSON (сейчас через anchor) |
| [ai/nanoid](https://github.com/ai/nanoid) | 27149 | ID заказов (сейчас day_index) |
| [hmans/miniplex](https://github.com/hmans/miniplex) | 1072 | ECS если сим разрастётся |

## Инструменты вне рантайма
| Repo | ★ | Зачем |
|---|---|---|
| [LibreSprite/LibreSprite](https://github.com/LibreSprite/LibreSprite) | 8952 | бесплатный редактор пиксель-арта (форк Aseprite) |
| [aseprite/aseprite](https://github.com/aseprite/aseprite) | 41476 | индустриальный редактор + CLI-экспорт |
| [piskelapp/piskel](https://github.com/piskelapp/piskel) | 13058 | веб-редактор спрайтов |
| [deepnight/ldtk](https://github.com/deepnight/ldtk) | 5140 | auto-layers/автотайлинг, раскладка зданий, JSON |
| [mapeditor/tiled](https://github.com/mapeditor/tiled) | 13135 | классический тайл-редактор |
| [odrick/free-tex-packer](https://github.com/odrick/free-tex-packer) | 1300 | атлас спрайтов на билде |
| [twolfson/spritesmith](https://github.com/twolfson/spritesmith) | 928 | атлас + координаты (node) |
| [JaySpiffy/GameAssetStudio](https://github.com/JaySpiffy/GameAssetStudio) | 269 | 47-tile автотайлы + MCP-инструменты (ассет-генератор) |

## Правила / архитектура / ресурсы
| Repo | ★ | Зачем |
|---|---|---|
| [pixel32/Weekly_PixelartTutorials](https://github.com/pixel32/Weekly_PixelartTutorials) | 205 | правила пиксель-арта (контур hue-shift, дизеринг, кластеры) |
| [ellisonleao/magictools](https://github.com/ellisonleao/magictools) | 18003 | курируемый список gamedev-ресурсов |
| [munificent/game-programming-patterns](https://github.com/munificent/game-programming-patterns) | 4587 | паттерны (Game Loop / Update / Component) под нашу разбивку |

## Альтернативный движок (если откажемся от своего canvas)
- [KilledByAPixel/LittleJS](https://github.com/KilledByAPixel/LittleJS) — 4445★ MIT: тайлы/частицы/ZzFX/тач, без зависимостей.

## Не берём
- [GAlbanese09/spritebrew](https://github.com/GAlbanese09/spritebrew) — AGPL-3 (вирусная для MIT) + AI, не процедурный арт.
- `leeoniya/RGBQuant`, `ibezkrovnyi/image-q`, `GrafxKid/Sweetie-16` — репозитории не найдены (404). Палитры: Lospec (Sweetie-16/Resurrect-64); CC0 16×16: Kenney Tiny Town/Dungeon, 0x72.
