#!/usr/bin/env node
/**
 * Reproducible CC0 External Asset Downloader for RAT-A-TAT.
 * Fetches verified CC0 3D .glb models and .mp3/.ogg SFX from public GitHub repos
 * via `gh api` so the game bundles 100% offline under `public/assets/`.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const MODELS_DIR = join(ROOT, 'public', 'assets', 'models');
const AUDIO_DIR = join(ROOT, 'public', 'assets', 'audio');

mkdirSync(MODELS_DIR, { recursive: true });
mkdirSync(AUDIO_DIR, { recursive: true });

const MODELS = [
  // Kenney Furniture Kit (CC0)
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/kitchenBar.glb', out: 'kitchenBar.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/kitchenBarEnd.glb', out: 'kitchenBarEnd.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/kitchenCabinet.glb', out: 'kitchenCabinet.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/kitchenCabinetDrawer.glb', out: 'kitchenCabinetDrawer.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/kitchenFridgeLarge.glb', out: 'kitchenFridgeLarge.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/kitchenStove.glb', out: 'kitchenStove.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/kitchenSink.glb', out: 'kitchenSink.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/kitchenMicrowave.glb', out: 'kitchenMicrowave.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/kitchenCoffeeMachine.glb', out: 'kitchenCoffeeMachine.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/toaster.glb', out: 'toaster.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/trashcan.glb', out: 'trashcan.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/table.glb', out: 'table.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/chair.glb', out: 'chair.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/stoolBar.glb', out: 'stoolBar.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/cardboardBoxClosed.glb', out: 'cardboardBoxClosed.glb', pack: 'Kenney Furniture Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'furniturekit_updated/Models/GLTF format/cardboardBoxOpen.glb', out: 'cardboardBoxOpen.glb', pack: 'Kenney Furniture Kit (CC0)' },
  // Kenney Food Kit (CC0)
  { repo: 'ETdoFresh/kenney.nl', path: 'foodKit_v1.2/Models/GLTF format/cheese.glb', out: 'cheese.glb', pack: 'Kenney Food Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'foodKit_v1.2/Models/GLTF format/cheeseCut.glb', out: 'cheeseCut.glb', pack: 'Kenney Food Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'foodKit_v1.2/Models/GLTF format/pizzaBox.glb', out: 'pizzaBox.glb', pack: 'Kenney Food Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'foodKit_v1.2/Models/GLTF format/pizza.glb', out: 'pizza.glb', pack: 'Kenney Food Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'foodKit_v1.2/Models/GLTF format/fryingPan.glb', out: 'fryingPan.glb', pack: 'Kenney Food Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'foodKit_v1.2/Models/GLTF format/bottleKetchup.glb', out: 'bottleKetchup.glb', pack: 'Kenney Food Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'foodKit_v1.2/Models/GLTF format/bottleMusterd.glb', out: 'bottleMusterd.glb', pack: 'Kenney Food Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'foodKit_v1.2/Models/GLTF format/carton.glb', out: 'carton.glb', pack: 'Kenney Food Kit (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'foodKit_v1.2/Models/GLTF format/mug.glb', out: 'mug.glb', pack: 'Kenney Food Kit (CC0)' },
  // Kenney Blaster Kit (CC0)
  { repo: 'electronstudio/godot_vr_wave_shooter', path: 'models/blasters/blasterD.glb', out: 'blasterD.glb', pack: 'Kenney Blaster Kit (CC0)' },
];

const RAW_AUDIO = [
  { repo: 'ETdoFresh/kenney.nl', path: 'kenney_impactsounds/Audio/footstep_wood_000.ogg', out: 'chef_step_0.ogg', pack: 'Kenney Impact Sounds (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'kenney_impactsounds/Audio/footstep_wood_001.ogg', out: 'chef_step_1.ogg', pack: 'Kenney Impact Sounds (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'kenney_impactsounds/Audio/footstep_wood_002.ogg', out: 'chef_step_2.ogg', pack: 'Kenney Impact Sounds (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'kenney_impactsounds/Audio/impactMetal_heavy_000.ogg', out: 'trap_snap.ogg', pack: 'Kenney Impact Sounds (CC0)' },
  { repo: 'ETdoFresh/kenney.nl', path: 'kenney_impactsounds/Audio/impactBell_heavy_000.ogg', out: 'jam_clank.ogg', pack: 'Kenney Impact Sounds (CC0)' },
];

const SOUNDKIT_AUDIO = [
  { name: 'popping-squeak', out: 'squeak.mp3' },
  { name: 'explosive-impact-whoosh', out: 'gunshot_boom.mp3' },
  { name: 'distant-bass-boom', out: 'gunshot_bass.mp3' },
  { name: 'cartoon-balloon-pop', out: 'pop.mp3' },
  { name: 'cartoon-pop', out: 'equip.mp3' },
  { name: 'vinyl-scratch', out: 'vinyl_scratch.mp3' },
  { name: 'fail-party-horn-wah-wah', out: 'fail_wah.mp3' },
  { name: 'bah-dum-tss-sting', out: 'comedy_sting.mp3' },
  { name: 'big-whoosh-swipe', out: 'broom_whoosh.mp3' },
  { name: 'brass-fanfare-stinger', out: 'victory.mp3' },
];

function ghRawBytes(repo, repoPath) {
  const encodedPath = repoPath.split('/').map(encodeURIComponent).join('/');
  const endpoint = `repos/${repo}/contents/${encodedPath}`;
  const b64 = execFileSync('gh', ['api', endpoint, '--jq', '.content'], {
    maxBuffer: 25 * 1024 * 1024,
    encoding: 'utf8',
  });
  return Buffer.from(b64.replace(/\s+/g, ''), 'base64');
}

let okCount = 0;
let failCount = 0;

console.log('Fetching CC0 3D GLB models...');
for (const item of MODELS) {
  const target = join(MODELS_DIR, item.out);
  if (existsSync(target)) {
    okCount++;
    continue;
  }
  try {
    const bytes = ghRawBytes(item.repo, item.path);
    writeFileSync(target, bytes);
    console.log(`  [OK] models/${item.out} (${bytes.length} B)`);
    okCount++;
  } catch (err) {
    console.warn(`  [WARN] Failed ${item.out}: ${err.message}`);
    failCount++;
  }
}

console.log('Fetching Kenney CC0 OGG sound effects...');
for (const item of RAW_AUDIO) {
  const target = join(AUDIO_DIR, item.out);
  if (existsSync(target)) {
    okCount++;
    continue;
  }
  try {
    const bytes = ghRawBytes(item.repo, item.path);
    writeFileSync(target, bytes);
    console.log(`  [OK] audio/${item.out} (${bytes.length} B)`);
    okCount++;
  } catch (err) {
    console.warn(`  [WARN] Failed ${item.out}: ${err.message}`);
    failCount++;
  }
}

console.log('Fetching SoundKit CC0 MP3 sound effects...');
for (const item of SOUNDKIT_AUDIO) {
  const target = join(AUDIO_DIR, item.out);
  if (existsSync(target)) {
    okCount++;
    continue;
  }
  try {
    const tsSource = ghRawBytes('soundza/soundkit', `registry/soundza/sounds/${item.name}.ts`).toString('utf8');
    const match = tsSource.match(/data:audio\/mpeg;base64,([A-Za-z0-9+/=]+)/);
    if (!match) {
      throw new Error('Could not find embedded base64 MP3 data URI');
    }
    const mp3Bytes = Buffer.from(match[1], 'base64');
    writeFileSync(target, mp3Bytes);
    console.log(`  [OK] audio/${item.out} (${mp3Bytes.length} B)`);
    okCount++;
  } catch (err) {
    console.warn(`  [WARN] Failed ${item.out}: ${err.message}`);
    failCount++;
  }
}

const credits = `# RAT-A-TAT External CC0 Assets & Credits

All external 3D models and sound effects bundled under \`public/assets/\` are licensed under **CC0 1.0 Universal (Public Domain)** and fetched reproducibly via \`scripts/fetch-assets.mjs\` so the game runs 100% offline.

## 3D Low-Poly Models (\`public/assets/models/\`)
- **Kenney Furniture Kit** (CC0 1.0, kenney.nl via \`ETdoFresh/kenney.nl\`): kitchen cabinets, island bar, fridge, stove, sink, microwave, coffee machine, toaster, trash can, dining table, chair, bar stool, cardboard boxes.
- **Kenney Food Kit** (CC0 1.0, kenney.nl via \`ETdoFresh/kenney.nl\`): giant cheese wedge (\`cheese.glb\`, \`cheeseCut.glb\`), pizza box, pizza, frying pan, ketchup & mustard bottles, milk carton, mug.
- **Kenney Blaster Kit** (CC0 1.0, kenney.nl via \`electronstudio/godot_vr_wave_shooter\`): oversized revolver/blaster (\`blasterD.glb\`).

## Sound Effects (\`public/assets/audio/\`)
- **SoundKit by Soundza** (CC0 1.0, \`soundza/soundkit\`): \`popping-squeak\`, \`explosive-impact-whoosh\`, \`distant-bass-boom\`, \`cartoon-balloon-pop\`, \`cartoon-pop\`, \`vinyl-scratch\`, \`fail-party-horn-wah-wah\`, \`bah-dum-tss-sting\`, \`big-whoosh-swipe\`, \`brass-fanfare-stinger\`.
- **Kenney Impact Sounds** (CC0 1.0, kenney.nl via \`ETdoFresh/kenney.nl\`): \`footstep_wood_000..002\`, \`impactMetal_heavy_000\`, \`impactBell_heavy_000\`.
`;
writeFileSync(join(ROOT, 'public', 'assets', 'CREDITS.md'), credits, 'utf8');

console.log(`Done! Downloaded/verified ${okCount} assets (${failCount} failed).`);
if (failCount > 0) process.exitCode = 1;
