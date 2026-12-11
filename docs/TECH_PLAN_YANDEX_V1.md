# LAST BARRICADE — Technical Plan
Version: 1.0
Target: browser HTML5 / Yandex Games

## Architecture
- Renderer: Three.js (reuse the current Three.js project where safe).
- Language: JavaScript modules after extracting stable systems from the current monolithic prototype.
- Character/enemy assets: GLB via GLTFLoader; animations via AnimationMixer.
- UI: HTML/CSS overlay, responsive layout.
- Input: unified InputAdapter exposing aim, fire, reload, aim-hold, pause and weapon-switch actions.
- Persistence: SaveService interface; localStorage for local development, Yandex Games Cloud Save adapter for release.
- Platform: Yandex Games SDK adapter isolated from gameplay code.
- Build: Vite for local development and production bundling; no backend required for first release.

## Proposed structure
src/
  app/                 # bootstrap, scene lifecycle, config
  core/                # event bus, clock, state machine
  game/
    combat/            # weapon, hitscan, hit zones, damage
    enemies/           # zombie types, navigation, damage
    waves/             # wave definitions and director
    barricade/         # durability, damage, repair
    progression/       # currency and upgrades
  input/               # desktop and touch adapters
  platform/            # Yandex SDK, ads, cloud saves
  ui/                  # HUD, menus, shop, tutorial
  audio/
  assets/
  docs/

## Performance strategy
- Reuse geometries and materials.
- Pool hit effects, muzzle flashes, impact particles and floating text.
- Limit dynamic shadow casters; use baked/fake lighting for static environment.
- Cap renderer pixel ratio (initially 1.5 mobile / 2 desktop).
- Reduce particle count and post-processing on low-tier devices.
- Avoid per-frame allocations in enemy and projectile updates.

## Milestones
### M0 — Project audit and first playable (current)
- Confirm the canonical source and reusable assets.
- Create a protected development branch.
- Lock the one-map / two-weapon scope.
- Produce a playable wave loop with desktop controls and responsive touch controls.
- Keep main unchanged.

### M1 — Combat vertical slice
- Player view and barricade composition.
- Pistol + shotgun fire/reload/aim.
- One zombie type, hit feedback, barricade damage.
- One complete wave and game-over/restart.

### M2 — Content and progression
- Additional zombie types and boss.
- Wave director, rewards, shop, repairs and upgrades.
- Character selection if both rigs validate.

### M3 — Mobile and polish
- Touch controls, responsive HUD, audio, VFX, animation polish.
- Device performance and browser compatibility tests.

### M4 — Yandex integration
- SDK initialization and gameplay start/stop notifications.
- Rewarded/interstitial ad placements with callbacks and frequency controls.
- Cloud save and platform features where useful.

### M5 — Release candidate
- Test checklist, loading/error states, screenshots, icon, title and description.
- Upload to Yandex Games moderation.
- Fix moderation and device issues; publish.

## Acceptance criteria for first playable
- Starts from a menu and reaches combat without console errors.
- Player can aim and fire the pistol.
- Zombie approaches the barricade and can be defeated.
- Barricade takes damage if zombie reaches it.
- Wave ends and displays a reward.
- Restart returns to a valid state.
- Desktop and touch input both work.
- Main branch remains unchanged.