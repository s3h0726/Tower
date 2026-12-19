# Kingdom Guardians II — 철의 전선
Version 2.0.0. A dependency-free browser tower defense game, rebuilt from the original Factory Edition.

## Play
Open `index.html` via a static web server or GitHub Pages. Choose one of three maps, build towers near the road, and survive 30 waves. Every fifth wave introduces a boss and a permanent doctrine reward.

- 7 towers/facilities, five upgrade levels, three targeting priorities, selling and castle repair.
- 6 ordinary enemy classes, split offspring, three rotating boss patterns and second phases.
- 3 support troops, EMP, pause, 1×/2×/3×, local best-wave record.
- Mobile and desktop layouts, canvas selection plus keyboard/previous/next controls.

## Development
- `engine-v2.js`: deterministic gameplay simulation.
- `ui-v2.js`: rendering and input.
- `index.html`: responsive interface.
- `node test-v2.cjs`: dependency-free logic regression, including 30-wave campaigns on every map.

The previous version remains available in Git history. Saves from version 1 are not imported.
