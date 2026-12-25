import {
  Color3,
  InstancedMesh,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
} from '@babylonjs/core';
import type { MousetrapState, RatState } from '../core/types';
import type { AssetLoader } from './AssetLoader';

interface RatRigInstance {
  root: TransformNode;
  bodyPivot: TransformNode;
  headPivot: TransformNode;
  earL: InstancedMesh;
  earR: InstancedMesh;
  nose: InstancedMesh;
  tailSeg1: TransformNode;
  tailSeg2: TransformNode;
  pawFL: InstancedMesh;
  pawFR: InstancedMesh;
  pawBL: InstancedMesh;
  pawBR: InstancedMesh;
  sunglasses: TransformNode;
  revolverMount: TransformNode;
  heldTrapMount: TransformNode;
  exposedHalo: TransformNode;
  exposedRing: InstancedMesh;
}

interface WorldTrapVisual {
  root: TransformNode;
  snapBar: TransformNode;
  springMesh: InstancedMesh;
}

/**
 * High-FPS Instanced 51-Rat Cartoon Rig + World Mousetrap Visual Pool.
 * Every rat shares master low-poly geometries via `createInstance()` so 51 rats
 * animate smoothly at 60 FPS with articulated head-tracking, twitching noses,
 * floppy pink disc ears, swinging tails, pop-down Spy Sunglasses, and oversized guns!
 */
export class RatRigPool {
  private scene: Scene;
  private loader: AssetLoader;

  // Shared master meshes (disabled originals; instanced onto every rat)
  private masterBody!: Mesh;
  private masterBelly!: Mesh;
  private masterHead!: Mesh;
  private masterSnout!: Mesh;
  private masterEarOuter!: Mesh;
  private masterEarInner!: Mesh;
  private masterNose!: Mesh;
  private masterEye!: Mesh;
  private masterGlint!: Mesh;
  private masterTooth!: Mesh;
  private masterWhisker!: Mesh;
  private masterTail!: Mesh;
  private masterPaw!: Mesh;
  private masterShadeLens!: Mesh;
  private masterShadeBridge!: Mesh;
  private masterExposedRing!: Mesh;
  private masterExposedBeam!: Mesh;

  // Shared mousetrap masters
  private masterTrapBoard!: Mesh;
  private masterTrapSpring!: Mesh;
  private masterTrapBar!: Mesh;
  private masterTrapCheese!: Mesh;

  // Fallback revolver masters (used alongside or if GLB unavailable)
  private masterGunBody!: Mesh;
  private masterGunBarrel!: Mesh;
  private masterGunDrum!: Mesh;

  private rigs = new Map<string, RatRigInstance>();
  private worldTraps = new Map<string, WorldTrapVisual>();

  constructor(scene: Scene, loader: AssetLoader) {
    this.scene = scene;
    this.loader = loader;
    this.createMasterMeshes();
  }

  private createMasterMeshes(): void {
    const s = this.scene;

    const furMat = new StandardMaterial('rat-fur-mat', s);
    furMat.diffuseColor = new Color3(0.56, 0.55, 0.59);
    furMat.specularColor = new Color3(0.12, 0.12, 0.14);
    furMat.freeze();

    const bellyMat = new StandardMaterial('rat-belly-mat', s);
    bellyMat.diffuseColor = new Color3(0.76, 0.74, 0.76);
    bellyMat.specularColor = Color3.Black();
    bellyMat.freeze();

    const pinkMat = new StandardMaterial('rat-pink-mat', s);
    pinkMat.diffuseColor = new Color3(0.95, 0.56, 0.66);
    pinkMat.emissiveColor = new Color3(0.12, 0.04, 0.06);
    pinkMat.specularColor = new Color3(0.2, 0.15, 0.15);
    pinkMat.freeze();

    const noseMat = new StandardMaterial('rat-nose-mat', s);
    noseMat.diffuseColor = new Color3(1.0, 0.42, 0.56);
    noseMat.emissiveColor = new Color3(0.18, 0.04, 0.08);
    noseMat.freeze();

    const eyeMat = new StandardMaterial('rat-eye-mat', s);
    eyeMat.diffuseColor = new Color3(0.03, 0.03, 0.05);
    eyeMat.specularColor = new Color3(0.9, 0.9, 0.95);
    eyeMat.specularPower = 64;
    eyeMat.freeze();

    const whiteMat = new StandardMaterial('rat-white-mat', s);
    whiteMat.diffuseColor = Color3.White();
    whiteMat.emissiveColor = new Color3(0.6, 0.6, 0.6);
    whiteMat.freeze();

    const shadeMat = new StandardMaterial('spy-shades-mat', s);
    shadeMat.diffuseColor = new Color3(0.04, 0.04, 0.06);
    shadeMat.emissiveColor = new Color3(0.08, 0.16, 0.24);
    shadeMat.specularColor = new Color3(0.9, 0.95, 1.0);
    shadeMat.specularPower = 80;
    shadeMat.freeze();

    const exposedMat = new StandardMaterial('exposed-aura-mat', s);
    exposedMat.emissiveColor = new Color3(1.0, 0.15, 0.18);
    exposedMat.diffuseColor = Color3.Black();
    exposedMat.alpha = 0.85;
    exposedMat.disableLighting = true;
    exposedMat.freeze();

    const gunSteelMat = new StandardMaterial('gun-steel-mat', s);
    gunSteelMat.diffuseColor = new Color3(0.28, 0.3, 0.36);
    gunSteelMat.specularColor = new Color3(0.7, 0.72, 0.8);
    gunSteelMat.freeze();

    const gunBrassMat = new StandardMaterial('gun-brass-mat', s);
    gunBrassMat.diffuseColor = new Color3(0.92, 0.72, 0.22);
    gunBrassMat.emissiveColor = new Color3(0.15, 0.1, 0.02);
    gunBrassMat.freeze();

    const trapWoodMat = new StandardMaterial('trap-wood-mat', s);
    trapWoodMat.diffuseColor = new Color3(0.76, 0.56, 0.32);
    trapWoodMat.freeze();

    const trapSpringMat = new StandardMaterial('trap-spring-mat', s);
    trapSpringMat.diffuseColor = new Color3(0.86, 0.88, 0.94);
    trapSpringMat.emissiveColor = new Color3(0.12, 0.14, 0.18);
    trapSpringMat.freeze();

    const trapBarMat = new StandardMaterial('trap-bar-mat', s);
    trapBarMat.diffuseColor = new Color3(0.92, 0.22, 0.18);
    trapBarMat.emissiveColor = new Color3(0.22, 0.03, 0.03);
    trapBarMat.freeze();

    const trapCheeseMat = new StandardMaterial('trap-cheese-mat', s);
    trapCheeseMat.diffuseColor = new Color3(1.0, 0.8, 0.16);
    trapCheeseMat.emissiveColor = new Color3(0.25, 0.18, 0.02);
    trapCheeseMat.freeze();

    const makeMaster = (mesh: Mesh, mat: StandardMaterial): Mesh => {
      mesh.material = mat;
      mesh.isVisible = false;
      mesh.isPickable = false;
      return mesh;
    };

    // Elongated low-poly pear body
    this.masterBody = makeMaster(MeshBuilder.CreateSphere('m-body', { diameterX: 0.62, diameterY: 0.54, diameterZ: 0.98, segments: 6 }, s), furMat);
    this.masterBelly = makeMaster(MeshBuilder.CreateSphere('m-belly', { diameterX: 0.48, diameterY: 0.34, diameterZ: 0.72, segments: 5 }, s), bellyMat);
    this.masterHead = makeMaster(MeshBuilder.CreateSphere('m-head', { diameterX: 0.44, diameterY: 0.38, diameterZ: 0.48, segments: 6 }, s), furMat);
    this.masterSnout = makeMaster(MeshBuilder.CreateCylinder('m-snout', { diameterTop: 0.08, diameterBottom: 0.3, height: 0.34, tessellation: 6 }, s), furMat);
    this.masterEarOuter = makeMaster(MeshBuilder.CreateCylinder('m-ear-o', { diameter: 0.36, height: 0.07, tessellation: 10 }, s), furMat);
    this.masterEarInner = makeMaster(MeshBuilder.CreateCylinder('m-ear-i', { diameter: 0.26, height: 0.08, tessellation: 10 }, s), pinkMat);
    this.masterNose = makeMaster(MeshBuilder.CreateSphere('m-nose', { diameter: 0.13, segments: 5 }, s), noseMat);
    this.masterEye = makeMaster(MeshBuilder.CreateSphere('m-eye', { diameter: 0.11, segments: 5 }, s), eyeMat);
    this.masterGlint = makeMaster(MeshBuilder.CreateSphere('m-glint', { diameter: 0.036, segments: 4 }, s), whiteMat);
    this.masterTooth = makeMaster(MeshBuilder.CreateBox('m-tooth', { width: 0.045, height: 0.08, depth: 0.03 }, s), whiteMat);
    this.masterWhisker = makeMaster(MeshBuilder.CreateBox('m-whisker', { width: 0.32, height: 0.015, depth: 0.015 }, s), eyeMat);
    this.masterTail = makeMaster(MeshBuilder.CreateCylinder('m-tail', { diameterTop: 0.045, diameterBottom: 0.09, height: 0.55, tessellation: 6 }, s), pinkMat);
    this.masterPaw = makeMaster(MeshBuilder.CreateSphere('m-paw', { diameterX: 0.14, diameterY: 0.09, diameterZ: 0.2, segments: 4 }, s), pinkMat);

    // Pop-down Spy Sunglasses ("Deal With It")
    this.masterShadeLens = makeMaster(MeshBuilder.CreateBox('m-shade-l', { width: 0.16, height: 0.085, depth: 0.04 }, s), shadeMat);
    this.masterShadeBridge = makeMaster(MeshBuilder.CreateBox('m-shade-b', { width: 0.38, height: 0.03, depth: 0.03 }, s), shadeMat);

    // EXPOSED crimson beacon
    this.masterExposedRing = makeMaster(MeshBuilder.CreateTorus('m-exp-ring', { diameter: 1.55, thickness: 0.1, tessellation: 18 }, s), exposedMat);
    this.masterExposedBeam = makeMaster(MeshBuilder.CreateCylinder('m-exp-beam', { diameterTop: 0.18, diameterBottom: 0.06, height: 0.72, tessellation: 6 }, s), exposedMat);

    // Revolver chunky parts
    this.masterGunBody = makeMaster(MeshBuilder.CreateBox('m-gun-body', { width: 0.18, height: 0.24, depth: 0.45 }, s), gunSteelMat);
    this.masterGunBarrel = makeMaster(MeshBuilder.CreateCylinder('m-gun-barrel', { diameter: 0.15, height: 0.85, tessellation: 8 }, s), gunSteelMat);
    this.masterGunDrum = makeMaster(MeshBuilder.CreateCylinder('m-gun-drum', { diameter: 0.26, height: 0.26, tessellation: 8 }, s), gunBrassMat);

    // Spring Mousetrap parts
    this.masterTrapBoard = makeMaster(MeshBuilder.CreateBox('m-trap-board', { width: 0.85, height: 0.1, depth: 1.25 }, s), trapWoodMat);
    this.masterTrapSpring = makeMaster(MeshBuilder.CreateCylinder('m-trap-spring', { diameter: 0.34, height: 0.32, tessellation: 8 }, s), trapSpringMat);
    this.masterTrapBar = makeMaster(MeshBuilder.CreateTorus('m-trap-bar', { diameter: 0.76, thickness: 0.075, tessellation: 12 }, s), trapBarMat);
    this.masterTrapCheese = makeMaster(MeshBuilder.CreateCylinder('m-trap-cheese', { diameterTop: 0.05, diameterBottom: 0.34, height: 0.24, tessellation: 3 }, s), trapCheeseMat);
  }

  private getOrCreateRig(rat: RatState): RatRigInstance {
    const existing = this.rigs.get(rat.id);
    if (existing) return existing;

    const s = this.scene;
    const p = rat.id;

    const root = new TransformNode(`rat-${p}`, s);
    const bodyPivot = new TransformNode(`rat-${p}-bodyPivot`, s);
    bodyPivot.parent = root;
    bodyPivot.position.y = 0.28;

    const body = this.masterBody.createInstance(`${p}-body`);
    body.parent = bodyPivot;

    const belly = this.masterBelly.createInstance(`${p}-belly`);
    belly.position.set(0, -0.1, 0.04);
    belly.parent = bodyPivot;

    // 4 Pink Paws
    const pawFL = this.masterPaw.createInstance(`${p}-pawFL`);
    pawFL.position.set(-0.22, -0.22, 0.24);
    pawFL.parent = bodyPivot;

    const pawFR = this.masterPaw.createInstance(`${p}-pawFR`);
    pawFR.position.set(0.22, -0.22, 0.24);
    pawFR.parent = bodyPivot;

    const pawBL = this.masterPaw.createInstance(`${p}-pawBL`);
    pawBL.position.set(-0.24, -0.22, -0.24);
    pawBL.parent = bodyPivot;

    const pawBR = this.masterPaw.createInstance(`${p}-pawBR`);
    pawBR.position.set(0.24, -0.22, -0.24);
    pawBR.parent = bodyPivot;

    // Articulated Head Pivot (swivels independently for Spy Tell #1!)
    const headPivot = new TransformNode(`rat-${p}-head`, s);
    headPivot.position.set(0, 0.16, 0.44);
    headPivot.parent = bodyPivot;

    const head = this.masterHead.createInstance(`${p}-headMesh`);
    head.parent = headPivot;

    const snout = this.masterSnout.createInstance(`${p}-snout`);
    snout.rotation.x = Math.PI / 2;
    snout.position.set(0, -0.02, 0.28);
    snout.parent = headPivot;

    const nose = this.masterNose.createInstance(`${p}-nose`);
    nose.position.set(0, 0.0, 0.45);
    nose.parent = headPivot;

    // Buck teeth
    const toothL = this.masterTooth.createInstance(`${p}-tL`);
    toothL.position.set(-0.032, -0.1, 0.34);
    toothL.parent = headPivot;
    const toothR = this.masterTooth.createInstance(`${p}-tR`);
    toothR.position.set(0.032, -0.1, 0.34);
    toothR.parent = headPivot;

    // Whiskers
    const w1 = this.masterWhisker.createInstance(`${p}-w1`);
    w1.position.set(-0.2, -0.02, 0.32);
    w1.rotation.z = 0.16;
    w1.parent = headPivot;
    const w2 = this.masterWhisker.createInstance(`${p}-w2`);
    w2.position.set(0.2, -0.02, 0.32);
    w2.rotation.z = -0.16;
    w2.parent = headPivot;

    // Oversized Pink Disc Ears
    const earL = this.masterEarOuter.createInstance(`${p}-earL`);
    earL.position.set(-0.24, 0.24, -0.06);
    earL.rotation.set(Math.PI / 2 - 0.18, 0.35, 0.25);
    earL.parent = headPivot;
    const earLIn = this.masterEarInner.createInstance(`${p}-earLIn`);
    earLIn.position.set(0, 0.012, 0);
    earLIn.parent = earL;

    const earR = this.masterEarOuter.createInstance(`${p}-earR`);
    earR.position.set(0.24, 0.24, -0.06);
    earR.rotation.set(Math.PI / 2 - 0.18, -0.35, -0.25);
    earR.parent = headPivot;
    const earRIn = this.masterEarInner.createInstance(`${p}-earRIn`);
    earRIn.position.set(0, 0.012, 0);
    earRIn.parent = earR;

    // Beady Black Eyes + white cartoon glints
    const eyeL = this.masterEye.createInstance(`${p}-eyeL`);
    eyeL.position.set(-0.13, 0.07, 0.19);
    eyeL.parent = headPivot;
    const glintL = this.masterGlint.createInstance(`${p}-glintL`);
    glintL.position.set(-0.145, 0.09, 0.24);
    glintL.parent = headPivot;

    const eyeR = this.masterEye.createInstance(`${p}-eyeR`);
    eyeR.position.set(0.13, 0.07, 0.19);
    eyeR.parent = headPivot;
    const glintR = this.masterGlint.createInstance(`${p}-glintR`);
    glintR.position.set(0.145, 0.09, 0.24);
    glintR.parent = headPivot;

    // Pop-Down Spy Sunglasses (0.4s Spy Tell #2!)
    const sunglasses = new TransformNode(`rat-${p}-shades`, s);
    sunglasses.position.set(0, 0.08, 0.26);
    sunglasses.parent = headPivot;
    const lensL = this.masterShadeLens.createInstance(`${p}-sL`);
    lensL.position.set(-0.11, 0, 0);
    lensL.parent = sunglasses;
    const lensR = this.masterShadeLens.createInstance(`${p}-sR`);
    lensR.position.set(0.11, 0, 0);
    lensR.parent = sunglasses;
    const bridge = this.masterShadeBridge.createInstance(`${p}-sB`);
    bridge.position.set(0, 0.02, -0.005);
    bridge.parent = sunglasses;
    sunglasses.setEnabled(false);

    // 2-Segment Swinging Pink Tail
    const tailSeg1 = new TransformNode(`rat-${p}-tail1`, s);
    tailSeg1.position.set(0, -0.02, -0.46);
    tailSeg1.parent = bodyPivot;
    const tMesh1 = this.masterTail.createInstance(`${p}-tm1`);
    tMesh1.rotation.x = -Math.PI / 2 + 0.18;
    tMesh1.position.set(0, 0.04, -0.25);
    tMesh1.parent = tailSeg1;

    const tailSeg2 = new TransformNode(`rat-${p}-tail2`, s);
    tailSeg2.position.set(0, 0.08, -0.5);
    tailSeg2.parent = tailSeg1;
    const tMesh2 = this.masterTail.createInstance(`${p}-tm2`);
    tMesh2.scaling.set(0.7, 0.9, 0.7);
    tMesh2.rotation.x = -Math.PI / 2 + 0.25;
    tMesh2.position.set(0, 0.06, -0.22);
    tMesh2.parent = tailSeg2;

    // Ridiculously Oversized Spy Revolver (CC0 blasterD.glb + brass revolver drum!)
    const revolverMount = new TransformNode(`rat-${p}-revolver`, s);
    revolverMount.position.set(0.42, 0.16, 0.25);
    revolverMount.parent = bodyPivot;

    if (rat.role !== 'npc' && this.loader.hasModel('blasterD.glb')) {
      // Mount genuine external CC0 blasterD.glb scaled absurdly oversized on Player & Spy Bots!
      const glbGun = this.loader.instantiateModel('blasterD.glb', `${p}-blaster`, s, false);
      if (glbGun) {
        glbGun.parent = revolverMount;
        glbGun.scaling.set(1.75, 1.75, 1.75);
        glbGun.position.set(0, -0.18, 0.25);
      }
      // Attach chunky brass spinning revolver drum for comedic Big-Iron silhouette!
      const drum = this.masterGunDrum.createInstance(`${p}-drum`);
      drum.rotation.x = Math.PI / 2;
      drum.position.set(0, 0.1, 0.25);
      drum.parent = revolverMount;
    } else {
      const gBody = this.masterGunBody.createInstance(`${p}-gb`);
      gBody.position.set(0, 0, 0.12);
      gBody.parent = revolverMount;
      const gBarrel = this.masterGunBarrel.createInstance(`${p}-gbar`);
      gBarrel.rotation.x = Math.PI / 2;
      gBarrel.position.set(0, 0.08, 0.62);
      gBarrel.parent = revolverMount;
      const gDrum = this.masterGunDrum.createInstance(`${p}-gdrum`);
      gDrum.rotation.x = Math.PI / 2;
      gDrum.position.set(0, 0.06, 0.26);
      gDrum.parent = revolverMount;
    }
    revolverMount.setEnabled(false);

    // Held Mousetrap Preview
    const heldTrapMount = new TransformNode(`rat-${p}-heldTrap`, s);
    heldTrapMount.position.set(0, 0.1, 0.72);
    heldTrapMount.scaling.set(0.62, 0.62, 0.62);
    heldTrapMount.parent = bodyPivot;
    const htBoard = this.masterTrapBoard.createInstance(`${p}-htb`);
    htBoard.parent = heldTrapMount;
    const htCheese = this.masterTrapCheese.createInstance(`${p}-htc`);
    htCheese.position.set(0, 0.14, 0.25);
    htCheese.parent = heldTrapMount;
    const htBar = this.masterTrapBar.createInstance(`${p}-htbar`);
    htBar.rotation.x = Math.PI / 2;
    htBar.position.set(0, 0.12, -0.1);
    htBar.parent = heldTrapMount;
    heldTrapMount.setEnabled(false);

    // EXPOSED Glowing Crimson Beacon Halo
    const exposedHalo = new TransformNode(`rat-${p}-exposed`, s);
    exposedHalo.parent = root;
    const exposedRing = this.masterExposedRing.createInstance(`${p}-exRing`);
    exposedRing.position.y = 0.08;
    exposedRing.parent = exposedHalo;
    const exposedBeam = this.masterExposedBeam.createInstance(`${p}-exBeam`);
    exposedBeam.position.y = 1.65;
    exposedBeam.parent = exposedHalo;
    exposedHalo.setEnabled(false);

    const rig: RatRigInstance = {
      root,
      bodyPivot,
      headPivot,
      earL,
      earR,
      nose,
      tailSeg1,
      tailSeg2,
      pawFL,
      pawFR,
      pawBL,
      pawBR,
      sunglasses,
      revolverMount,
      heldTrapMount,
      exposedHalo,
      exposedRing,
    };
    this.rigs.set(rat.id, rig);
    return rig;
  }

  public sync(rats: readonly RatState[], traps: readonly MousetrapState[], time: number): void {
    const activeRatIds = new Set<string>();

    for (const rat of rats) {
      activeRatIds.add(rat.id);
      const rig = this.getOrCreateRig(rat);

      // Hide finished ragdolls after fadeout
      if (!rat.alive && rat.ragdollTimer <= 0) {
        rig.root.setEnabled(false);
        continue;
      }
      rig.root.setEnabled(true);
      rig.root.position.set(rat.pos.x, rat.pos.y, rat.pos.z);

      // Ragdoll or airborne mousetrap/broom spin!
      if (!rat.alive || rat.airTumbleTimer > 0) {
        rig.root.rotation.set(rat.ragdollRot.x, rat.yaw + rat.ragdollRot.y, rat.ragdollRot.z);
        const fadeScale = !rat.alive && rat.ragdollTimer < 0.7 ? Math.max(0.05, rat.ragdollTimer / 0.7) : 1.0;
        rig.root.scaling.set(fadeScale, fadeScale, fadeScale);
        rig.revolverMount.setEnabled(false);
        rig.heldTrapMount.setEnabled(false);
        rig.sunglasses.setEnabled(false);
        rig.exposedHalo.setEnabled(rat.alive && rat.exposedTimer > 0);
        continue;
      }

      // Normal upright orientation
      rig.root.rotation.set(0, rat.yaw, 0);
      rig.root.scaling.set(1, 1, 1);

      const moveFactor = Math.min(1, rat.horizontalSpeed / 5.2);
      const phase = rat.animPhase;

      // Comedic squash-and-stretch waddle / sprint / emote body poses
      let bodyY = 0.28;
      let bodyPitch = 0;
      let bodyRoll = 0;
      let scaleY = 1.0;
      let scaleXZ = 1.0;
      let headPitch = 0;

      if (rat.emote === 'groom') {
        // Rear up sitting on hind legs wiping whiskers!
        bodyPitch = -0.68;
        bodyY = 0.42;
        headPitch = 0.42 + Math.sin(time * 15) * 0.14;
      } else if (rat.emote === 'nibble') {
        // Sniffing & nibbling floor rapidly
        bodyPitch = 0.26;
        headPitch = 0.35 + Math.sin(time * 22) * 0.16;
        scaleY = 0.92 + Math.sin(time * 22) * 0.05;
      } else if (rat.emote === 'squeak') {
        scaleY = 1.24;
        scaleXZ = 0.88;
        headPitch = -0.35;
      } else if (moveFactor > 0.05) {
        const bounce = Math.abs(Math.sin(phase));
        bodyY = 0.28 + bounce * (rat.isSprinting ? 0.14 : 0.07);
        bodyRoll = Math.sin(phase) * (rat.isSprinting ? 0.2 : 0.11);
        bodyPitch = rat.isSprinting ? 0.22 : 0.06;
        scaleY = 1.0 + bounce * 0.1;
        scaleXZ = 1.0 - bounce * 0.05;
      }

      rig.bodyPivot.position.y = bodyY;
      rig.bodyPivot.rotation.set(bodyPitch, 0, bodyRoll);
      rig.bodyPivot.scaling.set(scaleXZ, scaleY, scaleXZ);

      // Articulated Head (includes Spy Tell #1 subtle head-tracking!)
      rig.headPivot.rotation.set(headPitch, rat.headYawOffset, 0);

      // Twitching pink nose & floppy ears!
      const twitch = Math.sin(time * 28 + phase) * 0.022;
      rig.nose.position.y = twitch;
      rig.earL.rotation.z = 0.25 + Math.sin(phase * 1.4) * 0.14;
      rig.earR.rotation.z = -0.25 - Math.sin(phase * 1.4) * 0.14;

      // Animated pattering paws
      const stride = Math.sin(phase) * 0.16 * moveFactor;
      rig.pawFL.position.z = 0.24 + stride;
      rig.pawFR.position.z = 0.24 - stride;
      rig.pawBL.position.z = -0.24 - stride;
      rig.pawBR.position.z = -0.24 + stride;

      // Animated swinging tail
      const tailWave = Math.sin(time * (rat.isSprinting ? 18 : 8) + phase * 0.4);
      rig.tailSeg1.rotation.y = tailWave * 0.42;
      rig.tailSeg2.rotation.y = Math.sin(time * (rat.isSprinting ? 18 : 8) - 0.8) * 0.58;

      // Spy Tell #2: Pop-down "Deal With It" Spy Sunglasses!
      const showShades = rat.tellSlipTimer > 0 && rat.tellType === 'sunglasses';
      rig.sunglasses.setEnabled(showShades);
      if (showShades) {
        rig.sunglasses.position.y = 0.08 + Math.max(0, (rat.tellSlipTimer - 0.28) * 1.2);
      }

      // Oversized Revolver visibility + comedic recoil kick
      const showGun = rat.equippedWeapon === 'revolver';
      rig.revolverMount.setEnabled(showGun);
      if (showGun) {
        const recoilKick = rat.recoilTimer > 0 ? Math.sin((rat.recoilTimer / 0.28) * Math.PI) : 0;
        rig.revolverMount.rotation.x = -rat.aimPitch - recoilKick * 0.85;
        rig.revolverMount.position.z = 0.25 - recoilKick * 0.22;
      }

      // Held Mousetrap preview
      rig.heldTrapMount.setEnabled(rat.equippedWeapon === 'mousetrap');

      // EXPOSED pulsing beacon aura!
      const isExposed = rat.exposedTimer > 0;
      rig.exposedHalo.setEnabled(isExposed);
      if (isExposed) {
        const pulse = 1.0 + Math.sin(time * 18) * 0.16;
        rig.exposedRing.scaling.set(pulse, 1, pulse);
        rig.exposedHalo.rotation.y = time * 3.5;
      }
    }

    // Dispose stale rigs if reset created new IDs
    for (const [id, rig] of this.rigs.entries()) {
      if (!activeRatIds.has(id)) {
        rig.root.dispose();
        this.rigs.delete(id);
      }
    }

    // Sync world Spring Mousetraps
    this.syncWorldTraps(traps, time);
  }

  private syncWorldTraps(traps: readonly MousetrapState[], time: number): void {
    const activeIds = new Set<string>();

    for (const t of traps) {
      activeIds.add(t.id);
      let vis = this.worldTraps.get(t.id);
      if (!vis) {
        const root = new TransformNode(`wtrap-${t.id}`, this.scene);
        const board = this.masterTrapBoard.createInstance(`wt-b-${t.id}`);
        board.position.y = 0.05;
        board.parent = root;

        const springMesh = this.masterTrapSpring.createInstance(`wt-s-${t.id}`);
        springMesh.position.set(0, 0.18, -0.05);
        springMesh.parent = root;

        const cheese = this.masterTrapCheese.createInstance(`wt-c-${t.id}`);
        cheese.position.set(0, 0.2, 0.34);
        cheese.parent = root;

        const snapBar = new TransformNode(`wt-bar-${t.id}`, this.scene);
        snapBar.position.set(0, 0.12, -0.05);
        snapBar.parent = root;
        const barMesh = this.masterTrapBar.createInstance(`wt-bm-${t.id}`);
        barMesh.rotation.x = Math.PI / 2;
        barMesh.position.z = -0.28;
        barMesh.parent = snapBar;

        vis = { root, snapBar, springMesh };
        this.worldTraps.set(t.id, vis);
      }

      vis.root.position.set(t.pos.x, t.pos.y, t.pos.z);
      vis.root.rotation.y = t.yaw;

      if (t.triggered) {
        // Slammed shut & bouncing cartoon spring!
        vis.snapBar.rotation.x = Math.PI * 0.92;
        const boingScale = 1.0 + Math.abs(Math.sin(time * 38)) * 1.4;
        vis.springMesh.scaling.y = boingScale;
      } else {
        vis.snapBar.rotation.x = 0.15;
        vis.springMesh.scaling.y = 1.0;
      }
    }

    for (const [id, vis] of this.worldTraps.entries()) {
      if (!activeIds.has(id)) {
        vis.root.dispose();
        this.worldTraps.delete(id);
      }
    }
  }
}
