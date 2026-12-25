import { ARENA_HALF, KitchenArenaLayout, RAT_HEIGHT, RAT_RADIUS } from './KitchenArenaLayout';
import type {
  ChefEventState,
  IRatController,
  MatchStats,
  MatchStatus,
  MousetrapState,
  RatActionInput,
  RatRole,
  RatState,
  SimEvent,
  Vec3Like,
  WorldSnapshot,
} from './types';

export const SIMULATION_CONFIG = {
  SPY_COUNT: 5,
  NPC_COUNT: 45,
  WALK_SPEED: 5.2,
  SPRINT_SPEED: 9.4,
  JUMP_SPEED: 9.0,
  GRAVITY: -24.0,
  FIRE_COOLDOWN: 0.55,
  REVOLVER_RANGE: 32.0,
  REVOLVER_HIT_RADIUS: 0.65,
  INNOCENT_GUN_JAM_DURATION: 3.0,
  EXPOSED_DURATION: 5.0,
  MAX_TRAPS_PER_RAT: 2,
  TRAP_ARM_DELAY: 0.45,
  TRAP_TRIGGER_RADIUS: 0.95,
  TRAP_LAUNCH_VY: 19.5,
  CHEF_CYCLE_INTERVAL: 35.0,
  CHEF_WARNING_DURATION: 5.0,
  CHEF_SWEEP_DURATION: 6.0,
  CHEF_SPOTLIGHT_RADIUS: 6.2,
};

export interface ControllerFactory {
  createPlayerController(): IRatController;
  createNpcBrain(ratId: string, arena: KitchenArenaLayout, rng: () => number): IRatController;
  createSpyBrain(ratId: string, arena: KitchenArenaLayout, rng: () => number): IRatController;
}

const SPY_CODENAMES = [
  'Agent Cheddar',
  'Agent Gouda',
  'Agent Brie',
  'Agent Roquefort',
  'Agent Parmesan',
];

export class GameSimulation {
  public readonly arena: KitchenArenaLayout;
  public status: MatchStatus = 'ready';
  public time = 0;

  public rats: RatState[] = [];
  public traps: MousetrapState[] = [];
  public chef: ChefEventState;
  public stats: MatchStats;

  private controllers = new Map<string, IRatController>();
  private recentGunshots: { pos: Vec3Like; shooterId: string; age: number }[] = [];
  private trapSeq = 0;
  private rng: () => number;
  private factory: ControllerFactory;
  private eventListeners: ((event: SimEvent) => void)[] = [];

  constructor(arena: KitchenArenaLayout, factory: ControllerFactory, rng: () => number = Math.random) {
    this.arena = arena;
    this.factory = factory;
    this.rng = rng;
    this.chef = this.createInitialChefState();
    this.stats = this.createInitialStats();
    this.reset('ready');
  }

  public onEvent(listener: (event: SimEvent) => void): () => void {
    this.eventListeners.push(listener);
    return () => {
      this.eventListeners = this.eventListeners.filter((l) => l !== listener);
    };
  }

  private emit(event: SimEvent): void {
    for (const ctrl of this.controllers.values()) {
      ctrl.onEvent?.(event);
    }
    for (const listener of this.eventListeners) {
      listener(event);
    }
  }

  private createInitialChefState(): ChefEventState {
    return {
      phase: 'idle',
      cycleTimer: 0,
      timeUntilNextSweep: SIMULATION_CONFIG.CHEF_CYCLE_INTERVAL,
      phaseTimer: 0,
      spotlightPos: { x: 0, y: 0, z: -26 },
      spotlightRadius: SIMULATION_CONFIG.CHEF_SPOTLIGHT_RADIUS,
      broomActiveTimer: 0,
      broomFromPos: { x: 0, y: 12, z: 0 },
      broomToPos: { x: 0, y: 0.5, z: 0 },
      footstepIndex: 0,
    };
  }

  private createInitialStats(): MatchStats {
    return {
      spiesTotal: SIMULATION_CONFIG.SPY_COUNT,
      spiesRemaining: SIMULATION_CONFIG.SPY_COUNT,
      spiesEliminatedByPlayer: 0,
      spiesEliminatedTotal: 0,
      innocentsBlasted: 0,
      trapsSprung: 0,
      broomBonks: 0,
      survivalTime: 0,
    };
  }

  public reset(nextStatus: MatchStatus = 'playing'): void {
    this.status = nextStatus;
    this.time = 0;
    this.rats = [];
    this.traps = [];
    this.recentGunshots = [];
    this.controllers.clear();
    this.trapSeq = 0;
    this.chef = this.createInitialChefState();
    this.stats = this.createInitialStats();

    const occupied: Vec3Like[] = [];

    // 1. Spawn Player in an open south-central spot facing the Giant Cheese Wedge
    const playerPos: Vec3Like = { x: 0, y: 0, z: 11.5 };
    occupied.push(playerPos);
    const playerRat = this.createRat('player', 'You (Agent Whiskers)', 'player', playerPos, Math.PI);
    this.rats.push(playerRat);
    this.controllers.set(playerRat.id, this.factory.createPlayerController());

    // 2. Spawn 5 AI Spy Rats
    for (let i = 0; i < SIMULATION_CONFIG.SPY_COUNT; i++) {
      const id = `spy-${i + 1}`;
      const pos = this.arena.findValidSpawnPoint(this.rng, occupied, 3.0);
      occupied.push(pos);
      const rat = this.createRat(id, SPY_CODENAMES[i] ?? `Spy Rat #${i + 1}`, 'spy', pos, this.rng() * Math.PI * 2);
      this.rats.push(rat);
      this.controllers.set(id, this.factory.createSpyBrain(id, this.arena, this.rng));
    }

    // 3. Spawn 45 Innocent NPC Rats
    for (let i = 0; i < SIMULATION_CONFIG.NPC_COUNT; i++) {
      const id = `npc-${i + 1}`;
      const pos = this.arena.findValidSpawnPoint(this.rng, occupied, 1.4);
      occupied.push(pos);
      const rat = this.createRat(id, `Kitchen Rat #${i + 1}`, 'npc', pos, this.rng() * Math.PI * 2);
      this.rats.push(rat);
      this.controllers.set(id, this.factory.createNpcBrain(id, this.arena, this.rng));
    }
  }

  public startMatch(): void {
    if (this.status !== 'playing') {
      this.reset('playing');
    }
  }

  public getPlayer(): RatState {
    return this.rats[0];
  }

  public getRatById(id: string): RatState | undefined {
    return this.rats.find((r) => r.id === id);
  }

  public setController(ratId: string, controller: IRatController): void {
    this.controllers.set(ratId, controller);
  }

  private createRat(id: string, displayName: string, role: RatRole, pos: Vec3Like, yaw: number): RatState {
    return {
      id,
      displayName,
      role,
      pos: { ...pos },
      vel: { x: 0, y: 0, z: 0 },
      yaw,
      aimPitch: 0,
      headYawOffset: 0,
      grounded: true,
      alive: true,
      equippedWeapon: 'none',
      emote: 'none',
      isSprinting: false,
      horizontalSpeed: 0,
      animPhase: this.rng() * Math.PI * 2,
      exposedTimer: 0,
      gunJamTimer: 0,
      fireCooldown: 0,
      recoilTimer: 0,
      squeakTimer: 0,
      squeakCooldown: 0,
      airTumbleTimer: 0,
      broomCooldown: 0,
      ragdollTimer: 0,
      ragdollRot: { x: 0, y: 0, z: 0 },
      ragdollSpin: { x: 0, y: 0, z: 0 },
      tellSlipTimer: 0,
      tellType: 'none',
      activeTrapIds: [],
    };
  }

  public step(rawDt: number): void {
    const dt = Math.min(Math.max(rawDt, 0), 0.05);
    if (dt <= 0) return;

    this.time += dt;
    if (this.status === 'playing') {
      this.stats.survivalTime += dt;
    }

    // Age recent gunshots
    for (let i = this.recentGunshots.length - 1; i >= 0; i--) {
      this.recentGunshots[i].age += dt;
      if (this.recentGunshots[i].age > 5.0) {
        this.recentGunshots.splice(i, 1);
      }
    }

    const snapshot: WorldSnapshot = {
      time: this.time,
      rats: this.rats,
      traps: this.traps,
      chef: this.chef,
      recentGunshots: this.recentGunshots,
    };

    // 1. Update each rat
    for (const rat of this.rats) {
      if (!rat.alive) {
        this.stepRagdoll(rat, dt);
        continue;
      }

      // Tick status timers
      if (rat.exposedTimer > 0) rat.exposedTimer = Math.max(0, rat.exposedTimer - dt);
      if (rat.gunJamTimer > 0) rat.gunJamTimer = Math.max(0, rat.gunJamTimer - dt);
      if (rat.fireCooldown > 0) rat.fireCooldown = Math.max(0, rat.fireCooldown - dt);
      if (rat.recoilTimer > 0) rat.recoilTimer = Math.max(0, rat.recoilTimer - dt);
      if (rat.squeakTimer > 0) rat.squeakTimer = Math.max(0, rat.squeakTimer - dt);
      if (rat.squeakCooldown > 0) rat.squeakCooldown = Math.max(0, rat.squeakCooldown - dt);
      if (rat.broomCooldown > 0) rat.broomCooldown = Math.max(0, rat.broomCooldown - dt);
      if (rat.tellSlipTimer > 0) {
        rat.tellSlipTimer = Math.max(0, rat.tellSlipTimer - dt);
        if (rat.tellSlipTimer === 0) rat.tellType = 'none';
      }

      // If flying through the air from a non-lethal mousetrap bounce or Chef's Broom bonk
      if (rat.airTumbleTimer > 0) {
        rat.airTumbleTimer = Math.max(0, rat.airTumbleTimer - dt);
        this.stepAirTumble(rat, dt);
        continue;
      }

      // Gather unified RatActionInput from assigned controller
      const controller = this.controllers.get(rat.id);
      let input: RatActionInput;
      if (this.status === 'playing' && controller) {
        input = controller.update(dt, rat, snapshot);
      } else if (this.status === 'ready' && rat.role !== 'player' && controller) {
        // Let background NPCs bustle around on the title screen for lively ambience!
        input = controller.update(dt, rat, snapshot);
        input.equippedWeapon = 'none';
        input.primaryAction = false;
      } else {
        input = {
          moveDir: { x: 0, z: 0 },
          lookYaw: rat.yaw,
          aimPitch: 0,
          sprint: false,
          jump: false,
          emote: 'none',
          equippedWeapon: 'none',
          primaryAction: false,
        };
      }

      this.applyRatInput(rat, input, dt);
    }

    // 2. Step mousetraps & trigger collisions
    if (this.status === 'playing') {
      this.stepMousetraps(dt);
      this.stepChefEvent(dt);
      this.checkMatchOutcome();
    } else if (this.chef.broomActiveTimer > 0) {
      this.chef.broomActiveTimer = Math.max(0, this.chef.broomActiveTimer - dt);
    }
  }

  private applyRatInput(rat: RatState, input: RatActionInput, dt: number): void {
    // Weapon toggle feedback
    if (input.equippedWeapon !== rat.equippedWeapon) {
      rat.equippedWeapon = input.equippedWeapon;
      if (this.status === 'playing') {
        this.emit({
          type: 'weapon_toggle',
          ratId: rat.id,
          weapon: rat.equippedWeapon,
          pos: { ...rat.pos },
        });
      }
    }

    rat.yaw = input.lookYaw;
    rat.aimPitch = input.aimPitch ?? 0;

    // Movement vector normalization
    let mx = input.moveDir.x;
    let mz = input.moveDir.z;
    const len = Math.sqrt(mx * mx + mz * mz);
    if (len > 1e-4) {
      mx /= len;
      mz /= len;
    } else {
      mx = 0;
      mz = 0;
    }

    const isMoving = len > 0.05;
    // Emotes lock movement unless player starts moving; squeak can happen anytime!
    if (input.emote === 'squeak' && rat.squeakCooldown <= 0) {
      rat.squeakTimer = 0.45;
      rat.squeakCooldown = 0.75;
      rat.emote = 'squeak';
      if (rat.grounded) {
        rat.vel.y = Math.max(rat.vel.y, 3.2); // cute cartoon squeak hop!
      }
      if (this.status === 'playing') {
        this.emit({
          type: 'squeak',
          ratId: rat.id,
          pos: { ...rat.pos },
          panicked: input.sprint,
        });
      }
    } else if (rat.squeakTimer > 0) {
      rat.emote = 'squeak';
    } else if (!isMoving && (input.emote === 'nibble' || input.emote === 'groom')) {
      rat.emote = input.emote;
    } else {
      rat.emote = 'none';
    }

    rat.isSprinting = isMoving && input.sprint;
    const targetSpeed = isMoving
      ? rat.isSprinting
        ? SIMULATION_CONFIG.SPRINT_SPEED
        : SIMULATION_CONFIG.WALK_SPEED
      : 0;

    const accel = rat.grounded ? 16.0 : 6.0;
    const blend = Math.min(1, accel * dt);
    rat.vel.x += (mx * targetSpeed - rat.vel.x) * blend;
    rat.vel.z += (mz * targetSpeed - rat.vel.z) * blend;

    if (input.jump && rat.grounded) {
      rat.vel.y = SIMULATION_CONFIG.JUMP_SPEED;
      rat.grounded = false;
    }

    // Gentle rat-to-rat soft separation before collision resolution so rats never clip into walls/solids
    this.applySoftSeparation(rat);

    // Gravity + arena physics resolution
    rat.vel.y += SIMULATION_CONFIG.GRAVITY * dt;
    const res = this.arena.resolveMovement(rat.pos, rat.vel, dt, RAT_RADIUS, RAT_HEIGHT);
    rat.grounded = res.grounded;

    rat.horizontalSpeed = Math.sqrt(rat.vel.x * rat.vel.x + rat.vel.z * rat.vel.z);
    rat.animPhase += dt * (2.5 + rat.horizontalSpeed * 2.1);

    // Primary action (Revolver fire or Mousetrap placement)
    if (this.status === 'playing' && input.primaryAction) {
      if (rat.equippedWeapon === 'revolver') {
        this.handleRevolverFire(rat);
      } else if (rat.equippedWeapon === 'mousetrap') {
        this.handlePlaceMousetrap(rat);
      }
    }
  }

  private applySoftSeparation(rat: RatState): void {
    const minSep = RAT_RADIUS * 1.45;
    const minSepSq = minSep * minSep;
    for (const other of this.rats) {
      if (other.id === rat.id || !other.alive) continue;
      if (Math.abs(other.pos.y - rat.pos.y) > 0.7) continue;
      const dx = rat.pos.x - other.pos.x;
      const dz = rat.pos.z - other.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq > 1e-5 && dSq < minSepSq) {
        const d = Math.sqrt(dSq);
        const push = (minSep - d) * 0.22;
        rat.pos.x += (dx / d) * push;
        rat.pos.z += (dz / d) * push;
      }
    }
  }

  private handleRevolverFire(shooter: RatState): void {
    if (shooter.fireCooldown > 0) return;
    if (shooter.gunJamTimer > 0) {
      shooter.fireCooldown = 0.35;
      this.emit({ type: 'gun_jam_click', ratId: shooter.id, pos: { ...shooter.pos } });
      return;
    }

    shooter.fireCooldown = SIMULATION_CONFIG.FIRE_COOLDOWN;
    shooter.recoilTimer = 0.28;

    const cosP = Math.cos(shooter.aimPitch);
    const dir: Vec3Like = {
      x: Math.sin(shooter.yaw) * cosP,
      y: Math.sin(shooter.aimPitch),
      z: Math.cos(shooter.yaw) * cosP,
    };

    // Comedic recoil hop backward!
    shooter.vel.x -= dir.x * 4.5;
    shooter.vel.z -= dir.z * 4.5;
    if (shooter.grounded) {
      shooter.vel.y = Math.max(shooter.vel.y, 3.0);
      shooter.grounded = false;
    }

    const origin: Vec3Like = {
      x: shooter.pos.x + dir.x * 0.45,
      y: shooter.pos.y + 0.55,
      z: shooter.pos.z + dir.z * 0.45,
    };

    const wallDist = this.arena.raycastSolids(origin, dir, SIMULATION_CONFIG.REVOLVER_RANGE);

    // Find closest hit alive rat before wallDist
    let hitRat: RatState | null = null;
    let bestT = wallDist;
    const hitR = SIMULATION_CONFIG.REVOLVER_HIT_RADIUS;

    for (const candidate of this.rats) {
      if (!candidate.alive || candidate.id === shooter.id) continue;
      // Capsule center of candidate rat
      const cx = candidate.pos.x;
      const cy = candidate.pos.y + 0.48;
      const cz = candidate.pos.z;
      const ox = cx - origin.x;
      const oy = cy - origin.y;
      const oz = cz - origin.z;
      const proj = ox * dir.x + oy * dir.y + oz * dir.z;
      if (proj < 0.1 || proj > bestT) continue;
      const px = origin.x + dir.x * proj - cx;
      const py = origin.y + dir.y * proj - cy;
      const pz = origin.z + dir.z * proj - cz;
      // Slightly forgiving vertical cylinder/sphere
      const distSq = px * px + pz * pz + (py * 0.72) * (py * 0.72);
      if (distSq <= hitR * hitR) {
        bestT = proj;
        hitRat = candidate;
      }
    }

    const hitPoint: Vec3Like = {
      x: origin.x + dir.x * bestT,
      y: origin.y + dir.y * bestT,
      z: origin.z + dir.z * bestT,
    };

    this.recentGunshots.push({ pos: { ...origin }, shooterId: shooter.id, age: 0 });
    this.emit({
      type: 'gunshot',
      shooterId: shooter.id,
      origin,
      hitPoint,
      hitRatId: hitRat ? hitRat.id : null,
    });

    if (hitRat) {
      const knockDir = { x: dir.x, y: 0.75, z: dir.z };
      this.eliminateRat(hitRat, shooter, 'revolver', knockDir, 17.5);

      if (hitRat.role === 'npc') {
        // Innocent Penalty: 3s gun jam + 5s EXPOSED aura!
        shooter.gunJamTimer = SIMULATION_CONFIG.INNOCENT_GUN_JAM_DURATION;
        shooter.exposedTimer = Math.max(shooter.exposedTimer, SIMULATION_CONFIG.EXPOSED_DURATION);
        if (shooter.role === 'player') {
          this.stats.innocentsBlasted++;
        }
        this.emit({
          type: 'innocent_shot',
          shooterId: shooter.id,
          victimId: hitRat.id,
          pos: { ...hitRat.pos },
        });
      }
    }
  }

  private handlePlaceMousetrap(owner: RatState): void {
    if (owner.fireCooldown > 0) return;
    owner.fireCooldown = 0.4;

    // Enforce max 2 active traps per rat by recycling oldest
    while (owner.activeTrapIds.length >= SIMULATION_CONFIG.MAX_TRAPS_PER_RAT) {
      const oldestId = owner.activeTrapIds.shift()!;
      const idx = this.traps.findIndex((t) => t.id === oldestId);
      if (idx !== -1) this.traps.splice(idx, 1);
    }

    let placeX = Math.max(-ARENA_HALF + 0.8, Math.min(ARENA_HALF - 0.8, owner.pos.x + Math.sin(owner.yaw) * 1.05));
    let placeZ = Math.max(-ARENA_HALF + 0.8, Math.min(ARENA_HALF - 0.8, owner.pos.z + Math.cos(owner.yaw) * 1.05));
    if (this.arena.isInsideAnySolid(placeX, owner.pos.y, placeZ, 0.32)) {
      placeX = owner.pos.x;
      placeZ = owner.pos.z;
    }
    const placeY = this.arena.getSupportFloorY(placeX, owner.pos.y + 0.2, placeZ, 0.25);

    const trap: MousetrapState = {
      id: `trap-${++this.trapSeq}`,
      ownerId: owner.id,
      pos: { x: placeX, y: placeY, z: placeZ },
      yaw: owner.yaw,
      armTimer: SIMULATION_CONFIG.TRAP_ARM_DELAY,
      triggered: false,
      triggerAnimTimer: 0,
    };

    this.traps.push(trap);
    owner.activeTrapIds.push(trap.id);

    this.emit({
      type: 'trap_placed',
      trapId: trap.id,
      ownerId: owner.id,
      pos: { ...trap.pos },
    });
  }

  private stepMousetraps(dt: number): void {
    const rSq = SIMULATION_CONFIG.TRAP_TRIGGER_RADIUS * SIMULATION_CONFIG.TRAP_TRIGGER_RADIUS;

    for (let i = this.traps.length - 1; i >= 0; i--) {
      const trap = this.traps[i];
      if (trap.triggered) {
        trap.triggerAnimTimer -= dt;
        if (trap.triggerAnimTimer <= 0) {
          this.traps.splice(i, 1);
        }
        continue;
      }

      if (trap.armTimer > 0) {
        trap.armTimer = Math.max(0, trap.armTimer - dt);
        continue;
      }

      for (const rat of this.rats) {
        if (!rat.alive || rat.airTumbleTimer > 0) continue;
        const dx = rat.pos.x - trap.pos.x;
        const dz = rat.pos.z - trap.pos.z;
        const dy = Math.abs(rat.pos.y - trap.pos.y);
        if (dy < 0.85 && dx * dx + dz * dz <= rSq) {
          this.springMousetrap(trap, rat);
          break;
        }
      }
    }
  }

  private springMousetrap(trap: MousetrapState, victim: RatState): void {
    trap.triggered = true;
    trap.triggerAnimTimer = 0.85;
    this.stats.trapsSprung++;

    const owner = this.getRatById(trap.ownerId) ?? null;
    if (owner) {
      owner.activeTrapIds = owner.activeTrapIds.filter((id) => id !== trap.id);
    }

    const flingAngle = this.rng() * Math.PI * 2;
    const flingSpeed = 7.5 + this.rng() * 4.0;
    const eliminated = victim.role === 'spy';

    if (eliminated) {
      this.eliminateRat(
        victim,
        owner,
        'mousetrap',
        { x: Math.cos(flingAngle) * 0.45, y: 1.0, z: Math.sin(flingAngle) * 0.45 },
        SIMULATION_CONFIG.TRAP_LAUNCH_VY
      );
    } else {
      // Harmless hilarious sky-high cartoon bounce for Innocents & careless Players!
      victim.vel.x = Math.cos(flingAngle) * flingSpeed;
      victim.vel.z = Math.sin(flingAngle) * flingSpeed;
      victim.vel.y = SIMULATION_CONFIG.TRAP_LAUNCH_VY;
      victim.grounded = false;
      victim.airTumbleTimer = 1.65;
      victim.ragdollSpin = {
        x: (this.rng() - 0.5) * 18 + 10,
        y: (this.rng() - 0.5) * 20,
        z: (this.rng() - 0.5) * 18 - 8,
      };
    }

    this.emit({
      type: 'trap_sprung',
      trapId: trap.id,
      ownerId: trap.ownerId,
      victimId: victim.id,
      victimRole: victim.role,
      eliminated,
      pos: { ...trap.pos },
    });
  }

  private stepChefEvent(dt: number): void {
    const c = this.chef;
    if (c.broomActiveTimer > 0) {
      c.broomActiveTimer = Math.max(0, c.broomActiveTimer - dt);
    }

    const warnStart = SIMULATION_CONFIG.CHEF_CYCLE_INTERVAL - SIMULATION_CONFIG.CHEF_WARNING_DURATION;

    if (c.phase === 'idle') {
      c.cycleTimer += dt;
      c.timeUntilNextSweep = Math.max(0, SIMULATION_CONFIG.CHEF_CYCLE_INTERVAL - c.cycleTimer);
      if (c.cycleTimer >= warnStart) {
        c.phase = 'warning';
        c.phaseTimer = 0;
        c.footstepIndex = 0;
        this.emit({ type: 'chef_warning', secondsLeft: SIMULATION_CONFIG.CHEF_WARNING_DURATION });
      }
      return;
    }

    if (c.phase === 'warning') {
      c.phaseTimer += dt;
      c.cycleTimer += dt;
      c.timeUntilNextSweep = Math.max(0, SIMULATION_CONFIG.CHEF_WARNING_DURATION - c.phaseTimer);

      const stepInterval = 0.92;
      const expectedSteps = Math.floor(c.phaseTimer / stepInterval) + 1;
      if (expectedSteps > c.footstepIndex && c.footstepIndex < 5) {
        c.footstepIndex = expectedSteps;
        this.emit({ type: 'chef_footstep', intensity: 0.45 + c.footstepIndex * 0.11 });
      }

      if (c.phaseTimer >= SIMULATION_CONFIG.CHEF_WARNING_DURATION) {
        c.phase = 'sweeping';
        c.phaseTimer = 0;
        c.timeUntilNextSweep = 0;
        c.spotlightPos = { x: 0, y: 0, z: -13.5 };
        this.emit({ type: 'chef_sweep_start' });
      }
      return;
    }

    // phase === 'sweeping'
    c.phaseTimer += dt;
    const progress = Math.min(1, c.phaseTimer / SIMULATION_CONFIG.CHEF_SWEEP_DURATION);
    // Dramatic figure-S sweep across the 40x40 midnight kitchen
    c.spotlightPos = {
      x: Math.sin(progress * Math.PI * 2.2) * 14.5,
      y: 0,
      z: -13.5 + progress * 27.0,
    };

    // Check every alive rat caught inside the spotlight while sprinting or holding a weapon!
    const spotRSq = c.spotlightRadius * c.spotlightRadius;
    for (const rat of this.rats) {
      if (!rat.alive || rat.broomCooldown > 0) continue;
      const isSuspiciousAction = rat.isSprinting || rat.equippedWeapon !== 'none';
      if (!isSuspiciousAction) continue;
      if (this.arena.isUnderCover(rat.pos)) continue;

      const dx = rat.pos.x - c.spotlightPos.x;
      const dz = rat.pos.z - c.spotlightPos.z;
      if (dx * dx + dz * dz <= spotRSq) {
        rat.exposedTimer = Math.max(rat.exposedTimer, SIMULATION_CONFIG.EXPOSED_DURATION);
        rat.broomCooldown = 2.2;
        this.stats.broomBonks++;

        // Giant Chef's Broom BONK & YEET!
        const yeetAngle = Math.atan2(dz, dx) + (this.rng() - 0.5) * 0.7;
        rat.vel.x = Math.cos(yeetAngle) * 16.5;
        rat.vel.z = Math.sin(yeetAngle) * 16.5;
        rat.vel.y = 11.5;
        rat.grounded = false;
        rat.airTumbleTimer = 1.35;
        rat.ragdollSpin = { x: 14, y: 18, z: -12 };

        c.broomActiveTimer = 0.65;
        c.broomFromPos = { x: rat.pos.x - Math.cos(yeetAngle) * 7, y: 9.5, z: rat.pos.z - Math.sin(yeetAngle) * 7 };
        c.broomToPos = { x: rat.pos.x, y: rat.pos.y + 0.8, z: rat.pos.z };

        this.emit({
          type: 'chef_broom_bonk',
          victimId: rat.id,
          victimName: rat.displayName,
          pos: { ...rat.pos },
        });
      }
    }

    if (c.phaseTimer >= SIMULATION_CONFIG.CHEF_SWEEP_DURATION) {
      c.phase = 'idle';
      c.cycleTimer = 0;
      c.phaseTimer = 0;
      c.timeUntilNextSweep = SIMULATION_CONFIG.CHEF_CYCLE_INTERVAL;
      c.spotlightPos = { x: 0, y: 0, z: -26 };
      this.emit({ type: 'chef_sweep_end' });
    }
  }

  public eliminateRat(
    victim: RatState,
    killer: RatState | null,
    cause: 'revolver' | 'mousetrap',
    launchDir: Vec3Like,
    power: number
  ): void {
    if (!victim.alive) return;
    victim.alive = false;
    victim.equippedWeapon = 'none';
    victim.emote = 'none';
    victim.ragdollTimer = 4.2;

    const len = Math.sqrt(launchDir.x * launchDir.x + launchDir.y * launchDir.y + launchDir.z * launchDir.z) || 1;
    victim.vel.x = (launchDir.x / len) * power;
    victim.vel.y = Math.max(8.5, (launchDir.y / len) * power);
    victim.vel.z = (launchDir.z / len) * power;
    victim.grounded = false;
    victim.ragdollSpin = {
      x: (this.rng() > 0.5 ? 1 : -1) * (10 + this.rng() * 10),
      y: (this.rng() - 0.5) * 20,
      z: (this.rng() > 0.5 ? 1 : -1) * (10 + this.rng() * 10),
    };

    if (victim.role === 'spy') {
      this.stats.spiesRemaining = Math.max(0, this.stats.spiesRemaining - 1);
      this.stats.spiesEliminatedTotal++;
      if (killer?.role === 'player') {
        this.stats.spiesEliminatedByPlayer++;
      }
    }

    this.emit({
      type: 'rat_eliminated',
      victimId: victim.id,
      victimRole: victim.role,
      victimName: victim.displayName,
      killerId: killer?.id ?? null,
      killerRole: killer?.role ?? null,
      killerName: killer?.displayName ?? 'Kitchen Chaos',
      cause,
      pos: { ...victim.pos },
    });
  }

  private stepAirTumble(rat: RatState, dt: number): void {
    rat.vel.y += SIMULATION_CONFIG.GRAVITY * dt;
    const res = this.arena.resolveMovement(rat.pos, rat.vel, dt, RAT_RADIUS, RAT_HEIGHT);
    rat.grounded = res.grounded;
    rat.ragdollRot.x += rat.ragdollSpin.x * dt;
    rat.ragdollRot.y += rat.ragdollSpin.y * dt;
    rat.ragdollRot.z += rat.ragdollSpin.z * dt;

    if (rat.grounded && rat.vel.y <= 0.1) {
      rat.vel.x *= 0.72;
      rat.vel.z *= 0.72;
      if (rat.airTumbleTimer < 0.75) {
        rat.airTumbleTimer = 0;
        rat.ragdollRot = { x: 0, y: 0, z: 0 };
      }
    }
    if (rat.airTumbleTimer <= 0) {
      rat.ragdollRot = { x: 0, y: 0, z: 0 };
    }
  }

  private stepRagdoll(rat: RatState, dt: number): void {
    if (rat.ragdollTimer <= 0) return;
    rat.ragdollTimer = Math.max(0, rat.ragdollTimer - dt);
    rat.vel.y += SIMULATION_CONFIG.GRAVITY * dt;
    const prevVy = rat.vel.y;
    const res = this.arena.resolveMovement(rat.pos, rat.vel, dt, RAT_RADIUS, RAT_HEIGHT);

    if (res.grounded && prevVy < -4.0) {
      // Comedic cartoon bounce on floor!
      rat.vel.y = -prevVy * 0.42;
      rat.vel.x *= 0.65;
      rat.vel.z *= 0.65;
      rat.ragdollSpin.x *= 0.7;
      rat.ragdollSpin.z *= 0.7;
    } else if (res.grounded) {
      rat.vel.x *= Math.max(0, 1 - 5.0 * dt);
      rat.vel.z *= Math.max(0, 1 - 5.0 * dt);
      rat.ragdollSpin.x *= Math.max(0, 1 - 4.0 * dt);
      rat.ragdollSpin.y *= Math.max(0, 1 - 4.0 * dt);
      rat.ragdollSpin.z *= Math.max(0, 1 - 4.0 * dt);
    }

    rat.ragdollRot.x += rat.ragdollSpin.x * dt;
    rat.ragdollRot.y += rat.ragdollSpin.y * dt;
    rat.ragdollRot.z += rat.ragdollSpin.z * dt;
  }

  private checkMatchOutcome(): void {
    const player = this.getPlayer();
    if (!player.alive) {
      this.status = 'lost';
      this.emit({ type: 'match_end', outcome: 'lost', stats: { ...this.stats } });
      return;
    }
    if (this.stats.spiesRemaining <= 0) {
      this.status = 'won';
      this.emit({ type: 'match_end', outcome: 'won', stats: { ...this.stats } });
    }
  }

  public triggerSpyTell(rat: RatState, tell: 'sunglasses' | 'weapon_flash', duration = 0.4): void {
    rat.tellType = tell;
    rat.tellSlipTimer = duration;
    this.emit({
      type: 'spy_tell',
      ratId: rat.id,
      tell,
      pos: { ...rat.pos },
    });
  }
}
