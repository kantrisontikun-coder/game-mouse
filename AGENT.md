# AGENT.md — RAT-A-TAT Engineering Guide

This guide defines the architectural rules, conventions, and verification workflow for AI agents and human contributors working on **RAT-A-TAT** (`kantrisontikun-coder/game-mouse`).

## 1. Project Identity & Tone
- **Title**: RAT-A-TAT
- **Genre**: Offline 3D Low-Poly Social-Stealth Chaos Royale (inspired by *Pigeon Agents*)
- **Tone**: Quirky, comedic, over-the-top slapstick ("ตลกๆ เวอร์ๆ") set in a giant midnight kitchen. Prioritize exaggerated silhouette readability, punchy cartoon physics (wild spinning launches, oversized revolvers, giant broom swats, pop-down spy sunglasses), and juicy audio-visual feedback.
- **Tech Stack**: TypeScript (strict), Vite, Babylon.js (`@babylonjs/core`, `@babylonjs/loaders`), Vanilla CSS, Web Audio API, Vitest.

## 2. Core Architectural Invariants (DO NOT BREAK)
1. **Strict Controller Decoupling (`IRatController` -> `RatActionInput`)**:
   - Every rat (Player, Innocent NPC, Spy Bot, and future remote players) MUST be driven exclusively via `RatActionInput` (`moveDir`, `lookYaw`, `sprint`, `jump`, `emote`, `equippedWeapon`, `primaryAction`).
   - Never couple `GameSimulation` directly to DOM input (`window.addEventListener`), Babylon.js meshes, or audio playback.
   - `GameSimulation` emits `SimEvent` objects that the presentation layers (`RatRigPool`, `EffectsManager`, `AudioManager`, `HudController`) consume.
   - This guarantees a WebSocket `NetworkController` can replace or join alongside AI brains without rewriting gameplay logic.
2. **Headless-Testable Simulation**:
   - Everything in `src/core/` and `src/controllers/` (except `PlayerController.ts` DOM listeners) must run cleanly in Node/Vitest without WebGL or `window`.
3. **60 FPS Budget for 51+ Rats**:
   - All 51 rats share master low-poly geometries via Babylon.js `InstancedMesh` (`createInstance`) and shared frozen materials.
   - Static kitchen GLB meshes must call `freezeWorldMatrix()` once placed.
   - Avoid per-frame object/Vector3 allocations inside hot loops (`RatRigPool.sync`, `GameSimulation.step`).
4. **100% Offline Runtime**:
   - External CC0 assets are fetched during development/setup via `scripts/fetch-assets.mjs` and bundled locally under `public/assets/`. Never hotlink external URLs at runtime.
   - All external assets must remain CC0 / public domain and be recorded in `public/assets/CREDITS.md`.

## 3. Repository Structure
```text
├── AGENT.md                  # Agent rules & engineering conventions
├── SPEC.md                   # Complete game design & technical specification
├── HANDOFF.md                # Living status, architecture notes, and next steps
├── scripts/
│   └── fetch-assets.mjs      # Reproducible CC0 3D GLB & audio asset downloader
├── public/assets/
│   ├── CREDITS.md            # CC0 license attribution log
│   ├── models/               # Bundled Kenney Furniture/Food/Blaster CC0 .glb models
│   └── audio/                # Bundled SoundKit & Kenney Impact CC0 .mp3/.ogg SFX
├── src/
│   ├── core/                 # Headless types, arena geometry/colliders, simulation
│   ├── controllers/          # PlayerController, NpcBrain, SpyBotBrain
│   ├── render/               # Babylon.js loader, kitchen, instanced rats, VFX, camera
│   ├── audio/                # Web Audio API asset player + comedy synth layer
│   ├── ui/                   # Minimal Midnight-Noir HUD & End Screen controller
│   ├── styles/               # Vanilla CSS design system
│   └── main.ts               # Application bootstrap & render loop wiring
└── tests/                    # Vitest unit tests for core simulation & AI
```

## 4. Development & Verification Commands
- Install dependencies: `npm install`
- Fetch/refresh CC0 assets: `node scripts/fetch-assets.mjs`
- Run dev server: `npm run dev`
- Type-check: `npx tsc --noEmit`
- Run unit tests: `npm test`
- Production build: `npm run build`

## 5. Definition of Done for Any Change
- `npx tsc --noEmit` exits 0 with no suppressed type errors.
- `npm test` passes all simulation, collision, and AI tests.
- `npm run build` succeeds cleanly.
- Verified visually in browser with zero runtime console errors and zero 404 asset requests.
- `HANDOFF.md` updated if architecture, controls, or remaining tasks changed.
