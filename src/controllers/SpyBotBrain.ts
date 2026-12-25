import type { KitchenArenaLayout } from '../core/KitchenArenaLayout';
import type {
  EquippedWeapon,
  IRatController,
  RatActionInput,
  RatEmote,
  RatState,
  SimEvent,
  Vec3Like,
  WorldSnapshot,
} from '../core/types';

type SpyMode = 'blend_idle' | 'blend_scurry' | 'blend_emote' | 'stalk' | 'ambush' | 'place_trap' | 'chef_hide';

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * SpyBotBrain: Mimics NpcBrain ~80% of the time, but exhibits intentional detectable tells:
 *  1. Subtle head-tracking toward nearby rats
 *  2. Occasional 0.4s comedy slip-up (briefly flashes tiny spy sunglasses or oversized revolver)
 *  3. Tracks suspicion on ALL other rats (Player AND other Spy Bots!)
 *  4. Stalks & ambushes suspected rats -> creates chaotic Bot-vs-Bot shootouts!
 */
export class SpyBotBrain implements IRatController {
  public readonly kind = 'spy' as const;

  private ratId: string;
  private arena: KitchenArenaLayout;
  private rng: () => number;

  public readonly suspicion = new Map<string, number>();

  private mode: SpyMode = 'blend_scurry';
  private modeTimer = 1.5;
  private targetPos: Vec3Like | null = null;
  private huntTargetId: string | null = null;
  private ambushAimTimer = 0;
  private chosenEmote: RatEmote = 'nibble';

  // Tell #2 cooldown (periodic 0.4s slip-up)
  private nextSlipCooldown = 5.0;
  // Occasional sneaky mousetrap placement cooldown
  private nextTrapCooldown = 14.0;
  private stuckTimer = 0;
  private selfPos: Vec3Like = { x: 0, y: 0, z: 0 };

  constructor(ratId: string, arena: KitchenArenaLayout, rng: () => number = Math.random) {
    this.ratId = ratId;
    this.arena = arena;
    this.rng = rng;
    this.nextSlipCooldown = 5.5 + this.rng() * 7.5;
    this.nextTrapCooldown = 14.0 + this.rng() * 14.0;
    this.pickBlendWaypoint({ x: 0, y: 0, z: 0 });
  }

  public onEvent(event: SimEvent): void {
    if (event.type === 'innocent_shot' && event.shooterId !== this.ratId) {
      // Massive suspicion spike on anyone caught blasting an innocent!
      this.addSuspicion(event.shooterId, 95);
    } else if (event.type === 'gunshot' && event.shooterId !== this.ratId) {
      const dist = Math.hypot(event.origin.x - this.selfPos.x, event.origin.z - this.selfPos.z);
      if (dist < 22) {
        this.addSuspicion(event.shooterId, 75);
      }
    } else if (event.type === 'trap_placed' && event.ownerId !== this.ratId) {
      const dist = Math.hypot(event.pos.x - this.selfPos.x, event.pos.z - this.selfPos.z);
      if (dist < 14) {
        this.addSuspicion(event.ownerId, 48);
      }
    } else if (event.type === 'chef_broom_bonk' && event.victimId !== this.ratId) {
      this.addSuspicion(event.victimId, 85);
    }
  }

  private addSuspicion(targetId: string, amount: number): void {
    if (targetId === this.ratId) return;
    const prev = this.suspicion.get(targetId) ?? 0;
    this.suspicion.set(targetId, Math.max(0, Math.min(100, prev + amount)));
  }

  public update(dt: number, self: RatState, world: WorldSnapshot): RatActionInput {
    this.selfPos.x = self.pos.x;
    this.selfPos.y = self.pos.y;
    this.selfPos.z = self.pos.z;

    // 1. Update suspicion on ALL other alive rats (Player + other Spy Bots + NPCs)
    const recentScatter = world.recentGunshots.some((g) => g.age < 2.8);
    let nearestRat: RatState | null = null;
    let nearestDistSq = 11.0 * 11.0;

    let highestSusId: string | null = null;
    let highestSus = 0;

    for (const other of world.rats) {
      if (other.id === self.id || !other.alive) {
        this.suspicion.delete(other.id);
        continue;
      }

      const dx = other.pos.x - self.pos.x;
      const dy = other.pos.y - self.pos.y;
      const dz = other.pos.z - self.pos.z;
      const dSq = dx * dx + dz * dz;

      if (dSq < nearestDistSq) {
        nearestDistSq = dSq;
        nearestRat = other;
      }

      const currentSus = this.suspicion.get(other.id) ?? 0;
      let delta = -6.5 * dt; // natural decay when acting innocent

      if (dSq < 21 * 21) {
        const canSee =
          dSq < 5 * 5 ||
          this.arena.hasLineOfSight(
            { x: self.pos.x, y: self.pos.y + 0.6, z: self.pos.z },
            { x: other.pos.x, y: other.pos.y + 0.6, z: other.pos.z }
          );

        if (canSee) {
          if (other.exposedTimer > 0) {
            delta = 100; // Instant lock-on!
          } else {
            if (other.equippedWeapon === 'revolver') delta = Math.max(delta, 68 * dt);
            if (other.equippedWeapon === 'mousetrap') delta = Math.max(delta, 40 * dt);
            if (other.isSprinting && !recentScatter) delta = Math.max(delta, 24 * dt);
            if (!other.grounded && dy > 0.35 && other.airTumbleTimer <= 0) delta = Math.max(delta, 18 * dt);
            // Catch another Spy Bot's 0.4s slip-up!
            if (other.tellSlipTimer > 0 && dSq < 13 * 13) {
              delta = Math.max(delta, 95 * dt);
            }
          }
        }
      }

      const nextSus = Math.max(0, Math.min(100, currentSus + delta));
      if (nextSus > 0.5) {
        this.suspicion.set(other.id, nextSus);
      } else {
        this.suspicion.delete(other.id);
      }

      if (nextSus > highestSus) {
        highestSus = nextSus;
        highestSusId = other.id;
      }
    }

    // 2. TELL #1 — Subtle shifty head-tracking toward nearby rats (or current suspect!)
    const trackTarget =
      (highestSusId && highestSus > 30 ? world.rats.find((r) => r.id === highestSusId) : null) ?? nearestRat;
    if (trackTarget && trackTarget.alive) {
      const desiredYaw = Math.atan2(trackTarget.pos.x - self.pos.x, trackTarget.pos.z - self.pos.z);
      const relYaw = normalizeAngle(desiredYaw - self.yaw);
      const clamped = Math.max(-0.78, Math.min(0.78, relYaw));
      self.headYawOffset += (clamped - self.headYawOffset) * Math.min(1, 5.5 * dt);
    } else {
      self.headYawOffset *= Math.max(0, 1 - 4 * dt);
    }

    // 3. TELL #2 — Occasional 0.4s comedy slip-up while blending in
    this.nextSlipCooldown -= dt;
    let slipWeaponFlash = false;
    if (
      this.nextSlipCooldown <= 0 &&
      (this.mode === 'blend_idle' || this.mode === 'blend_scurry' || this.mode === 'blend_emote') &&
      world.chef.phase === 'idle'
    ) {
      this.nextSlipCooldown = 8.5 + this.rng() * 7.5;
      self.tellType = this.rng() < 0.62 ? 'sunglasses' : 'weapon_flash';
      self.tellSlipTimer = 0.42;
    }
    if (self.tellSlipTimer > 0 && self.tellType === 'weapon_flash') {
      slipWeaponFlash = true;
    }

    // 4. Respect Chef's Flashlight Sweep (unless caught mid-gunfight far from spotlight)
    if (world.chef.phase === 'warning' || world.chef.phase === 'sweeping') {
      const spotDist = Math.hypot(
        self.pos.x - world.chef.spotlightPos.x,
        self.pos.z - world.chef.spotlightPos.z
      );
      if (world.chef.phase === 'warning' || spotDist < world.chef.spotlightRadius + 5.5) {
        this.mode = 'chef_hide';
        if (!this.targetPos) {
          this.targetPos = this.pickNearestCover(self.pos);
        }
      }
    } else if (this.mode === 'chef_hide') {
      this.mode = 'blend_scurry';
      this.pickBlendWaypoint(self.pos);
    }

    // 5. Switch to Stalk / Ambush if a suspect crosses threshold (including OTHER Spy Bots!)
    const canAmbush = world.time >= 3.5 || highestSus >= 95;
    if (
      canAmbush &&
      this.mode !== 'chef_hide' &&
      self.gunJamTimer <= 0 &&
      highestSusId &&
      highestSus >= 65
    ) {
      if (this.mode !== 'stalk' && this.mode !== 'ambush') {
        this.mode = 'stalk';
        this.huntTargetId = highestSusId;
        this.modeTimer = 6.0;
      } else if (highestSus >= 90) {
        this.huntTargetId = highestSusId;
      }
    }

    // Occasional sneaky mousetrap placement while patrolling
    this.nextTrapCooldown -= dt;
    if (
      this.nextTrapCooldown <= 0 &&
      this.mode === 'blend_scurry' &&
      world.chef.phase === 'idle' &&
      self.activeTrapIds.length < 2
    ) {
      this.nextTrapCooldown = 20.0 + this.rng() * 14.0;
      this.mode = 'place_trap';
      this.modeTimer = 0.45;
    }

    this.modeTimer -= dt;

    let moveX = 0;
    let moveZ = 0;
    let lookYaw = self.yaw;
    let aimPitch = 0;
    let sprint = false;
    let jump = false;
    let emote: RatEmote = 'none';
    let equippedWeapon: EquippedWeapon = slipWeaponFlash ? 'revolver' : 'none';
    let primaryAction = false;

    if (this.mode === 'chef_hide') {
      if (this.arena.isUnderCover(self.pos)) {
        emote = 'nibble';
      } else if (world.chef.phase === 'sweeping') {
        // Freeze statue-still so Chef doesn't bonk!
        emote = 'groom';
      } else if (this.targetPos) {
        const dx = this.targetPos.x - self.pos.x;
        const dz = this.targetPos.z - self.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 1.0) {
          moveX = dx / dist;
          moveZ = dz / dist;
          lookYaw = Math.atan2(moveX, moveZ);
          sprint = true;
        } else {
          emote = 'nibble';
        }
      }
    } else if (this.mode === 'place_trap') {
      equippedWeapon = 'mousetrap';
      if (this.modeTimer <= 0.15) {
        primaryAction = true;
        this.mode = 'blend_scurry';
        this.pickBlendWaypoint(self.pos);
      }
    } else if (this.mode === 'stalk') {
      const target = world.rats.find((r) => r.id === this.huntTargetId && r.alive);
      if (!target || self.gunJamTimer > 0 || (this.suspicion.get(target.id) ?? 0) < 35) {
        this.huntTargetId = null;
        this.mode = 'blend_scurry';
        this.pickBlendWaypoint(self.pos);
      } else {
        const dx = target.pos.x - self.pos.x;
        const dy = target.pos.y - self.pos.y;
        const dz = target.pos.z - self.pos.z;
        const dist = Math.hypot(dx, dz);
        lookYaw = Math.atan2(dx, dz);

        const hasLOS = this.arena.hasLineOfSight(
          { x: self.pos.x, y: self.pos.y + 0.55, z: self.pos.z },
          { x: target.pos.x, y: target.pos.y + 0.55, z: target.pos.z }
        );

        if (dist <= 15.5 && hasLOS) {
          this.mode = 'ambush';
          this.ambushAimTimer = 0.78; // Dramatic quickdraw telegraph so players can react!
        } else if (dist > 0.5) {
          moveX = dx / dist;
          moveZ = dz / dist;
          // Sprint if target is EXPOSED, otherwise casually close in to stay sneaky
          sprint = target.exposedTimer > 0 || dist > 16;
          aimPitch = Math.atan2(dy, dist);
        }
      }
    } else if (this.mode === 'ambush') {
      const target = world.rats.find((r) => r.id === this.huntTargetId && r.alive);
      if (!target || self.gunJamTimer > 0) {
        this.huntTargetId = null;
        this.mode = 'blend_scurry';
        this.pickBlendWaypoint(self.pos);
      } else {
        equippedWeapon = 'revolver';
        const dx = target.pos.x - self.pos.x;
        const dy = target.pos.y - self.pos.y;
        const dz = target.pos.z - self.pos.z;
        const dist = Math.hypot(dx, dz) || 1;
        // Slight comedic inaccuracy so gunfights feel dramatic and dodgeable
        const aimJitter = (this.rng() - 0.5) * 0.08;
        lookYaw = Math.atan2(dx, dz) + aimJitter;
        aimPitch = Math.max(-0.5, Math.min(0.5, Math.atan2(dy, dist)));

        this.ambushAimTimer -= dt;
        if (this.ambushAimTimer <= 0 && self.fireCooldown <= 0) {
          primaryAction = true;
          this.ambushAimTimer = 0.72;
          // After firing, drop back to stealth if target died or flee briefly
          if (!target.alive) {
            this.huntTargetId = null;
            this.mode = 'blend_scurry';
            this.pickBlendWaypoint(self.pos);
          }
        }
      }
    } else if (this.mode === 'blend_idle') {
      if (this.modeTimer <= 0) {
        if (this.rng() < 0.65) {
          this.mode = 'blend_scurry';
          this.pickBlendWaypoint(self.pos);
        } else {
          this.mode = 'blend_emote';
          this.chosenEmote = this.rng() < 0.6 ? 'nibble' : 'groom';
          this.modeTimer = 1.5 + this.rng() * 2.2;
        }
      }
    } else if (this.mode === 'blend_emote') {
      emote = this.chosenEmote;
      if (this.modeTimer <= 0) {
        this.mode = 'blend_scurry';
        this.pickBlendWaypoint(self.pos);
      }
    } else if (this.mode === 'blend_scurry') {
      if (!this.targetPos) {
        this.pickBlendWaypoint(self.pos);
      } else {
        const dx = this.targetPos.x - self.pos.x;
        const dz = this.targetPos.z - self.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.1 || this.modeTimer <= 0) {
          this.mode = this.rng() < 0.5 ? 'blend_emote' : 'blend_idle';
          this.chosenEmote = this.rng() < 0.55 ? 'nibble' : 'groom';
          this.modeTimer = 1.0 + this.rng() * 2.0;
        } else {
          moveX = dx / dist;
          moveZ = dz / dist;
          lookYaw = Math.atan2(moveX, moveZ);

          if (self.horizontalSpeed < 0.45) {
            this.stuckTimer += dt;
            if (this.stuckTimer > 0.75) {
              this.stuckTimer = 0;
              this.pickBlendWaypoint(self.pos);
              jump = this.rng() < 0.15;
            }
          } else {
            this.stuckTimer = 0;
          }
        }
      }
    }

    return {
      moveDir: { x: moveX, z: moveZ },
      lookYaw,
      aimPitch,
      sprint,
      jump,
      emote,
      equippedWeapon,
      primaryAction,
    };
  }

  private pickBlendWaypoint(from: Vec3Like): void {
    this.modeTimer = 3.2 + this.rng() * 4.5;
    this.stuckTimer = 0;
    const pool = this.arena.waypoints.filter((w) => w.kind !== 'elevated');
    let pick = pool[Math.floor(this.rng() * pool.length)]?.pos ?? { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 4; i++) {
      const c = pool[Math.floor(this.rng() * pool.length)]?.pos;
      if (c && Math.hypot(c.x - from.x, c.z - from.z) > 4.5) {
        pick = c;
        break;
      }
    }
    this.targetPos = {
      x: pick.x + (this.rng() - 0.5) * 2.0,
      y: pick.y,
      z: pick.z + (this.rng() - 0.5) * 2.0,
    };
  }

  private pickNearestCover(from: Vec3Like): Vec3Like {
    const covers = this.arena.waypoints.filter((w) => w.kind === 'cover');
    let best = covers[0]?.pos ?? { x: -10, y: 0, z: 0 };
    let bestDist = Infinity;
    for (const c of covers) {
      const d = Math.hypot(c.pos.x - from.x, c.pos.z - from.z);
      if (d < bestDist) {
        bestDist = d;
        best = c.pos;
      }
    }
    return { ...best };
  }
}
