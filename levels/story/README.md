# Story campaign blockouts

Working branch: `story-level-blockout`

This branch is reserved for greybox prototypes of the Last Barricade story campaign.
Do not merge into `main` until the user has tested and approved the build.

## Mission 01 — Hospital: Corridor 01

### Current scope
Only the first hospital corridor. Do not build later rooms or later combat encounters yet.

### Opening encounter — locked design
1. A single ordinary infected exits a patient room on the **left**.
2. The heroine automatically raises the shotgun.
3. Time enters slow motion and a shooting tutorial prompt appears: **LMB — FIRE**.
4. The tutorial remains until the player fires.
5. The infected is close enough that one shotgun blast kills it.
6. After the kill, a crowd appears around the far corner at the end of the corridor and immediately sprints toward the heroine.
7. The crowd is tuned around **3–4 shotgun shots total**, not a fixed enemy count. Shotgun pellets can penetrate/hit multiple aligned enemies, so one blast may kill multiple infected.
8. At close range, one blast should kill an ordinary infected. At long range, the shotgun should not reliably kill in one shot; medium range should damage but not guarantee a kill.
9. The crowd must keep moving toward the heroine; do not make the player wait for it to approach slowly.

### Greybox implementation requirements
- Build only the first corridor and the left patient-room doorway needed for the opening.
- Add a clear far-end corner where the crowd becomes visible.
- Keep the existing third-person camera, heroine, weapon handling, shotgun firing/reload, zombie damage/death and HUD from the user's supplied build when that build is integrated.
- Use primitive geometry for walls, floor, ceiling, room doorway, and corner. No final art pass.
- Use deterministic spawn triggers and explicit encounter state; no random wave generator for this scripted sequence.
- Do not add barriers, extra enemy types, or additional rooms without approval.

### Test / acceptance checklist
- [ ] The first infected exits the left room, not a different doorway.
- [ ] The heroine raises the shotgun and slow motion starts.
- [ ] The LMB prompt is visible and firing dismisses it.
- [ ] The first infected dies from one close-range shotgun shot.
- [ ] The crowd enters from behind the far corner and sprints immediately.
- [ ] The player can fire immediately; long-range shots do not wipe out the crowd.
- [ ] At close range, shotgun blasts are lethal and can hit multiple aligned enemies.
- [ ] The encounter is completable in roughly 3–4 well-timed shots, depending on pellet spread and alignment.
- [ ] No later corridor encounters or rooms are included in this prototype.

### Source integrity
The uploaded reference build is `LAST BARRICADE3(2).html`. It must be integrated as the gameplay base before modifying its gameplay systems. Do not replace it with the repository's older arena/shop build, and do not modify `main`.
