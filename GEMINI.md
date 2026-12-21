# PIXEL PHASE HOLD'EM — Память проекта

## Стек и архитектура
- **Платформа:** Electron + React 18 + TypeScript + Vite + `electron-builder` (тесты на Vitest).
- **Иконки:** генерируются скриптом `scripts/generateIcons.mjs` в `build/icon.ico` (256×256) и `build/icon.png` (512×512).
- **Режимы покера (`src/engine/modes.ts`):**
  - `texas_holdem` — классический 6-Max (6 игроков, стек 1000, блайнды 5/10, до 2 докупов по 1000 строго при вылете в 0).
  - `blood_moon_turbo` — «Турнир Кровавой Луны» (6 игроков, стек 1000, 0 докупов, старт блайндов 10/20 с удвоением каждые 6 раздач).
  - `throne_carnage` — «Тронная Резня» (3 игрока за столом, стек 5000, блайнды 50/100, 1 докуп по 5000 при вылете в 0).
- **Колоды и масти (`src/art/deckThemes.ts`, `src/art/pixelCardArt.ts`, `src/components/PixelPhaseCard.tsx`):**
  - 4-цветная контрастная схема мастей (♥ красные, ♦ голубые, ♣ зелёные, ♠ фиолетовые) + боковая цветная лента и компактные угловые индексы на столе.
  - 4 юридически чистые авторские пиксельные колоды с 3 фазами боя (1 → 2 → 3): `crimson_biome` (`CRIMSON BIOME`), `hellbreach` (`HELLBREACH`), `blight_citadel` (`BLIGHT CITADEL`), `void_nest` (`VOID NEST`).
- **Главное меню (`src/components/ModeSelectMenu.tsx`, `src/components/MenuLiveDemoTable.tsx`):**
  - В центре на фоне — живая авто-симуляция партии ботов; сверху — название `PIXEL PHASE HOLD'EM` и выбор вселенной колоды; слева внизу — выбор режима; справа внизу — интерактивное превью 3 фаз карт.
- **Звук и адаптивная музыка (`src/audio/soundEngine.ts`, `src/audio/musicEngine.ts`, `src/audio/audioConfig.ts`, `src/components/AudioControlPanel.tsx`):**
  - Процедурный синтез физических покерных SFX на Web Audio API (щелчок/шелест карт, двойной стук костяшкой по дубовому столу, керамические фишки, саб-бас олл-ина, пробуждение II/III фаз, джинглы победы/поражения).
  - 4 адаптивных саундтрека под каждую колоду с разгоном при банке от `600` (в режимах со стеком 1000), от `2000` (в «Тронной Резне»), росте уровня блайндов и олл-инах + микшер громкости в `localStorage`.

## Команды
- `npm test` — прогон unit-тестов (`vitest run`).
- `npm run build` — генерация иконок, проверка типов TypeScript и сборка фронта в `dist/`.
- `npm start` — запуск окна Electron локально.
- `npm run dist:win` — сборка портативного `release/PixelPhaseHoldem-Portable.exe` для Windows.
- `npm run dist:mac` — сборка `release/PixelPhaseHoldem-*.dmg` (выполняется на macOS или автоматически через `.github/workflows/build.yml`).

## Найденные грабли
- В `npm` 11.19+ с защитой `install-scripts` при чистой установке на новой машине нужно запускать `npm install --foreground-scripts` (либо `node node_modules/electron/install.js` и `node node_modules/esbuild/install.js`).
- Сборка `.dmg` возможна только на macOS — для кроссплатформенной выдачи `.exe` + `.dmg` настроен GitHub Actions workflow `.github/workflows/build.yml`.
