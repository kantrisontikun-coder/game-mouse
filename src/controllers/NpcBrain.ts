import type { KitchenArenaLayout } from '../core/KitchenArenaLayout';
import type {
  IRatController,
  RatActionInput,
  RatEmote,
  RatState,
  SimEvent,
  Vec3Like,
  WorldSnapshot,
} from '../core/types';

type NpcState = 'idle' | 'scurry' | 'emote' | 'scatter' | 'chef_hide' | 'chef_freeze';

export class NpcBrain implements IRatController {
  public readonly kind = 'npc' as const;

  private arena: KitchenArenaLayout;
  private rng: () => number;

  private state: NpcState = 'idle';
  private stateTimer = 0.6;
  private targetPos: Vec3Like | null = null;
  private chosenEmote: RatEmote = 'nibble';
  private scatterDir: { x: number; z: number } = { x: 0, z: 0 };
  private squeakPending = false;
  private stuckTimer = 0;
  private lastCheckPos: Vec3Like = { x: 0, y: 0, z: 0 };

  constructor(_ratId: string, arena: KitchenArenaLayout, rng: () => number = Math.random) {
    this.arena = arena;
    this.rng = rng;
    this.stateTimer = 0.3 + this.rng() * 1.8;
  }

  public onEvent(event: SimEvent): void {
    if (event.type === 'gunshot' || event.type === 'trap_sprung' || event.type === 'chef_broom_bonk') {
      const evPos = event.type === 'gunshot' ? event.origin : event.pos;
      const dx = this.lastCheckPos.x - evPos.x;
      const dz = this.lastCheckPos.z - evPos.z;
      const distSq = dx * dx + dz * dz;
      const panicRadius = event.type === 'gunshot' ? 17 : 10;
      if (distSq < panicRadius * panicRadius) {
        const dist = Math.sqrt(distSq) || 1;
        const jitter = (this.rng() - 0.5) * 0.9;
        const baseAngle = Math.atan2(dx / dist, dz / dist) + jitter;
        this.scatterDir = { x: Math.sin(baseAngle), z: Math.cos(baseAngle) };
        this.state = 'scatter';
        this.stateTimer = 1.9 + this.rng() * 1.5;
        this.squeakPending = this.rng() < 0.45;
      }
    }
  }

  public update(dt: number, self: RatState, world: WorldSnapshot): RatActionInput {
    this.lastCheckPos.x = self.pos.x;
    this.lastCheckPos.y = self.pos.y;
    this.lastCheckPos.z = self.pos.z;
    self.headYawOffset *= Math.max(0, 1 - 6 * dt);

    // React automatically to Chef's Flashlight Sweep!
    if (world.chef.phase === 'warning' || world.chef.phase === 'sweeping') {
      if (this.state !== 'chef_hide' && this.state !== 'chef_freeze') {
        if (this.arena.isUnderCover(self.pos) || this.rng() < 0.45) {
          this.state = 'chef_freeze';
          this.chosenEmote = this.rng() < 0.55 ? 'nibble' : 'groom';
        } else {
          this.state = 'chef_hide';
          this.targetPos = this.pickNearestCover(self.pos);
        }
      }
    } else if (this.state === 'chef_hide' || this.state === 'chef_freeze') {
      this.state = 'idle';
      this.stateTimer = 0.5 + this.rng() * 1.0;
    }

    this.stateTimer -= dt;

    let moveX = 0;
    let moveZ = 0;
    let lookYaw = self.yaw;
    let sprint = false;
    let jump = false;
    let emote: RatEmote = 'none';

    if (this.state === 'chef_freeze') {
      emote = this.chosenEmote;
    } else if (this.state === 'chef_hide') {
      if (this.arena.isUnderCover(self.pos) || !this.targetPos) {
        // Safely tucked under table/cover — freeze & act innocent!
        this.state = 'chef_freeze';
        this.chosenEmote = 'nibble';
        emote = 'nibble';
      } else {
        const dx = this.targetPos.x - self.pos.x;
        const dz = this.targetPos.z - self.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.1) {
          this.state = 'chef_freeze';
          emote = 'groom';
        } else {
          moveX = dx / dist;
          moveZ = dz / dist;
          lookYaw = Math.atan2(moveX, moveZ);
          // Sprint to cover during warning, walk calmly if sweep already started so Chef doesn't bonk!
          sprint = world.chef.phase === 'warning';
        }
      }
    } else if (this.state === 'scatter') {
      moveX = this.scatterDir.x;
      moveZ = this.scatterDir.z;
      lookYaw = Math.atan2(moveX, moveZ);
      sprint = true;
      if (this.squeakPending) {
        emote = 'squeak';
        this.squeakPending = false;
      }
      if (this.stateTimer <= 0) {
        this.state = 'idle';
        this.stateTimer = 0.8 + this.rng() * 1.4;
      }
    } else if (this.state === 'idle') {
      if (this.stateTimer <= 0) {
        const roll = this.rng();
        if (roll < 0.65) {
          this.startScurry(self.pos);
        } else {
          this.state = 'emote';
          this.chosenEmote = this.rng() < 0.6 ? 'nibble' : 'groom';
          this.stateTimer = 1.6 + this.rng() * 2.4;
          if (this.rng() < 0.14) this.squeakPending = true;
        }
      }
    } else if (this.state === 'emote') {
      emote = this.squeakPending ? 'squeak' : this.chosenEmote;
      this.squeakPending = false;
      if (this.stateTimer <= 0) {
        this.startScurry(self.pos);
      }
    } else if (this.state === 'scurry') {
      if (!this.targetPos) {
        this.startScurry(self.pos);
      } else {
        const dx = this.targetPos.x - self.pos.x;
        const dz = this.targetPos.z - self.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.0 || this.stateTimer <= 0) {
          this.state = this.rng() < 0.55 ? 'emote' : 'idle';
          this.chosenEmote = this.rng() < 0.6 ? 'nibble' : 'groom';
          this.stateTimer = 1.0 + this.rng() * 2.2;
        } else {
          moveX = dx / dist;
          moveZ = dz / dist;
          lookYaw = Math.atan2(moveX, moveZ);

          // Anti-stuck check
          if (self.horizontalSpeed < 0.5) {
            this.stuckTimer += dt;
            if (this.stuckTimer > 0.7) {
              this.stuckTimer = 0;
              this.startScurry(self.pos);
              jump = this.rng() < 0.2;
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
      aimPitch: 0,
      sprint,
      jump,
      emote,
      equippedWeapon: 'none',
      primaryAction: false,
    };
  }

  private startScurry(from: Vec3Like): void {
    this.state = 'scurry';
    this.stateTimer = 3.0 + this.rng() * 4.5;
    this.stuckTimer = 0;

    // Prefer wall-hugging and cheese waypoints like real scurrying kitchen rats
    const candidates = this.arena.waypoints.filter((w) => w.kind !== 'elevated');
    const wallOrCheese = candidates.filter((w) => w.kind === 'wall' || w.kind === 'cheese');
    const pool = this.rng() < 0.72 && wallOrCheese.length > 0 ? wallOrCheese : candidates;

    let pick = pool[Math.floor(this.rng() * pool.length)]?.pos ?? { x: 0, y: 0, z: 0 };
    // Avoid picking the exact same spot
    for (let i = 0; i < 4; i++) {
      const candidate = pool[Math.floor(this.rng() * pool.length)]?.pos;
      if (candidate && Math.hypot(candidate.x - from.x, candidate.z - from.z) > 4.0) {
        pick = candidate;
        break;
      }
    }

    this.targetPos = {
      x: pick.x + (this.rng() - 0.5) * 2.2,
      y: pick.y,
      z: pick.z + (this.rng() - 0.5) * 2.2,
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
    return {
      x: best.x + (this.rng() - 0.5) * 1.6,
      y: best.y,
      z: best.z + (this.rng() - 0.5) * 1.6,
    };
  }
}
