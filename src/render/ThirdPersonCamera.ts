import { FreeCamera, Scene, Vector3 } from '@babylonjs/core';
import type { KitchenArenaLayout } from '../core/KitchenArenaLayout';
import type { Vec3Like } from '../core/types';

/**
 * Over-the-shoulder 3rd-person Rat Camera with wall-pullback collision,
 * Right-Click Spyglass zoom, and comedic trauma screen shake.
 */
export class ThirdPersonCamera {
  public readonly camera: FreeCamera;
  private currentPos = new Vector3(0, 3, 16);
  private currentTarget = new Vector3(0, 1, 10);
  private aimWorldPoint: Vec3Like = { x: 0, y: 0.6, z: 0 };
  private currentFov = 0.88;
  private shakeTrauma = 0;

  constructor(scene: Scene) {
    this.camera = new FreeCamera('rat-cam', new Vector3(0, 3.2, 16), scene);
    this.camera.minZ = 0.12;
    this.camera.maxZ = 140;
    this.camera.fov = this.currentFov;
    this.camera.inputs.clear();
  }

  public addShake(amount: number): void {
    this.shakeTrauma = Math.min(1.0, this.shakeTrauma + amount);
  }

  public getAimWorldPoint(): Vec3Like {
    return this.aimWorldPoint;
  }

  public update(
    dt: number,
    playerPos: Vec3Like,
    yaw: number,
    pitch: number,
    zooming: boolean,
    arena: KitchenArenaLayout,
    isTitleScreen: boolean,
    time: number
  ): void {
    if (isTitleScreen) {
      // Sweeping dramatic midnight kitchen establishing shot around the Giant Cheese Wedge!
      const angle = time * 0.22;
      const desired = new Vector3(Math.sin(angle) * 16.5, 6.8 + Math.sin(time * 0.5) * 0.6, Math.cos(angle) * 16.5);
      this.currentPos = Vector3.Lerp(this.currentPos, desired, Math.min(1, dt * 4));
      this.currentTarget = Vector3.Lerp(this.currentTarget, new Vector3(0, 1.8, 0), Math.min(1, dt * 4));
      this.camera.position.copyFrom(this.currentPos);
      this.camera.setTarget(this.currentTarget);
      this.camera.fov = 0.88;
      return;
    }

    const targetFov = zooming ? 0.34 : 0.88;
    this.currentFov += (targetFov - this.currentFov) * Math.min(1, dt * 11);
    this.camera.fov = this.currentFov;

    const sinY = Math.sin(yaw);
    const cosY = Math.cos(yaw);
    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);

    const forward = { x: sinY * cosP, y: sinP, z: cosY * cosP };
    const right = { x: cosY, y: 0, z: -sinY };

    // Pivot slightly above the rat's head & offset right over the shoulder
    const shoulderOffset = zooming ? 0.42 : 0.62;
    const pivot = {
      x: playerPos.x + right.x * shoulderOffset,
      y: playerPos.y + (zooming ? 0.98 : 1.18),
      z: playerPos.z + right.z * shoulderOffset,
    };

    const desiredBack = zooming ? 1.85 : 3.95;
    const backDir = { x: -forward.x, y: -forward.y + 0.16, z: -forward.z };
    const bLen = Math.hypot(backDir.x, backDir.y, backDir.z) || 1;
    backDir.x /= bLen;
    backDir.y /= bLen;
    backDir.z /= bLen;

    // Pull camera forward if a wall or giant appliance is behind the rat
    const hitDist = arena.raycastSolids(pivot, backDir, desiredBack);
    const safeDist = Math.max(0.65, hitDist - 0.35);

    const desiredPos = new Vector3(
      pivot.x + backDir.x * safeDist,
      Math.max(0.35, pivot.y + backDir.y * safeDist),
      pivot.z + backDir.z * safeDist
    );

    const lookAhead = 18;
    const desiredTarget = new Vector3(
      pivot.x + forward.x * lookAhead,
      pivot.y + forward.y * lookAhead,
      pivot.z + forward.z * lookAhead
    );

    const smooth = Math.min(1, dt * 18);
    this.currentPos = Vector3.Lerp(this.currentPos, desiredPos, smooth);
    this.currentTarget = Vector3.Lerp(this.currentTarget, desiredTarget, smooth);

    // Compute exact world point under the center crosshair for zero-parallax aiming
    const rayDir = this.currentTarget.subtract(this.currentPos).normalize();
    const camOrigin = { x: this.currentPos.x, y: this.currentPos.y, z: this.currentPos.z };
    const camRayHit = arena.raycastSolids(camOrigin, { x: rayDir.x, y: rayDir.y, z: rayDir.z }, 34);
    const aimDist = Math.max(3.5, camRayHit);
    this.aimWorldPoint = {
      x: camOrigin.x + rayDir.x * aimDist,
      y: camOrigin.y + rayDir.y * aimDist,
      z: camOrigin.z + rayDir.z * aimDist,
    };

    // Comedic trauma shake (gun recoil, chef footsteps, broom bonk)
    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTrauma > 0) {
      const mag = this.shakeTrauma * this.shakeTrauma * 0.36;
      shakeX = (Math.random() - 0.5) * mag;
      shakeY = (Math.random() - 0.5) * mag;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);
    }

    this.camera.position.set(
      this.currentPos.x + shakeX,
      this.currentPos.y + shakeY,
      this.currentPos.z
    );
    this.camera.setTarget(this.currentTarget);
  }
}
