# LAST BARRICADE — Game Design Document
Version: 1.0
Target: Yandex Games (desktop + mobile)
Status: Pre-production / first playable

## Product vision
A compact, polished low-poly 3D zombie-defense shooter. The player protects one barricaded position on a ruined city street. Zombies approach from the far end of the street; the player aims, shoots, reloads, repairs and upgrades between waves.

## Design pillars
1. Readable shooting: clear target silhouettes, responsive aim, strong hit feedback.
2. Short sessions: each wave is understandable and rewards progress.
3. Meaningful choices: pistol vs shotgun, repairs vs weapon upgrades.
4. Mobile-first compatibility without sacrificing desktop controls.
5. Small content footprint: one memorable arena, two weapons, a small roster of distinct enemies.

## Core constraints
- One primary arena: the city street and barricade.
- Two weapons only at launch: pistol and shotgun.
- Stationary defense; no free WASD movement during combat.
- Third-person over-the-shoulder camera.
- Male/female character selection where the existing character setup permits.
- Low-poly art direction with polished lighting, materials, animation and VFX.
- Do not remove or overwrite the existing main-branch game during prototyping.

## Core loop
1. Start a wave.
2. Zombies approach the barricade.
3. Aim for weak points and shoot; reload as needed.
4. Prevent enemies from damaging the barricade.
5. Clear the wave and earn currency.
6. Spend currency on repairs or upgrades.
7. Continue; every fifth wave is a boss milestone.

## Launch content target
- Arena: 1 city-street barricade map.
- Weapons: pistol and pump-action shotgun.
- Enemies: walker, runner, armored zombie, one boss archetype.
- Wave set: 10 curated waves, then an endless scaling mode if performance and balance allow.
- Upgrade categories: damage, magazine capacity, reload speed, barricade durability, player health.
- Character selection: male/female if both rigs are production-ready; otherwise retain one validated character for the first playable.

## Controls
### Desktop
- Mouse: aim
- Left mouse: fire
- Right mouse: aim/zoom
- R: reload
- 1 / 2: select pistol / shotgun
- Esc: pause

### Mobile
- Drag on the play area: aim
- Dedicated fire button
- Dedicated aim button
- Reload button
- Weapon switch button
- Large touch targets; prevent browser scrolling/selection during play.

## Combat rules
- Pistol: accurate, fast follow-up shots, moderate damage.
- Shotgun: high close-range damage, pellet spread, slower reload.
- Zombies damage the barricade when they reach it.
- Headshots reward precision with bonus damage/score.
- Damage feedback must be visible but brief; avoid obscuring the target.

## Progression and economy
- Earn run currency from kills and wave completion.
- Between waves choose repairs or upgrades.
- Upgrade costs increase by level; cap each launch upgrade at five levels.
- Preserve permanent best-wave / selected-character / purchased progression where appropriate.
- During the first playable, local save is acceptable; integrate platform cloud save after the core loop is stable.

## Monetization
- Integrate Yandex Games SDK only after the core loop works.
- Rewarded ad candidates: revive once per run; double post-run reward.
- Interstitials: only at natural breaks and subject to platform rules and frequency caps.
- Never interrupt aiming, firing or an active wave with an ad.
- Validate all ad callbacks and graceful fallback when ads are unavailable.

## UX and quality targets
- First meaningful action within 10 seconds of launch.
- Tutorial prompts explain aim, fire and reload without a long text wall.
- Maintain readable HUD on 16:9 desktop and narrow portrait/landscape mobile layouts.
- Target smooth performance on mid-range phones; dynamically cap pixel ratio and effects.
- Provide pause, sound toggle, restart and clear game-over / continue flows.

## Out of scope for launch
- Free-roam movement.
- Additional maps or weapon classes.
- Multiplayer.
- Complex narrative campaign.
- Large inventory/crafting systems.