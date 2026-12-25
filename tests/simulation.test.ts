import { describe, expect, it } from 'vitest';
import { NpcBrain } from '../src/controllers/NpcBrain';
import { SpyBotBrain } from '../src/controllers/SpyBotBrain';
import { GameSimulation, SIMULATION_CONFIG } from '../src/core/GameSimulation';
import { ARENA_HALF, KitchenArenaLayout } from '../src/core/KitchenArenaLayout';
import type { IRatController, RatActionInput, RatState, SimEvent } from '../src/core/types';

function makeSeededRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class ScriptedController implements IRatController {
  public readonly kind = 'player' as const;
  public nextInput: Partial<RatActionInput> = {};

  update(_dt: number, self: RatState): RatActionInput {
    const out: RatActionInput = {
      moveDir: this.nextInput.moveDir ?? { x: 0, z: 0 },
      lookYaw: this.nextInput.lookYaw ?? self.yaw,
      aimPitch: this.nextInput.aimPitch ?? 0,
      sprint: this.nextInput.sprint ?? false,
      jump: this.nextInput.jump ?? false,
      emote: this.nextInput.emote ?? 'none',
      equippedWeapon: this.nextInput.equippedWeapon ?? 'none',
      primaryAction: this.nextInput.primaryAction ?? false,
    };
    this.nextInput.primaryAction = false;
    this.nextInput.jump = false;
    return out;
  }
}

function createSim() {
  const arena = new KitchenArenaLayout();
  const rng = makeSeededRng(1337);
  const playerCtrl = new ScriptedController();
  const spyBrains = new Map<string, SpyBotBrain>();

  const sim = new GameSimulation(
    arena,
    {
      createPlayerController: () => playerCtrl,
      createNpcBrain: (id, a, r) => new NpcBrain(id, a, r),
      createSpyBrain: (id, a, r) => {
        const b = new SpyBotBrain(id, a, r);
        spyBrains.set(id, b);
        return b;
      },
    },
    rng
  );
  sim.reset('playing');
  return { sim, arena, playerCtrl, spyBrains };
}

describe('RAT-A-TAT Core Simulation & Arena', () => {
  it('spawns exactly 1 Player + 5 Spy Rats + 45 Innocent NPCs = 51 rats', () => {
    const { sim } = createSim();
    expect(sim.rats).toHaveLength(51);
    expect(sim.rats.filter((r) => r.role === 'player')).toHaveLength(1);
    expect(sim.rats.filter((r) => r.role === 'spy')).toHaveLength(5);
    expect(sim.rats.filter((r) => r.role === 'npc')).toHaveLength(45);
    expect(sim.stats.spiesRemaining).toBe(5);
  });

  it('clamps rats inside 40x40 walls, climbs cardboard ramps, and detects under-table cover', () => {
    const arena = new KitchenArenaLayout();

    // Wall clamp
    const pos = { x: 25, y: 0, z: -25 };
    const vel = { x: 5, y: 0, z: -5 };
    arena.resolveMovement(pos, vel, 0.05);
    expect(pos.x).toBeLessThanOrEqual(ARENA_HALF);
    expect(pos.z).toBeGreaterThanOrEqual(-ARENA_HALF);

    // Ramp climbing onto Central Cheese Wedge (south ramp z: 5.5 -> 2.35 climbs y: 0 -> 1.95)
    const lowH = arena.getRampHeightAt(0, 5.4);
    const midH = arena.getRampHeightAt(0, 3.9);
    const topH = arena.getRampHeightAt(0, 2.4);
    expect(lowH).not.toBeNull();
    expect(midH!).toBeGreaterThan(lowH!);
    expect(topH!).toBeGreaterThan(midH!);
    expect(topH!).toBeCloseTo(1.95, 1);

    // Under Dining Table is valid Chef Flashlight cover; open floor is not
    expect(arena.isUnderCover({ x: -10, y: 0, z: 0 })).toBe(true);
    expect(arena.isUnderCover({ x: 0, y: 0, z: 12 })).toBe(false);
  });

  it('shooting an Innocent NPC eliminates them into ragdoll and applies 3s gun jam + 5s EXPOSED penalty', () => {
    const { sim, playerCtrl } = createSim();
    const player = sim.getPlayer();
    const innocent = sim.rats.find((r) => r.role === 'npc')!;

    // Clear other rats away from the test firing lane
    for (const r of sim.rats) {
      if (r.id !== player.id && r.id !== innocent.id) {
        r.pos = { x: -16, y: 0, z: 16 };
      }
    }

    // Place innocent directly in front of player
    player.pos = { x: 0, y: 0, z: 12 };
    innocent.pos = { x: 0, y: 0, z: 8 };
    playerCtrl.nextInput = {
      lookYaw: Math.PI, // Facing -Z toward innocent
      equippedWeapon: 'revolver',
      primaryAction: true,
    };

    const events: SimEvent[] = [];
    sim.onEvent((e) => events.push(e));
    sim.step(0.02);

    expect(innocent.alive).toBe(false);
    expect(innocent.ragdollTimer).toBeGreaterThan(3.0);
    expect(player.gunJamTimer).toBeCloseTo(SIMULATION_CONFIG.INNOCENT_GUN_JAM_DURATION, 1);
    expect(player.exposedTimer).toBeCloseTo(SIMULATION_CONFIG.EXPOSED_DURATION, 1);
    expect(sim.stats.innocentsBlasted).toBe(1);
    expect(events.some((e) => e.type === 'innocent_shot')).toBe(true);

    // Clicking while jammed emits gun_jam_click and does not shoot
    player.fireCooldown = 0;
    playerCtrl.nextInput = {
      lookYaw: Math.PI,
      equippedWeapon: 'revolver',
      primaryAction: true,
    };
    sim.step(0.02);
    expect(events.some((e) => e.type === 'gun_jam_click')).toBe(true);
  });

  it('enforces max 2 active Spring Mousetraps and launches Spy Bots into elimination', () => {
    const { sim, playerCtrl } = createSim();
    const player = sim.getPlayer();
    const spy = sim.rats.find((r) => r.role === 'spy')!;

    // Keep other rats away from the trap testing corner
    for (const r of sim.rats) {
      if (r.id !== player.id && r.id !== spy.id) {
        r.pos = { x: -16, y: 0, z: 16 };
      }
    }
    spy.pos = { x: 16, y: 0, z: 16 };
    player.pos = { x: 0, y: 0, z: 14 };

    // Place 3 traps at distinct spots -> max 2 active
    for (let i = 0; i < 3; i++) {
      player.pos = { x: -4 + i * 4, y: 0, z: 14 };
      player.fireCooldown = 0;
      playerCtrl.nextInput = {
        lookYaw: Math.PI,
        equippedWeapon: 'mousetrap',
        primaryAction: true,
      };
      sim.step(0.02);
    }
    expect(player.activeTrapIds).toHaveLength(2);
    expect(sim.traps).toHaveLength(2);

    // Wait for trap arming delay
    for (let i = 0; i < 30; i++) sim.step(0.02);

    // Move a Spy Bot directly onto the armed trap
    const trap = sim.traps[0];
    expect(trap.triggered).toBe(false);
    spy.pos = { x: trap.pos.x, y: trap.pos.y, z: trap.pos.z };
    sim.step(0.02);

    expect(trap.triggered).toBe(true);
    expect(spy.alive).toBe(false);
    expect(spy.vel.y).toBeGreaterThan(10);
    expect(sim.stats.spiesRemaining).toBe(4);
    expect(sim.stats.trapsSprung).toBe(1);
  });

  it('SpyBotBrain builds suspicion on visible weapons / EXPOSED rats and tracks other Spy Bots too', () => {
    const { sim, spyBrains } = createSim();
    const spy1 = sim.rats.find((r) => r.id === 'spy-1')!;
    const spy2 = sim.rats.find((r) => r.id === 'spy-2')!;
    const brain1 = spyBrains.get('spy-1')!;

    // Place Spy 2 near Spy 1 with revolver drawn & EXPOSED
    spy1.pos = { x: 2, y: 0, z: 12 };
    spy2.pos = { x: 5, y: 0, z: 12 };
    spy2.exposedTimer = 5.0;

    sim.step(0.04);
    expect(brain1.suspicion.get('spy-2') ?? 0).toBeGreaterThanOrEqual(65);
  });

  it('Chef Flashlight Sweep triggers at 35s and bonks/exposes sprinting or armed rats in the beam', () => {
    const { sim, playerCtrl } = createSim();
    const player = sim.getPlayer();

    // Jump near the 30s warning threshold and step cleanly through warning -> sweeping
    sim.chef.cycleTimer = SIMULATION_CONFIG.CHEF_CYCLE_INTERVAL - SIMULATION_CONFIG.CHEF_WARNING_DURATION - 0.1;
    for (let i = 0; i < 140; i++) {
      sim.step(0.05);
      if (sim.chef.phase === 'sweeping') break;
    }
    expect(sim.chef.phase).toBe('sweeping');

    // Advance a bit into open kitchen floor & place armed player directly under spotlight
    sim.step(0.05);
    player.alive = true;
    player.broomCooldown = 0;
    player.pos = { x: sim.chef.spotlightPos.x, y: 0, z: sim.chef.spotlightPos.z };
    playerCtrl.nextInput = { equippedWeapon: 'revolver' };

    const events: SimEvent[] = [];
    sim.onEvent((e) => events.push(e));
    sim.step(0.04);

    expect(events.some((e) => e.type === 'chef_broom_bonk' && e.victimId === 'player')).toBe(true);
    expect(player.exposedTimer).toBeGreaterThan(4.0);
    expect(player.airTumbleTimer).toBeGreaterThan(0);
    expect(sim.stats.broomBonks).toBeGreaterThanOrEqual(1);
  });

  it('wins when all 5 Spy Rats are eliminated and resets cleanly', () => {
    const { sim } = createSim();
    const player = sim.getPlayer();
    const spies = sim.rats.filter((r) => r.role === 'spy');

    for (const s of spies) {
      sim.eliminateRat(s, player, 'revolver', { x: 1, y: 1, z: 0 }, 15);
    }
    sim.step(0.02);

    expect(sim.status).toBe('won');
    expect(sim.stats.spiesRemaining).toBe(0);
    expect(sim.stats.spiesEliminatedByPlayer).toBe(5);

    sim.reset('playing');
    expect(sim.status).toBe('playing');
    expect(sim.stats.spiesRemaining).toBe(5);
    expect(sim.rats.every((r) => r.alive)).toBe(true);
  });

  it('prevents mousetraps from spawning inside solid appliances and keeps crowded rats inside walls', () => {
    const { sim, arena, playerCtrl } = createSim();
    const player = sim.getPlayer();

    // Stand right against the west side of Kitchen Island (minX = 6.4) facing +X into the island
    player.pos = { x: 5.9, y: 0, z: 0 };
    playerCtrl.nextInput = {
      lookYaw: Math.PI / 2, // Facing +X directly into kitchen-island solid
      equippedWeapon: 'mousetrap',
      primaryAction: true,
    };
    sim.step(0.02);

    expect(sim.traps).toHaveLength(1);
    const placed = sim.traps[0];
    expect(arena.isInsideAnySolid(placed.pos.x, placed.pos.y, placed.pos.z, 0.25)).toBe(false);

    // Crowd multiple rats at the east perimeter wall and verify none get pushed out-of-bounds
    const crowd = sim.rats.slice(1, 8);
    for (const r of crowd) {
      r.pos = { x: ARENA_HALF - 0.45, y: 0, z: 12 };
    }
    for (let i = 0; i < 10; i++) sim.step(0.02);
    for (const r of crowd) {
      expect(r.pos.x).toBeLessThanOrEqual(ARENA_HALF);
      expect(r.pos.z).toBeLessThanOrEqual(ARENA_HALF);
      expect(r.pos.x).toBeGreaterThanOrEqual(-ARENA_HALF);
      expect(r.pos.z).toBeGreaterThanOrEqual(-ARENA_HALF);
    }
  });
});
