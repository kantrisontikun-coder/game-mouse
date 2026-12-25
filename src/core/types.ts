export type RatRole = 'player' | 'spy' | 'npc';
export type RatEmote = 'none' | 'nibble' | 'groom' | 'squeak';
export type EquippedWeapon = 'none' | 'revolver' | 'mousetrap';
export type SpyTellType = 'none' | 'sunglasses' | 'weapon_flash';
export type MatchStatus = 'ready' | 'playing' | 'won' | 'lost';
export type ChefEventPhase = 'idle' | 'warning' | 'sweeping';

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

/**
 * Unified multiplayer-ready input contract.
 * PlayerController, NpcBrain, SpyBotBrain, and any future WebSocket NetworkController
 * all drive rats strictly through this structure.
 */
export interface RatActionInput {
  moveDir: { x: number; z: number };
  lookYaw: number;
  aimPitch?: number;
  sprint: boolean;
  jump: boolean;
  emote: RatEmote;
  equippedWeapon: EquippedWeapon;
  primaryAction: boolean;
}

export interface RatState {
  id: string;
  displayName: string;
  role: RatRole;
  pos: Vec3Like;
  vel: Vec3Like;
  yaw: number;
  aimPitch: number;
  headYawOffset: number;
  grounded: boolean;
  alive: boolean;

  // Action & equipment state
  equippedWeapon: EquippedWeapon;
  emote: RatEmote;
  isSprinting: boolean;
  horizontalSpeed: number;
  animPhase: number;

  // Timers & status effects
  exposedTimer: number;
  gunJamTimer: number;
  fireCooldown: number;
  recoilTimer: number;
  squeakTimer: number;
  squeakCooldown: number;
  airTumbleTimer: number;
  broomCooldown: number;

  // Ragdoll / airborne spin visual state
  ragdollTimer: number;
  ragdollRot: Vec3Like;
  ragdollSpin: Vec3Like;

  // Spy intentional tells (0.4s slip-ups)
  tellSlipTimer: number;
  tellType: SpyTellType;

  // Traps owned by this rat (max 2 active)
  activeTrapIds: string[];
}

export interface MousetrapState {
  id: string;
  ownerId: string;
  pos: Vec3Like;
  yaw: number;
  armTimer: number;
  triggered: boolean;
  triggerAnimTimer: number;
}

export interface ChefEventState {
  phase: ChefEventPhase;
  cycleTimer: number;
  timeUntilNextSweep: number;
  phaseTimer: number;
  spotlightPos: Vec3Like;
  spotlightRadius: number;
  broomActiveTimer: number;
  broomFromPos: Vec3Like;
  broomToPos: Vec3Like;
  footstepIndex: number;
}

export interface MatchStats {
  spiesTotal: number;
  spiesRemaining: number;
  spiesEliminatedByPlayer: number;
  spiesEliminatedTotal: number;
  innocentsBlasted: number;
  trapsSprung: number;
  broomBonks: number;
  survivalTime: number;
}

export type SimEvent =
  | {
      type: 'gunshot';
      shooterId: string;
      origin: Vec3Like;
      hitPoint: Vec3Like;
      hitRatId: string | null;
    }
  | {
      type: 'rat_eliminated';
      victimId: string;
      victimRole: RatRole;
      victimName: string;
      killerId: string | null;
      killerRole: RatRole | null;
      killerName: string;
      cause: 'revolver' | 'mousetrap';
      pos: Vec3Like;
    }
  | {
      type: 'innocent_shot';
      shooterId: string;
      victimId: string;
      pos: Vec3Like;
    }
  | {
      type: 'gun_jam_click';
      ratId: string;
      pos: Vec3Like;
    }
  | {
      type: 'weapon_toggle';
      ratId: string;
      weapon: EquippedWeapon;
      pos: Vec3Like;
    }
  | {
      type: 'trap_placed';
      trapId: string;
      ownerId: string;
      pos: Vec3Like;
    }
  | {
      type: 'trap_sprung';
      trapId: string;
      ownerId: string;
      victimId: string;
      victimRole: RatRole;
      eliminated: boolean;
      pos: Vec3Like;
    }
  | {
      type: 'squeak';
      ratId: string;
      pos: Vec3Like;
      panicked: boolean;
    }
  | {
      type: 'spy_tell';
      ratId: string;
      tell: SpyTellType;
      pos: Vec3Like;
    }
  | {
      type: 'chef_warning';
      secondsLeft: number;
    }
  | {
      type: 'chef_footstep';
      intensity: number;
    }
  | {
      type: 'chef_sweep_start';
    }
  | {
      type: 'chef_broom_bonk';
      victimId: string;
      victimName: string;
      pos: Vec3Like;
    }
  | {
      type: 'chef_sweep_end';
    }
  | {
      type: 'match_end';
      outcome: 'won' | 'lost';
      stats: MatchStats;
    };

export interface WorldSnapshot {
  time: number;
  rats: readonly RatState[];
  traps: readonly MousetrapState[];
  chef: Readonly<ChefEventState>;
  recentGunshots: readonly { pos: Vec3Like; shooterId: string; age: number }[];
}

export interface IRatController {
  readonly kind: 'player' | 'npc' | 'spy' | 'network';
  update(dt: number, self: RatState, world: WorldSnapshot): RatActionInput;
  onEvent?(event: SimEvent): void;
}
