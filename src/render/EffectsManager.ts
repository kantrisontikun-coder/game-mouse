import {
  Camera,
  Color3,
  Matrix,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  Vector3,
} from '@babylonjs/core';
import type { Vec3Like } from '../core/types';

interface PuffParticle {
  mesh: Mesh;
  vel: Vector3;
  age: number;
  maxAge: number;
  startScale: number;
}

interface TracerBeam {
  mesh: Mesh;
  age: number;
  maxAge: number;
}

interface ExpandingRing {
  mesh: Mesh;
  age: number;
  maxAge: number;
  maxScale: number;
}

interface ComicPopup {
  el: HTMLDivElement;
  worldPos: Vector3;
  age: number;
  maxAge: number;
}

/**
 * Over-the-top cartoon VFX & comic floating popups ("BANG!", "BOING!!", "EXPOSED!!", "BONK!").
 */
export class EffectsManager {
  private scene: Scene;
  private overlayContainer: HTMLElement;

  private puffs: PuffParticle[] = [];
  private tracers: TracerBeam[] = [];
  private rings: ExpandingRing[] = [];
  private popups: ComicPopup[] = [];

  private whitePuffMat: StandardMaterial;
  private goldPuffMat: StandardMaterial;
  private redPuffMat: StandardMaterial;
  private smokePuffMat: StandardMaterial;
  private tracerMat: StandardMaterial;
  private ringMat: StandardMaterial;

  constructor(scene: Scene, overlayContainer: HTMLElement) {
    this.scene = scene;
    this.overlayContainer = overlayContainer;

    this.whitePuffMat = this.makeMat('fx-white', new Color3(1, 0.98, 0.92));
    this.goldPuffMat = this.makeMat('fx-gold', new Color3(1, 0.82, 0.2));
    this.redPuffMat = this.makeMat('fx-red', new Color3(1, 0.25, 0.25));
    this.smokePuffMat = this.makeMat('fx-smoke', new Color3(0.24, 0.24, 0.28));

    this.tracerMat = new StandardMaterial('fx-tracer', scene);
    this.tracerMat.emissiveColor = new Color3(1, 0.92, 0.42);
    this.tracerMat.diffuseColor = Color3.Black();
    this.tracerMat.disableLighting = true;
    this.tracerMat.freeze();

    this.ringMat = new StandardMaterial('fx-ring', scene);
    this.ringMat.emissiveColor = new Color3(1, 0.94, 0.64);
    this.ringMat.diffuseColor = Color3.Black();
    this.ringMat.alpha = 0.7;
    this.ringMat.disableLighting = true;
  }

  private makeMat(name: string, emissive: Color3): StandardMaterial {
    const m = new StandardMaterial(name, this.scene);
    m.emissiveColor = emissive;
    m.diffuseColor = emissive;
    m.disableLighting = true;
    m.freeze();
    return m;
  }

  public spawnGunshot(origin: Vec3Like, hitPoint: Vec3Like): void {
    const from = new Vector3(origin.x, origin.y, origin.z);
    const to = new Vector3(hitPoint.x, hitPoint.y, hitPoint.z);
    const diff = to.subtract(from);
    const dist = Math.max(0.2, diff.length());

    const beam = MeshBuilder.CreateCylinder('tracer', { diameter: 0.09, height: dist, tessellation: 6 }, this.scene);
    beam.material = this.tracerMat;
    beam.isPickable = false;
    beam.position = from.add(to).scale(0.5);

    const up = Vector3.Up();
    const dir = diff.normalize();
    const axis = Vector3.Cross(up, dir);
    if (axis.lengthSquared() > 1e-6) {
      const angle = Math.acos(Math.max(-1, Math.min(1, Vector3.Dot(up, dir))));
      beam.rotate(axis.normalize(), angle);
    }
    this.tracers.push({ mesh: beam, age: 0, maxAge: 0.14 });

    // Muzzle flash star puffs
    this.spawnPuffBurst(origin, 5, 'gold', 4.5, 0.28);
    this.spawnPuffBurst(hitPoint, 6, 'white', 5.2, 0.35);
    this.spawnComicPopup(origin, 'BANG!', '#f6c445');
  }

  public spawnEliminationBurst(pos: Vec3Like, isSpy: boolean): void {
    this.spawnPuffBurst(pos, 12, isSpy ? 'gold' : 'red', 7.5, 0.55);
    this.spawnComicPopup(
      { x: pos.x, y: pos.y + 1.1, z: pos.z },
      isSpy ? 'SPY BUSTED!' : 'OOPS! INNOCENT!',
      isSpy ? '#4ade80' : '#f87171'
    );
  }

  public spawnBoing(pos: Vec3Like): void {
    this.spawnPuffBurst(pos, 10, 'gold', 8.0, 0.52);
    this.spawnRing(pos, 3.6, 0.42);
    this.spawnComicPopup({ x: pos.x, y: pos.y + 1.2, z: pos.z }, 'BOING!!', '#facc15');
  }

  public spawnBroomBonk(pos: Vec3Like): void {
    this.spawnPuffBurst(pos, 12, 'red', 9.0, 0.58);
    this.spawnRing(pos, 4.4, 0.48);
    this.spawnComicPopup({ x: pos.x, y: pos.y + 1.4, z: pos.z }, 'BONK!! EXPOSED!', '#ef4444');
  }

  public spawnGunJamPuff(pos: Vec3Like): void {
    this.spawnPuffBurst({ x: pos.x, y: pos.y + 0.65, z: pos.z }, 5, 'smoke', 2.8, 0.5);
    this.spawnComicPopup({ x: pos.x, y: pos.y + 1.1, z: pos.z }, 'JAMMED! *click*', '#fb923c');
  }

  public spawnSqueakRing(pos: Vec3Like, panicked: boolean): void {
    this.spawnRing({ x: pos.x, y: pos.y + 0.55, z: pos.z }, panicked ? 2.4 : 1.7, 0.35);
    if (panicked) {
      this.spawnComicPopup({ x: pos.x, y: pos.y + 1.0, z: pos.z }, 'EEK!!', '#fde68a');
    }
  }

  public spawnPuffBurst(
    pos: Vec3Like,
    count: number,
    color: 'white' | 'gold' | 'red' | 'smoke',
    speed: number,
    scale: number
  ): void {
    const mat =
      color === 'gold'
        ? this.goldPuffMat
        : color === 'red'
          ? this.redPuffMat
          : color === 'smoke'
            ? this.smokePuffMat
            : this.whitePuffMat;

    for (let i = 0; i < count; i++) {
      const mesh = MeshBuilder.CreatePolyhedron('puff', { type: 1, size: 0.45 }, this.scene);
      mesh.material = mat;
      mesh.isPickable = false;
      mesh.position.set(pos.x, pos.y + 0.35, pos.z);
      mesh.scaling.setAll(scale);

      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const vel = new Vector3(Math.cos(angle) * spd, 2.2 + Math.random() * speed * 0.65, Math.sin(angle) * spd);
      this.puffs.push({ mesh, vel, age: 0, maxAge: 0.42 + Math.random() * 0.28, startScale: scale });
    }
  }

  private spawnRing(pos: Vec3Like, maxScale: number, maxAge: number): void {
    const mesh = MeshBuilder.CreateTorus('fx-ring-inst', { diameter: 1, thickness: 0.08, tessellation: 18 }, this.scene);
    mesh.material = this.ringMat;
    mesh.isPickable = false;
    mesh.position.set(pos.x, pos.y + 0.15, pos.z);
    mesh.scaling.setAll(0.3);
    this.rings.push({ mesh, age: 0, maxAge, maxScale });
  }

  public spawnComicPopup(pos: Vec3Like, text: string, color: string): void {
    if (this.popups.length > 12) return;
    const el = document.createElement('div');
    el.className = 'comic-popup';
    el.textContent = text;
    el.style.color = color;
    this.overlayContainer.appendChild(el);
    this.popups.push({
      el,
      worldPos: new Vector3(pos.x, pos.y, pos.z),
      age: 0,
      maxAge: 0.95,
    });
  }

  public update(dt: number, camera: Camera): void {
    // Update puffs
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.mesh.dispose();
        this.puffs.splice(i, 1);
        continue;
      }
      p.vel.y -= 8.0 * dt;
      p.mesh.position.addInPlaceFromFloats(p.vel.x * dt, p.vel.y * dt, p.vel.z * dt);
      p.mesh.rotation.x += 5 * dt;
      p.mesh.rotation.y += 6 * dt;
      const t = 1 - p.age / p.maxAge;
      p.mesh.scaling.setAll(p.startScale * Math.max(0.05, t));
    }

    // Update bullet tracers
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.age += dt;
      if (tr.age >= tr.maxAge) {
        tr.mesh.dispose();
        this.tracers.splice(i, 1);
        continue;
      }
      const s = 1 - tr.age / tr.maxAge;
      tr.mesh.scaling.set(s, 1, s);
    }

    // Update expanding rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.maxAge) {
        r.mesh.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const t = r.age / r.maxAge;
      const sc = 0.3 + t * r.maxScale;
      r.mesh.scaling.set(sc, 1, sc);
    }

    // Project floating comic popups to 2D screen space
    const engine = this.scene.getEngine();
    const w = engine.getRenderWidth();
    const h = engine.getRenderHeight();
    const viewport = camera.viewport.toGlobal(w, h);
    const transform = this.scene.getTransformMatrix();

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const pop = this.popups[i];
      pop.age += dt;
      if (pop.age >= pop.maxAge) {
        pop.el.remove();
        this.popups.splice(i, 1);
        continue;
      }
      pop.worldPos.y += dt * 1.45;
      const projected = Vector3.Project(pop.worldPos, Matrix.Identity(), transform, viewport);
      if (projected.z < 0 || projected.z > 1) {
        pop.el.style.opacity = '0';
        continue;
      }
      const alpha = Math.min(1, (1 - pop.age / pop.maxAge) * 1.6);
      const scale = 0.85 + Math.sin(Math.min(1, pop.age * 6) * Math.PI * 0.5) * 0.25;
      pop.el.style.opacity = String(alpha);
      pop.el.style.transform = `translate3d(${projected.x.toFixed(1)}px, ${projected.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(2)})`;
    }
  }

  public clearPopups(): void {
    for (const pop of this.popups) pop.el.remove();
    this.popups = [];
  }
}
