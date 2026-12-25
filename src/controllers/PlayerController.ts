import type { EquippedWeapon, IRatController, RatActionInput, RatEmote, RatState, Vec3Like } from '../core/types';

export class PlayerController implements IRatController {
  public readonly kind = 'player' as const;

  private keys = new Set<string>();
  private cameraYaw = Math.PI; // Facing -Z toward the Giant Cheese Wedge at match start
  private cameraPitch = -0.14;
  private aimWorldPoint: Vec3Like | null = null;
  private equippedWeapon: EquippedWeapon = 'none';
  private activeEmote: RatEmote = 'none';
  private primaryQueued = false;
  private jumpQueued = false;
  private squeakQueued = false;
  private rightMouseDown = false;
  private pointerLocked = false;
  private enabled = false;

  private canvas: HTMLCanvasElement | null = null;
  private onPointerLockChange?: (locked: boolean) => void;
  private onMuteToggle?: () => void;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundMouseMove: (e: MouseEvent) => void;
  private boundMouseDown: (e: MouseEvent) => void;
  private boundMouseUp: (e: MouseEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundPointerLockChange: () => void;
  private boundBlur: () => void;

  constructor(opts?: {
    canvas?: HTMLCanvasElement;
    onPointerLockChange?: (locked: boolean) => void;
    onMuteToggle?: () => void;
  }) {
    this.canvas = opts?.canvas ?? null;
    this.onPointerLockChange = opts?.onPointerLockChange;
    this.onMuteToggle = opts?.onMuteToggle;

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundMouseMove = this.handleMouseMove.bind(this);
    this.boundMouseDown = this.handleMouseDown.bind(this);
    this.boundMouseUp = this.handleMouseUp.bind(this);
    this.boundContextMenu = (e: MouseEvent) => e.preventDefault();
    this.boundPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this.canvas;
      if (!this.pointerLocked) {
        this.rightMouseDown = false;
      }
      this.onPointerLockChange?.(this.pointerLocked);
    };
    this.boundBlur = () => {
      this.keys.clear();
      this.rightMouseDown = false;
    };

    if (typeof window !== 'undefined' && this.canvas) {
      window.addEventListener('keydown', this.boundKeyDown);
      window.addEventListener('keyup', this.boundKeyUp);
      window.addEventListener('mousemove', this.boundMouseMove);
      window.addEventListener('mousedown', this.boundMouseDown);
      window.addEventListener('mouseup', this.boundMouseUp);
      window.addEventListener('blur', this.boundBlur);
      this.canvas.addEventListener('contextmenu', this.boundContextMenu);
      document.addEventListener('pointerlockchange', this.boundPointerLockChange);
    }
  }

  public dispose(): void {
    if (typeof window === 'undefined') return;
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('mousemove', this.boundMouseMove);
    window.removeEventListener('mousedown', this.boundMouseDown);
    window.removeEventListener('mouseup', this.boundMouseUp);
    window.removeEventListener('blur', this.boundBlur);
    this.canvas?.removeEventListener('contextmenu', this.boundContextMenu);
    document.removeEventListener('pointerlockchange', this.boundPointerLockChange);
  }

  public setAimWorldPoint(pt: Vec3Like): void {
    this.aimWorldPoint = pt;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.keys.clear();
      this.primaryQueued = false;
      this.jumpQueued = false;
      this.squeakQueued = false;
      this.rightMouseDown = false;
    }
  }

  public reset(): void {
    this.cameraYaw = Math.PI;
    this.cameraPitch = -0.14;
    this.equippedWeapon = 'none';
    this.activeEmote = 'none';
    this.primaryQueued = false;
    this.jumpQueued = false;
    this.squeakQueued = false;
    this.rightMouseDown = false;
  }

  public requestPointerLock(): void {
    if (!this.canvas || document.pointerLockElement === this.canvas) return;
    try {
      const promise = this.canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          // Ignore pointer lock rejection in headless/automated browsers
        });
      }
    } catch {
      // Ignore in environments without PointerLock
    }
  }

  public isPointerLocked(): boolean {
    return this.pointerLocked;
  }

  public getCameraYaw(): number {
    return this.cameraYaw;
  }

  public getCameraPitch(): number {
    return this.cameraPitch;
  }

  public isZooming(): boolean {
    return this.enabled && this.rightMouseDown;
  }

  public getEquippedWeapon(): EquippedWeapon {
    return this.equippedWeapon;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.code === 'KeyM') {
      this.onMuteToggle?.();
      return;
    }
    if (!this.enabled) return;

    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault();
    }

    if (!e.repeat) {
      if (e.code === 'Space') this.jumpQueued = true;
      if (e.code === 'Digit1') {
        this.equippedWeapon = this.equippedWeapon === 'revolver' ? 'none' : 'revolver';
        this.activeEmote = 'none';
      }
      if (e.code === 'Digit2') {
        this.equippedWeapon = this.equippedWeapon === 'mousetrap' ? 'none' : 'mousetrap';
        this.activeEmote = 'none';
      }
      if (e.code === 'KeyE') {
        this.activeEmote = this.activeEmote === 'nibble' ? 'none' : 'nibble';
        this.equippedWeapon = 'none';
      }
      if (e.code === 'KeyQ') {
        this.activeEmote = this.activeEmote === 'groom' ? 'none' : 'groom';
        this.equippedWeapon = 'none';
      }
      if (e.code === 'KeyF') {
        this.squeakQueued = true;
      }
    }

    this.keys.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.enabled) return;
    if (!this.pointerLocked && (e.buttons & 2) === 0) return;

    const sens = this.rightMouseDown ? 0.0014 : 0.0026;
    this.cameraYaw += e.movementX * sens;
    this.cameraPitch = Math.max(-0.62, Math.min(0.48, this.cameraPitch - e.movementY * sens));
  }

  private handleMouseDown(e: MouseEvent): void {
    if (!this.enabled) return;
    if (e.target !== this.canvas && !this.pointerLocked) return;

    if (e.button === 0) {
      if (!this.pointerLocked) {
        this.requestPointerLock();
      }
      if (this.equippedWeapon !== 'none') {
        this.primaryQueued = true;
      }
    } else if (e.button === 2) {
      this.rightMouseDown = true;
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 2) {
      this.rightMouseDown = false;
    }
  }

  public update(_dt: number, self: RatState): RatActionInput {
    let forward = 0;
    let right = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;

    const sinY = Math.sin(this.cameraYaw);
    const cosY = Math.cos(this.cameraYaw);
    // Forward is (sinY, cosY), Right is (cosY, -sinY) in left-handed Babylon Y-up coordinates
    const moveX = sinY * forward + cosY * right;
    const moveZ = cosY * forward - sinY * right;

    const isMoving = Math.abs(forward) > 0 || Math.abs(right) > 0;
    if (isMoving && this.activeEmote !== 'none') {
      this.activeEmote = 'none';
    }

    const sprint = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    // When holding a weapon or zooming, converge aim toward center crosshair; otherwise face movement direction
    let lookYaw = this.cameraYaw;
    let aimPitch = this.cameraPitch;
    if (this.equippedWeapon === 'revolver' && this.aimWorldPoint) {
      const dx = this.aimWorldPoint.x - self.pos.x;
      const dy = this.aimWorldPoint.y - (self.pos.y + 0.55);
      const dz = this.aimWorldPoint.z - self.pos.z;
      const horiz = Math.hypot(dx, dz);
      if (horiz > 0.25) {
        lookYaw = Math.atan2(dx, dz);
        aimPitch = Math.max(-0.62, Math.min(0.48, Math.atan2(dy, horiz)));
      }
    } else if (this.equippedWeapon === 'none' && !this.rightMouseDown) {
      if (isMoving) {
        lookYaw = Math.atan2(moveX, moveZ);
      } else {
        lookYaw = self.yaw;
      }
    }

    let emote: RatEmote = this.activeEmote;
    if (this.squeakQueued) {
      emote = 'squeak';
      this.squeakQueued = false;
    }

    const input: RatActionInput = {
      moveDir: { x: moveX, z: moveZ },
      lookYaw,
      aimPitch,
      sprint,
      jump: this.jumpQueued,
      emote,
      equippedWeapon: this.equippedWeapon,
      primaryAction: this.primaryQueued,
    };

    this.jumpQueued = false;
    this.primaryQueued = false;
    return input;
  }
}
