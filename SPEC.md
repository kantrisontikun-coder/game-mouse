# SPEC.md — RAT-A-TAT Game & Technical Specification

## 1. High Concept
**RAT-A-TAT** is a comedic, over-the-top offline 3D social-stealth Chaos Royale prototype built with **TypeScript**, **Vite**, and **Babylon.js**. Inside a colossal midnight kitchen, **1 Player Rat** hunts down **5 AI Spy Rats** hiding among **45 identical Innocent NPC Rats**—while avoiding blowing cover, dodging spring mousetraps, and surviving the **Chef's Flashlight Sweep**.

---

## 2. Visual & Audio Direction

### 2.1 Visual Style
- **Midnight Kitchen Noir meets Slapstick Cartoon**: Deep moonlight-blue midnight atmosphere (`#0c1224` fog + silver moonlight shaft), warm amber under-cabinet accents, cheddar-gold focal points, and chunky low-poly silhouettes.
- **External CC0 3D Props (`public/assets/models/`)**:
  - Kenney Furniture Kit (CC0): Kitchen island (`kitchenBar`, `kitchenBarEnd`), perimeter cabinets, giant fridge (`kitchenFridgeLarge`), stove, sink, microwave, coffee machine, toaster, trash can, dining table & chairs, bar stools, cardboard boxes.
  - Kenney Food Kit (CC0): Colossal central cheese wedge (`cheese`, `cheeseCut`), pizza boxes, pizza, frying pan, ketchup/mustard bottles, milk carton, mug.
  - Kenney Blaster Kit (CC0): Oversized spy weapon (`blasterD.glb`) mounted comically larger than the rat's torso, augmented with a spinning revolver drum.
- **Articulated Instanced Low-Poly Rat Rig (51 simultaneous @ 60 FPS)**:
  - Elongated pear-shaped body with squash-and-stretch waddle.
  - Separate articulated head pivot for subtle Spy head-tracking tells & nibble bobbing.
  - Oversized floppy pink disc ears, twitching pink snout, tiny whiskers, expressive beady black eyes.
  - Animated multi-segment swinging pink tail.
  - Pop-down black "Deal With It" Spy Sunglasses (0.4s Spy tell).
  - Pulsing crimson `EXPOSED` aura ring + beacon when compromised.

### 2.2 Audio Style (`public/assets/audio/` + Web Audio API)
- **Bundled CC0 SFX**:
  - `squeak.mp3` (SoundKit `popping-squeak`, randomized pitch per rat)
  - `gunshot_boom.mp3` + `gunshot_bass.mp3` (SoundKit `explosive-impact-whoosh` + `distant-bass-boom`)
  - `trap_snap.ogg` (Kenney `impactMetal_heavy_000`) layered with procedural FM **BOING!!** spring wobble
  - `chef_step_0..2.ogg` (Kenney `footstep_wood`, pitched down 0.42× + sub-bass thump)
  - `vinyl_scratch.mp3` (SoundKit `vinyl-scratch` on EXPOSED / spotlight bust)
  - `fail_wah.mp3` (SoundKit `fail-party-horn-wah-wah` on Innocent shot / Defeat)
  - `jam_clank.ogg` (Kenney `impactBell_heavy_000` on jammed revolver click)
  - `broom_whoosh.mp3` + `comedy_sting.mp3` (Chef Broom swat & slapstick launches)
  - `pop.mp3`, `equip.mp3`, `victory.mp3` (Trap placement, equip, Victory fanfare)
- Spatial distance attenuation relative to the Player Rat + mute toggle (`M`).

---

## 3. Arena Specification — Giant Midnight Kitchen
- **Dimensions**: Enclosed `40 × 40` unit floor (`x ∈ [-20, 20]`, `z ∈ [-20, 20]`).
- **Key Landmarks & Verticality**:
  - **Central Giant Cheese Wedge**: Climbable stepped landmark at `(0, 0)` with flanking sightlines.
  - **Giant Kitchen Island**: Elevated counter (`y = 3.0`) on the east side, accessible via angled **Cardboard Box Ramps** so rats can snipe or spyglass-scout from high ground.
  - **Giant Dining Table & Chairs**: West side, featuring a large open crawlspace underneath designated as a **Chef Spotlight Cover Zone**, plus cardboard ramps up to a chair seat.
  - **Perimeter Appliances & Baseboard Mouseholes**: Giant fridge, stove, sink, counters, trash can, and 8 dark arched baseboard mouseholes around the walls.

---

## 4. Cast, Win/Lose & Controls

### 4.1 Match Cast
- `1` Player Rat
- `5` AI Spy Rats
- `45` Innocent NPC Rats
- Total: `51` identical-looking rats at match start.

### 4.2 Win / Lose Conditions
- **Victory**: All `5` AI Spy Rats are eliminated (by the Player, traps, or chaotic Spy-vs-Spy shootouts).
- **Defeat**: Player Rat is eliminated.

### 4.3 Controls & Camera
- **Camera**: Third-person over-the-shoulder rat camera with wall-collision pullback; **Right-Click Hold** activates **Spyglass Mode** (zoomed FOV + brass spyglass vignette).
- `WASD`: Move (camera-relative)
- `Shift`: Sprint (visibly frantic animation; builds Spy Bot suspicion!)
- `Space`: Jump
- `E`: Nibble / Sniff floor (blend-in emote)
- `Q`: Groom whiskers / Sit still (blend-in emote)
- `F`: Squeak (audible + comic sound ring)
- `1`: Toggle Oversized Revolver (`Left-Click` to shoot; holding visibly blows cover)
- `2`: Toggle Spring Mousetrap (`Left-Click` to place; max `2` active traps per rat)
- `M`: Mute/unmute audio

---

## 5. Combat, Traps & Penalties
- **Oversized Revolver**:
  - Instant hitscan raycast (blocked by arena solids), tracer beam, muzzle star puff, shooter recoil hop, loud cartoon boom.
  - Eliminated rats launch into exaggerated spinning ragdoll knockback (`14–20 u/s` impulse + 3-axis tumble + puff particles).
  - **Innocent Penalty**: Shooting an Innocent NPC immediately triggers:
    - **3.0s Gun Jam** (cannot fire; clicking emits sparks/smoke + clank)
    - **5.0s EXPOSED Aura** (glowing crimson ring + floating exclamation beacon that alerts nearby Spy Bots!)
- **Spring Mousetrap**:
  - Max `2` active traps per owner (placing a 3rd recycles the oldest).
  - `0.45s` arming delay after placement.
  - Any rat stepping within `0.95u` triggers *SNAP + BOING!!* and launches `19.5 u/s` vertically spinning like a ceiling fan.
  - **Spy Bots**: Eliminated on trap launch.
  - **Innocent NPCs & Player**: Comedic non-lethal sky-high bounce & panic tumble (keeps traps fun for slapstick chaos without unfair gun-jam penalties).

---

## 6. Decoupled Architecture & AI Specification

### 6.1 Unified Input Contract
```ts
export interface RatActionInput {
  moveDir: { x: number; z: number };
  lookYaw: number;
  sprint: boolean;
  jump: boolean;
  emote: 'none' | 'nibble' | 'groom' | 'squeak';
  equippedWeapon: 'none' | 'revolver' | 'mousetrap';
  primaryAction: boolean;
}
```
Implemented by `PlayerController`, `NpcBrain`, `SpyBotBrain`, and designed for drop-in `NetworkController`.

### 6.2 `NpcBrain` (45 Innocent Rats)
Simple FSM:
- `IDLE` → `SCURRY` (wall-hugging waypoints, cheese, mouseholes) → `EMOTE` (`nibble` / `groom` / occasional `squeak`)
- `SCATTER`: Triggered by nearby gunshots/explosions (panicked sprint away for 2.5s)
- `CHEF_HIDE`: During Chef's Flashlight Sweep, dashes under cover (dining table/cabinets) or freezes still in a blend-in pose.

### 6.3 `SpyBotBrain` (5 AI Spy Rats)
- Mimics `NpcBrain` ~80% of the time.
- **Intentional Detectable Tells**:
  1. **Head-Tracking**: Subtly swivels head toward nearby rats within `10u`.
  2. **0.4s Comedy Slip-Up**: Periodically flashes tiny black Spy Sunglasses OR briefly pulls out the oversized revolver for `0.4s`.
- **Universal Suspicion Tracking**:
  - Tracks suspicion (`0..100`) on **ALL** other alive rats (Player AND other Spy Bots).
  - Increases on visible revolver, `EXPOSED` aura, excessive sprinting outside scatter events, jumping/trap-placing, or witnessing another Spy's 0.4s slip-up.
  - Decays when target acts natural.
- **Ambush & Bot-vs-Bot Shootouts**:
  - When a target reaches suspicion `>= 65`, stalks within line-of-sight, draws giant revolver, telegraphs aim (`0.55s`), and shoots—triggering chaotic multi-spy firefights and panicked NPC stampedes!

---

## 7. Global Event: "Chef's Flashlight Sweep"
- Fires every **35 seconds**:
  - **5s Warning** (`t = 30..35s`): Giant booming Chef footsteps + micro camera shake + HUD alert.
  - **6s Active Sweep** (`t = 35..41s`): Massive spotlight cone sweeps across the kitchen floor.
- NPCs automatically freeze or dash under cover.
- Any rat caught inside the light cone (not under cover) while **sprinting** or **holding a weapon** triggers a vinyl record-scratch, gets marked **EXPOSED (5s)**, AND is swatted across the room by a giant swooping **Chef's Broom (`BONK!`)**.

---

## 8. HUD & UI
- **Minimal HUD**:
  - Spy Rats Remaining counter (`5/5` + pips)
  - Chef Sweep countdown / live warning banner
  - Loadout indicator (`[1] Revolver` + Jam bar, `[2] Mousetrap` count) & status pill
  - Dynamic Crosshair (only when weapon equipped) + Spyglass vignette overlay on Right-Click
  - Compact comedic Chaos Feed
- **Instant End Screen ("Play Again")**:
  - Match stats: Spies Eliminated, Innocents Accidentally Blasted, Traps Sprung, Broom Bonks, Survival Time.
  - One-click instant restart with full simulation reset.
