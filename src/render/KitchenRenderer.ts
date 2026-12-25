import {
  Color3,
  Color4,
  DirectionalLight,
  DynamicTexture,
  HemisphericLight,
  Mesh,
  MeshBuilder,
  PointLight,
  Scene,
  SpotLight,
  StandardMaterial,
  TransformNode,
  Vector3,
} from '@babylonjs/core';
import { ARENA_HALF, KitchenArenaLayout, WALL_HEIGHT } from '../core/KitchenArenaLayout';
import type { ChefEventState } from '../core/types';
import type { AssetLoader } from './AssetLoader';

export class KitchenRenderer {
  private chefSpotLight!: SpotLight;
  private chefConeMesh!: Mesh;
  private chefRingMesh!: Mesh;
  private broomRoot!: TransformNode;

  constructor(scene: Scene, arena: KitchenArenaLayout, loader: AssetLoader) {
    this.setupAtmosphere(scene);
    this.buildRoomShell(scene, arena);
    this.buildDiningTableAndRamps(scene, arena);
    this.placeExternalProps(scene, arena, loader);
    this.buildChefSweepRig(scene);
  }

  private setupAtmosphere(scene: Scene): void {
    scene.clearColor = new Color4(0.055, 0.08, 0.145, 1);
    scene.fogMode = Scene.FOGMODE_EXP2;
    scene.fogDensity = 0.011;
    scene.fogColor = new Color3(0.06, 0.085, 0.16);

    // Midnight cool-silver hemispheric bounce light (crisp readability for 51 rats!)
    const hemi = new HemisphericLight('midnight-hemi', new Vector3(0.15, 1, -0.1), scene);
    hemi.intensity = 1.08;
    hemi.diffuse = new Color3(0.82, 0.89, 1.0);
    hemi.groundColor = new Color3(0.26, 0.28, 0.42);

    // Moonlight shaft coming from the giant kitchen window
    const moon = new DirectionalLight('moon-dir', new Vector3(0.52, -0.78, 0.34), scene);
    moon.intensity = 1.15;
    moon.diffuse = new Color3(0.82, 0.9, 1.0);
    moon.specular = new Color3(0.5, 0.6, 0.8);

    // Warm cozy cheddar glow over the Central Giant Cheese Wedge & Kitchen Island
    const cheeseGlow = new PointLight('cheese-warm', new Vector3(0, 6.2, 0), scene);
    cheeseGlow.intensity = 0.82;
    cheeseGlow.range = 28;
    cheeseGlow.diffuse = new Color3(1.0, 0.84, 0.48);

    const counterGlow = new PointLight('counter-warm', new Vector3(0, 5.5, -14.5), scene);
    counterGlow.intensity = 0.65;
    counterGlow.range = 28;
    counterGlow.diffuse = new Color3(1.0, 0.78, 0.48);

    const southFill = new PointLight('south-moon-fill', new Vector3(-2, 7.5, 11.5), scene);
    southFill.intensity = 0.58;
    southFill.range = 28;
    southFill.diffuse = new Color3(0.72, 0.84, 1.0);
  }

  private buildRoomShell(scene: Scene, arena: KitchenArenaLayout): void {
    const size = ARENA_HALF * 2;

    // 1. Checkered midnight linoleum floor
    const floorTex = new DynamicTexture('floor-checker', 512, scene, true);
    const fCtx = floorTex.getContext();
    const tiles = 8;
    const step = 512 / tiles;
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const light = (x + y) % 2 === 0;
        fCtx.fillStyle = light ? '#46526d' : '#252d42';
        fCtx.fillRect(x * step, y * step, step, step);
        fCtx.strokeStyle = 'rgba(10, 14, 24, 0.35)';
        fCtx.lineWidth = 3;
        fCtx.strokeRect(x * step + 1, y * step + 1, step - 2, step - 2);
      }
    }
    floorTex.update();
    floorTex.uScale = 5;
    floorTex.vScale = 5;

    const floorMat = new StandardMaterial('floor-mat', scene);
    floorMat.diffuseTexture = floorTex;
    floorMat.specularColor = new Color3(0.18, 0.22, 0.3);
    floorMat.specularPower = 24;
    floorMat.freeze();

    const floor = MeshBuilder.CreateGround('kitchen-floor', { width: size, height: size }, scene);
    floor.material = floorMat;
    floor.freezeWorldMatrix();

    // 2. Subway-tiled midnight kitchen walls
    const wallTex = new DynamicTexture('wall-tile', 512, scene, true);
    const wCtx = wallTex.getContext();
    wCtx.fillStyle = '#1b2438';
    wCtx.fillRect(0, 0, 512, 512);
    wCtx.strokeStyle = '#2d3a57';
    wCtx.lineWidth = 4;
    for (let row = 0; row < 12; row++) {
      const y = row * (512 / 12);
      const offset = (row % 2) * 32;
      for (let col = -1; col < 9; col++) {
        wCtx.fillStyle = (row + col) % 3 === 0 ? '#232f48' : '#1d283f';
        wCtx.fillRect(col * 64 + offset + 3, y + 3, 58, 512 / 12 - 6);
        wCtx.strokeRect(col * 64 + offset, y, 64, 512 / 12);
      }
    }
    wallTex.update();
    wallTex.uScale = 4;
    wallTex.vScale = 2;

    const wallMat = new StandardMaterial('wall-mat', scene);
    wallMat.diffuseTexture = wallTex;
    wallMat.specularColor = new Color3(0.1, 0.12, 0.16);
    wallMat.freeze();

    const walls = [
      { pos: new Vector3(0, WALL_HEIGHT / 2, -ARENA_HALF), rotY: 0 },
      { pos: new Vector3(0, WALL_HEIGHT / 2, ARENA_HALF), rotY: Math.PI },
      { pos: new Vector3(-ARENA_HALF, WALL_HEIGHT / 2, 0), rotY: -Math.PI / 2 },
      { pos: new Vector3(ARENA_HALF, WALL_HEIGHT / 2, 0), rotY: Math.PI / 2 },
    ];
    walls.forEach((w, idx) => {
      const wall = MeshBuilder.CreatePlane(`wall-${idx}`, { width: size, height: WALL_HEIGHT }, scene);
      wall.position = w.pos;
      wall.rotation.y = w.rotY;
      wall.material = wallMat;
      wall.freezeWorldMatrix();
    });

    // Chunky wooden baseboards around the entire kitchen
    const baseMat = new StandardMaterial('baseboard-mat', scene);
    baseMat.diffuseColor = new Color3(0.24, 0.18, 0.14);
    baseMat.specularColor = Color3.Black();
    baseMat.freeze();

    const baseConfigs = [
      { w: size, d: 0.35, x: 0, z: -ARENA_HALF + 0.15 },
      { w: size, d: 0.35, x: 0, z: ARENA_HALF - 0.15 },
      { w: 0.35, d: size, x: -ARENA_HALF + 0.15, z: 0 },
      { w: 0.35, d: size, x: ARENA_HALF - 0.15, z: 0 },
    ];
    baseConfigs.forEach((b, i) => {
      const mesh = MeshBuilder.CreateBox(`baseboard-${i}`, { width: b.w, height: 1.05, depth: b.d }, scene);
      mesh.position.set(b.x, 0.525, b.z);
      mesh.material = baseMat;
      mesh.freezeWorldMatrix();
    });

    // Glowing midnight moon window on West Wall
    const winFrameMat = new StandardMaterial('win-frame-mat', scene);
    winFrameMat.diffuseColor = new Color3(0.32, 0.25, 0.2);
    winFrameMat.freeze();

    const winGlowMat = new StandardMaterial('win-glow-mat', scene);
    winGlowMat.emissiveColor = new Color3(0.42, 0.62, 0.96);
    winGlowMat.diffuseColor = new Color3(0.5, 0.72, 1.0);
    winGlowMat.freeze();

    const winPane = MeshBuilder.CreateBox('moon-window', { width: 0.2, height: 5.5, depth: 8.5 }, scene);
    winPane.position.set(-ARENA_HALF + 0.12, 8.2, -1.0);
    winPane.material = winGlowMat;
    winPane.freezeWorldMatrix();

    const crossH = MeshBuilder.CreateBox('win-bar-h', { width: 0.32, height: 0.28, depth: 8.7 }, scene);
    crossH.position.set(-ARENA_HALF + 0.18, 8.2, -1.0);
    crossH.material = winFrameMat;
    crossH.freezeWorldMatrix();

    const crossV = MeshBuilder.CreateBox('win-bar-v', { width: 0.32, height: 5.7, depth: 0.28 }, scene);
    crossV.position.set(-ARENA_HALF + 0.18, 8.2, -1.0);
    crossV.material = winFrameMat;
    crossV.freezeWorldMatrix();

    // 3. Baseboard Mouseholes (8 cartoon dark arched tunnels!)
    const holeMat = new StandardMaterial('mousehole-dark', scene);
    holeMat.diffuseColor = new Color3(0.02, 0.02, 0.04);
    holeMat.emissiveColor = new Color3(0.01, 0.01, 0.02);
    holeMat.specularColor = Color3.Black();
    holeMat.freeze();

    const trimMat = new StandardMaterial('mousehole-trim', scene);
    trimMat.diffuseColor = new Color3(0.45, 0.32, 0.2);
    trimMat.specularColor = Color3.Black();
    trimMat.freeze();

    for (const mh of arena.mouseholes) {
      const root = new TransformNode(mh.id, scene);
      root.position.set(mh.pos.x, mh.pos.y, mh.pos.z);
      root.rotation.y = mh.rotY;

      const arch = MeshBuilder.CreateCylinder(
        `${mh.id}-arch`,
        { diameter: 1.35, height: 0.24, tessellation: 14 },
        scene
      );
      arch.rotation.x = Math.PI / 2;
      arch.position.set(0, 0.52, 0.16);
      arch.material = holeMat;
      arch.parent = root;
      arch.freezeWorldMatrix();

      const rim = MeshBuilder.CreateTorus(
        `${mh.id}-rim`,
        { diameter: 1.42, thickness: 0.14, tessellation: 14 },
        scene
      );
      rim.rotation.x = Math.PI / 2;
      rim.position.set(0, 0.52, 0.2);
      rim.material = trimMat;
      rim.parent = root;
      rim.freezeWorldMatrix();
    }
  }

  private buildDiningTableAndRamps(scene: Scene, arena: KitchenArenaLayout): void {
    // Giant Dining Table (warm oak wood matching the exact open crawlspace colliders!)
    const woodMat = new StandardMaterial('giant-wood-mat', scene);
    woodMat.diffuseColor = new Color3(0.48, 0.31, 0.18);
    woodMat.specularColor = new Color3(0.14, 0.1, 0.07);
    woodMat.freeze();

    const tabletop = MeshBuilder.CreateBox('dining-tabletop', { width: 7.4, height: 0.72, depth: 10.6 }, scene);
    tabletop.position.set(-10.0, 3.49, 0);
    tabletop.material = woodMat;
    tabletop.freezeWorldMatrix();

    const legCoords = [
      [-13.1, -4.7],
      [-6.9, -4.7],
      [-13.1, 4.7],
      [-6.9, 4.7],
    ];
    legCoords.forEach(([lx, lz], i) => {
      const leg = MeshBuilder.CreateBox(`dining-leg-${i}`, { width: 0.92, height: 3.15, depth: 0.92 }, scene);
      leg.position.set(lx, 1.575, lz);
      leg.material = woodMat;
      leg.freezeWorldMatrix();
    });

    // Subtle safe-cover floor rug underneath the dining table so players spot the hiding spot!
    const rugMat = new StandardMaterial('cover-rug-mat', scene);
    rugMat.diffuseColor = new Color3(0.46, 0.18, 0.18);
    rugMat.specularColor = Color3.Black();
    rugMat.freeze();

    const rug = MeshBuilder.CreateBox('table-rug', { width: 6.4, height: 0.04, depth: 9.4 }, scene);
    rug.position.set(-10.0, 0.02, 0);
    rug.material = rugMat;
    rug.freezeWorldMatrix();

    // Corrugated Cardboard Box Ramps (climbable inclined surfaces with yellow/tan tape stripes!)
    const rampTex = new DynamicTexture('cardboard-ramp-tex', 256, scene, true);
    const rCtx = rampTex.getContext();
    rCtx.fillStyle = '#a4774c';
    rCtx.fillRect(0, 0, 256, 256);
    // Corrugated ribs
    rCtx.fillStyle = 'rgba(65, 42, 22, 0.22)';
    for (let y = 0; y < 256; y += 16) {
      rCtx.fillRect(0, y, 256, 6);
    }
    // Packing tape stripe down the center
    rCtx.fillStyle = '#e7c677';
    rCtx.fillRect(108, 0, 40, 256);
    // Cute chevron climb arrows!
    rCtx.strokeStyle = 'rgba(62, 38, 18, 0.55)';
    rCtx.lineWidth = 6;
    for (let y = 40; y < 240; y += 64) {
      rCtx.beginPath();
      rCtx.moveTo(86, y + 18);
      rCtx.lineTo(128, y);
      rCtx.lineTo(170, y + 18);
      rCtx.stroke();
    }
    rampTex.update();

    const rampMat = new StandardMaterial('cardboard-ramp-mat', scene);
    rampMat.diffuseTexture = rampTex;
    rampMat.specularColor = new Color3(0.08, 0.06, 0.04);
    rampMat.freeze();

    for (const r of arena.ramps) {
      const spanX = r.maxX - r.minX;
      const spanZ = r.maxZ - r.minZ;
      const rise = r.highY - r.lowY;
      const run = r.axis === '+x' || r.axis === '-x' ? spanX : spanZ;
      const width = r.axis === '+x' || r.axis === '-x' ? spanZ : spanX;
      const length = Math.hypot(run, rise);
      const slopeAngle = Math.atan2(rise, run);

      const plank = MeshBuilder.CreateBox(r.id, { width, height: 0.2, depth: length }, scene);
      const cx = (r.minX + r.maxX) * 0.5;
      const cz = (r.minZ + r.maxZ) * 0.5;
      const cy = (r.lowY + r.highY) * 0.5 - 0.08;
      plank.position.set(cx, cy, cz);

      if (r.axis === '+z') {
        plank.rotation.y = 0;
        plank.rotation.x = -slopeAngle;
      } else if (r.axis === '-z') {
        plank.rotation.y = Math.PI;
        plank.rotation.x = -slopeAngle;
      } else if (r.axis === '+x') {
        plank.rotation.y = Math.PI / 2;
        plank.rotation.x = -slopeAngle;
      } else {
        plank.rotation.y = -Math.PI / 2;
        plank.rotation.x = -slopeAngle;
      }

      plank.material = rampMat;
      plank.freezeWorldMatrix();
    }
  }

  private placeExternalProps(scene: Scene, arena: KitchenArenaLayout, loader: AssetLoader): void {
    const fallbackMat = new StandardMaterial('prop-fallback-mat', scene);
    fallbackMat.diffuseColor = new Color3(0.75, 0.65, 0.4);
    fallbackMat.freeze();

    for (const spec of arena.props) {
      const node = loader.instantiateModel(spec.model, spec.id, scene, true);
      if (node) {
        node.position.set(spec.pos.x, spec.pos.y, spec.pos.z);
        node.rotation.y = spec.rotY;
        node.scaling.set(spec.scale.x, spec.scale.y, spec.scale.z);
        node.computeWorldMatrix(true);
        for (const m of node.getChildMeshes(false)) {
          m.freezeWorldMatrix();
        }
      } else {
        // Fallback primitive if a GLB fails to load
        const box = MeshBuilder.CreateBox(spec.id, { size: 1.8 }, scene);
        box.position.set(spec.pos.x, spec.pos.y + 0.9, spec.pos.z);
        box.material = fallbackMat;
        box.freezeWorldMatrix();
      }
    }

    // Add a subtle cheddar beacon pedestal glow around the Giant Central Cheese Wedge
    const cheeseRingMat = new StandardMaterial('cheese-accent-mat', scene);
    cheeseRingMat.emissiveColor = new Color3(0.85, 0.62, 0.14);
    cheeseRingMat.alpha = 0.25;
    cheeseRingMat.freeze();

    const cheeseGlowDisc = MeshBuilder.CreateDisc('cheese-glow', { radius: 3.4, tessellation: 24 }, scene);
    cheeseGlowDisc.rotation.x = Math.PI / 2;
    cheeseGlowDisc.position.set(0, 0.025, 0);
    cheeseGlowDisc.material = cheeseRingMat;
    cheeseGlowDisc.freezeWorldMatrix();
  }

  private buildChefSweepRig(scene: Scene): void {
    // 1. Overhead Chef Flashlight Spotlight
    this.chefSpotLight = new SpotLight(
      'chef-spotlight',
      new Vector3(0, 15, -26),
      new Vector3(0, -1, 0),
      Math.PI / 2.8,
      1.6,
      scene
    );
    this.chefSpotLight.diffuse = new Color3(1.0, 0.96, 0.78);
    this.chefSpotLight.intensity = 0;

    // Translucent volumetric spotlight cone
    const coneMat = new StandardMaterial('chef-cone-mat', scene);
    coneMat.emissiveColor = new Color3(1.0, 0.93, 0.58);
    coneMat.diffuseColor = Color3.Black();
    coneMat.alpha = 0.16;
    coneMat.backFaceCulling = false;
    coneMat.disableLighting = true;

    this.chefConeMesh = MeshBuilder.CreateCylinder(
      'chef-cone',
      { diameterTop: 1.2, diameterBottom: 12.6, height: 15, tessellation: 24 },
      scene
    );
    this.chefConeMesh.material = coneMat;
    this.chefConeMesh.isVisible = false;
    this.chefConeMesh.isPickable = false;

    // Pulsing crimson-gold danger ring on the floor under the spotlight
    const ringMat = new StandardMaterial('chef-ring-mat', scene);
    ringMat.emissiveColor = new Color3(1.0, 0.32, 0.22);
    ringMat.diffuseColor = Color3.Black();
    ringMat.alpha = 0.65;
    ringMat.disableLighting = true;

    this.chefRingMesh = MeshBuilder.CreateTorus(
      'chef-floor-ring',
      { diameter: 12.4, thickness: 0.24, tessellation: 36 },
      scene
    );
    this.chefRingMesh.material = ringMat;
    this.chefRingMesh.position.y = 0.08;
    this.chefRingMesh.isVisible = false;
    this.chefRingMesh.isPickable = false;

    // 2. Giant Comedic Chef's Broom (swoops down to BONK caught rats!)
    this.broomRoot = new TransformNode('chef-broom', scene);
    const handleMat = new StandardMaterial('broom-handle-mat', scene);
    handleMat.diffuseColor = new Color3(0.62, 0.42, 0.22);
    handleMat.freeze();

    const strawMat = new StandardMaterial('broom-straw-mat', scene);
    strawMat.diffuseColor = new Color3(0.92, 0.78, 0.34);
    strawMat.emissiveColor = new Color3(0.15, 0.1, 0.02);
    strawMat.freeze();

    const bandMat = new StandardMaterial('broom-band-mat', scene);
    bandMat.diffuseColor = new Color3(0.86, 0.18, 0.18);
    bandMat.freeze();

    const handle = MeshBuilder.CreateCylinder('broom-handle', { diameter: 0.42, height: 12 }, scene);
    handle.position.y = 6.8;
    handle.material = handleMat;
    handle.parent = this.broomRoot;

    const head = MeshBuilder.CreateCylinder(
      'broom-bristles',
      { diameterTop: 0.75, diameterBottom: 3.1, height: 2.6, tessellation: 10 },
      scene
    );
    head.position.y = 1.2;
    head.scaling.set(1.3, 1, 0.48);
    head.material = strawMat;
    head.parent = this.broomRoot;

    const band = MeshBuilder.CreateCylinder('broom-band', { diameter: 1.0, height: 0.42, tessellation: 10 }, scene);
    band.position.y = 2.3;
    band.scaling.set(1.2, 1, 0.55);
    band.material = bandMat;
    band.parent = this.broomRoot;

    this.broomRoot.setEnabled(false);
  }

  public updateChefVisuals(chef: ChefEventState, time: number): void {
    const isSweeping = chef.phase === 'sweeping';
    this.chefConeMesh.isVisible = isSweeping;
    this.chefRingMesh.isVisible = isSweeping;

    if (isSweeping) {
      this.chefSpotLight.intensity = 2.6;
      const sx = chef.spotlightPos.x;
      const sz = chef.spotlightPos.z;
      this.chefSpotLight.position.set(sx * 0.65, 15.0, sz * 0.65);
      const dir = new Vector3(sx - this.chefSpotLight.position.x, -15.0, sz - this.chefSpotLight.position.z).normalize();
      this.chefSpotLight.direction.copyFrom(dir);

      this.chefConeMesh.position.set(sx, 7.5, sz);
      this.chefRingMesh.position.set(sx, 0.08, sz);
      const pulse = 1.0 + Math.sin(time * 16) * 0.035;
      this.chefRingMesh.scaling.set(pulse, 1, pulse);
    } else {
      this.chefSpotLight.intensity = 0;
    }

    // Animate Giant Chef's Broom swat arc!
    if (chef.broomActiveTimer > 0) {
      this.broomRoot.setEnabled(true);
      const t = 1 - chef.broomActiveTimer / 0.65;
      // Dramatic fast swoop down then swipe across!
      const swing = Math.sin(t * Math.PI);
      const bx = chef.broomFromPos.x + (chef.broomToPos.x - chef.broomFromPos.x) * Math.min(1, t * 1.45);
      const bz = chef.broomFromPos.z + (chef.broomToPos.z - chef.broomFromPos.z) * Math.min(1, t * 1.45);
      const by = Math.max(0.2, 7.0 * (1 - swing) + 0.15);
      this.broomRoot.position.set(bx, by, bz);
      this.broomRoot.rotation.z = -0.85 + t * 1.9;
      this.broomRoot.rotation.y = Math.atan2(
        chef.broomToPos.x - chef.broomFromPos.x,
        chef.broomToPos.z - chef.broomFromPos.z
      );
    } else {
      this.broomRoot.setEnabled(false);
    }
  }
}
