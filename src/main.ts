import './styles/main.css';
import { Engine, Scene } from '@babylonjs/core';
import { AudioManager } from './audio/AudioManager';
import { NpcBrain } from './controllers/NpcBrain';
import { PlayerController } from './controllers/PlayerController';
import { SpyBotBrain } from './controllers/SpyBotBrain';
import { GameSimulation } from './core/GameSimulation';
import { KitchenArenaLayout } from './core/KitchenArenaLayout';
import type { SimEvent } from './core/types';
import { AssetLoader } from './render/AssetLoader';
import { EffectsManager } from './render/EffectsManager';
import { KitchenRenderer } from './render/KitchenRenderer';
import { RatRigPool } from './render/RatRigPool';
import { ThirdPersonCamera } from './render/ThirdPersonCamera';
import { HudController } from './ui/HudController';

async function bootstrap(): Promise<void> {
  const canvas = document.getElementById('render-canvas') as HTMLCanvasElement | null;
  const hudRoot = document.getElementById('hud-layer') as HTMLElement | null;
  if (!canvas || !hudRoot) {
    throw new Error('Missing #render-canvas or #hud-layer');
  }

  const engine = new Engine(canvas, true, {
    preserveDrawingBuffer: true,
    stencil: true,
    antialias: true,
    powerPreference: 'high-performance',
  });
  const scene = new Scene(engine);

  const audio = new AudioManager();
  const arena = new KitchenArenaLayout();

  let simulation!: GameSimulation;

  const hud = new HudController(hudRoot, {
    onStartMatch: () => {
      audio.unlockAndPreload();
      playerController.reset();
      playerController.setEnabled(true);
      playerController.requestPointerLock();
      hud.clearToasts();
      effects.clearPopups();
      simulation.startMatch();
      hud.pushToast('Blend in! Watch for shifty eyes & tiny spy shades.', 'default');
    },
    onPlayAgain: () => {
      audio.unlockAndPreload();
      playerController.reset();
      playerController.setEnabled(true);
      playerController.requestPointerLock();
      hud.clearToasts();
      effects.clearPopups();
      simulation.reset('playing');
      hud.pushToast('Fresh midnight heist! 5 new Spy Rats loose.', 'default');
    },
    onToggleMute: () => audio.toggleMute(),
  });

  const playerController = new PlayerController({
    canvas,
    onMuteToggle: () => {
      const muted = audio.toggleMute();
      hud.setMutedVisual(muted);
    },
  });

  const cameraRig = new ThirdPersonCamera(scene);
  scene.activeCamera = cameraRig.camera;

  // Preload external CC0 3D models into AssetContainer pool
  const loader = new AssetLoader();
  await loader.preloadAll(scene, (loaded, total) => {
    hud.setLoadingProgress(loaded, total);
  });

  // Build 3D kitchen, 51 instanced rats, and VFX layers
  const kitchenRenderer = new KitchenRenderer(scene, arena, loader);
  const ratRigs = new RatRigPool(scene, loader);
  const effects = new EffectsManager(scene, hud.popupLayer);

  simulation = new GameSimulation(arena, {
    createPlayerController: () => playerController,
    createNpcBrain: (ratId, layout, rng) => new NpcBrain(ratId, layout, rng),
    createSpyBrain: (ratId, layout, rng) => new SpyBotBrain(ratId, layout, rng),
  });

  // Wire Simulation Events -> Audio, VFX, Camera Shake, and Chaos Feed
  simulation.onEvent((ev: SimEvent) => {
    switch (ev.type) {
      case 'gunshot':
        audio.playGunshot(ev.origin);
        effects.spawnGunshot(ev.origin, ev.hitPoint);
        if (ev.shooterId === 'player') {
          cameraRig.addShake(0.45);
        }
        break;

      case 'rat_eliminated':
        effects.spawnEliminationBurst(ev.pos, ev.victimRole === 'spy');
        if (ev.victimRole === 'spy') {
          if (ev.killerRole === 'spy') {
            hud.pushToast(`CHAOS! ${ev.killerName} blasted ${ev.victimName}!`, 'good');
          } else if (ev.cause === 'mousetrap') {
            hud.pushToast(`BOING!! ${ev.victimName} launched by a mousetrap!`, 'good');
          } else {
            hud.pushToast(`Spy eliminated! ${ev.victimName} is down!`, 'good');
          }
        }
        break;

      case 'innocent_shot':
        if (ev.shooterId === 'player') {
          audio.playInnocentPenalty();
          cameraRig.addShake(0.65);
          hud.pushToast('OOPS! Innocent rat! Gun JAMMED (3s) & EXPOSED (5s)!', 'danger');
        } else {
          hud.pushToast('A Spy Rat panicked and blasted an innocent bystander!', 'default');
        }
        break;

      case 'gun_jam_click':
        audio.playGunJam(ev.pos);
        effects.spawnGunJamPuff(ev.pos);
        break;

      case 'weapon_toggle':
        if (ev.ratId === 'player') {
          audio.playEquip(ev.pos);
        }
        break;

      case 'trap_placed':
        audio.playTrapPlace(ev.pos);
        break;

      case 'trap_sprung':
        audio.playTrapBoing(ev.pos);
        effects.spawnBoing(ev.pos);
        if (ev.victimId === 'player') {
          cameraRig.addShake(0.75);
          hud.pushToast('BOING!! You stepped on a Spring Mousetrap!', 'danger');
        }
        break;

      case 'squeak':
        audio.playSqueak(ev.pos, ev.panicked);
        effects.spawnSqueakRing(ev.pos, ev.panicked);
        break;

      case 'chef_warning':
        hud.pushToast('Heavy footsteps! Chef Flashlight Sweep in 5s!', 'danger');
        break;

      case 'chef_footstep':
        audio.playChefFootstep(ev.intensity);
        cameraRig.addShake(0.28 * ev.intensity);
        break;

      case 'chef_sweep_start':
        hud.pushToast("CHEF'S FLASHLIGHT! Freeze, holster weapons, or hide!", 'danger');
        break;

      case 'chef_broom_bonk':
        audio.playBroomBonk(ev.pos);
        effects.spawnBroomBonk(ev.pos);
        if (ev.victimId === 'player') {
          cameraRig.addShake(0.95);
          hud.pushToast('BONK!! Caught by the Chef! You are EXPOSED!', 'danger');
        } else {
          hud.pushToast(`BONK! Chef's Broom swatted ${ev.victimName}!`, 'default');
        }
        break;

      case 'match_end':
        playerController.setEnabled(false);
        if (document.pointerLockElement === canvas) {
          document.exitPointerLock?.();
        }
        if (ev.outcome === 'won') {
          audio.playVictory();
        } else {
          audio.playDefeat();
        }
        hud.showEndScreen(ev.outcome, ev.stats);
        break;

      default:
        break;
    }
  });

  // Expose debug handle for automated browser verification
  (window as unknown as Record<string, unknown>).__RAT_A_TAT__ = {
    simulation,
    arena,
    startMatch: () => {
      playerController.reset();
      playerController.setEnabled(true);
      simulation.startMatch();
    },
  };

  let lastTime = performance.now();

  engine.runRenderLoop(() => {
    const now = performance.now();
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    simulation.step(dt);

    const player = simulation.getPlayer();
    audio.setListenerPos(player.pos);

    cameraRig.update(
      dt,
      player.pos,
      playerController.getCameraYaw(),
      playerController.getCameraPitch(),
      playerController.isZooming(),
      arena,
      simulation.status === 'ready',
      simulation.time
    );
    playerController.setAimWorldPoint(cameraRig.getAimWorldPoint());

    kitchenRenderer.updateChefVisuals(simulation.chef, simulation.time);
    ratRigs.sync(simulation.rats, simulation.traps, simulation.time);
    effects.update(dt, cameraRig.camera);
    hud.sync(
      simulation.status,
      player,
      simulation.stats,
      simulation.chef,
      playerController.isZooming(),
      playerController.isPointerLocked()
    );

    scene.render();
  });

  window.addEventListener('resize', () => {
    engine.resize();
  });
}

void bootstrap();
