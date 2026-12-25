import type { Vec3Like } from '../core/types';

type SoundKey =
  | 'squeak'
  | 'gunshot_boom'
  | 'gunshot_bass'
  | 'pop'
  | 'equip'
  | 'vinyl_scratch'
  | 'fail_wah'
  | 'comedy_sting'
  | 'broom_whoosh'
  | 'victory'
  | 'chef_step_0'
  | 'chef_step_1'
  | 'chef_step_2'
  | 'trap_snap'
  | 'jam_clank';

const AUDIO_BASE = `${import.meta.env.BASE_URL}assets/audio/`;

const SOUND_FILES: Record<SoundKey, string> = {
  squeak: `${AUDIO_BASE}squeak.mp3`,
  gunshot_boom: `${AUDIO_BASE}gunshot_boom.mp3`,
  gunshot_bass: `${AUDIO_BASE}gunshot_bass.mp3`,
  pop: `${AUDIO_BASE}pop.mp3`,
  equip: `${AUDIO_BASE}equip.mp3`,
  vinyl_scratch: `${AUDIO_BASE}vinyl_scratch.mp3`,
  fail_wah: `${AUDIO_BASE}fail_wah.mp3`,
  comedy_sting: `${AUDIO_BASE}comedy_sting.mp3`,
  broom_whoosh: `${AUDIO_BASE}broom_whoosh.mp3`,
  victory: `${AUDIO_BASE}victory.mp3`,
  chef_step_0: `${AUDIO_BASE}chef_step_0.ogg`,
  chef_step_1: `${AUDIO_BASE}chef_step_1.ogg`,
  chef_step_2: `${AUDIO_BASE}chef_step_2.ogg`,
  trap_snap: `${AUDIO_BASE}trap_snap.ogg`,
  jam_clank: `${AUDIO_BASE}jam_clank.ogg`,
};

/**
 * Web Audio API engine playing bundled external CC0 SFX (.mp3/.ogg)
 * with spatial attenuation, comedy pitch randomization, and procedural
 * cartoon enhancements (spring BOING!! wobble & booming Chef sub-bass).
 */
export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private buffers = new Map<SoundKey, AudioBuffer>();
  private loadingStarted = false;
  private muted = false;
  private listenerPos: Vec3Like = { x: 0, y: 0, z: 0 };

  public unlockAndPreload(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.loadingStarted) {
      this.loadingStarted = true;
      void this.preloadAll();
    }
  }

  private async preloadAll(): Promise<void> {
    if (!this.ctx) return;
    const entries = Object.entries(SOUND_FILES) as [SoundKey, string][];
    await Promise.all(
      entries.map(async ([key, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          const arr = await res.arrayBuffer();
          if (!this.ctx) return;
          const decoded = await this.ctx.decodeAudioData(arr);
          this.buffers.set(key, decoded);
        } catch {
          // Graceful fallback to procedural synth if decoding fails
        }
      })
    );
  }

  public setListenerPos(pos: Vec3Like): void {
    this.listenerPos = pos;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime);
    }
    return this.muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private spatialGain(pos?: Vec3Like, maxDist = 30): number {
    if (!pos) return 1.0;
    const d = Math.hypot(pos.x - this.listenerPos.x, pos.z - this.listenerPos.z);
    if (d <= 2.5) return 1.0;
    return Math.max(0.08, 1 - (d - 2.5) / maxDist);
  }

  private playBuffer(key: SoundKey, volume = 0.7, rate = 1.0, pos?: Vec3Like): boolean {
    if (this.muted || !this.ctx || !this.masterGain) return false;
    const buf = this.buffers.get(key);
    if (!buf) return false;

    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.max(0.25, Math.min(3.0, rate));

    const gain = this.ctx.createGain();
    gain.gain.value = volume * this.spatialGain(pos);

    src.connect(gain);
    gain.connect(this.masterGain);
    src.start();
    return true;
  }

  public playSqueak(pos?: Vec3Like, panicked = false): void {
    const rate = panicked ? 1.25 + Math.random() * 0.45 : 0.95 + Math.random() * 0.4;
    if (!this.playBuffer('squeak', panicked ? 0.55 : 0.42, rate, pos)) {
      this.synthSqueak(pos, panicked);
    }
  }

  public playGunshot(pos?: Vec3Like): void {
    const pitch = 0.88 + Math.random() * 0.24;
    const playedA = this.playBuffer('gunshot_boom', 0.85, pitch, pos);
    const playedB = this.playBuffer('gunshot_bass', 0.75, pitch * 0.95, pos);
    if (!playedA && !playedB) {
      this.synthGunshot(pos);
    }
  }

  public playGunJam(pos?: Vec3Like): void {
    this.playBuffer('jam_clank', 0.55, 1.45 + Math.random() * 0.2, pos);
  }

  public playEquip(pos?: Vec3Like): void {
    this.playBuffer('equip', 0.42, 1.05 + Math.random() * 0.15, pos);
  }

  public playTrapPlace(pos?: Vec3Like): void {
    this.playBuffer('pop', 0.55, 0.9 + Math.random() * 0.2, pos);
  }

  public playTrapBoing(pos?: Vec3Like): void {
    // External CC0 heavy metal SNAP + procedural cartoon spring BOING!!
    this.playBuffer('trap_snap', 0.82, 1.15, pos);
    this.synthCartoonBoing(pos);
    this.playBuffer('comedy_sting', 0.35, 1.05, pos);
  }

  public playInnocentPenalty(): void {
    this.playBuffer('vinyl_scratch', 0.8, 1.0);
    setTimeout(() => {
      this.playBuffer('fail_wah', 0.75, 1.0);
    }, 180);
  }

  public playChefFootstep(intensity = 0.7): void {
    const idx = Math.floor(Math.random() * 3) as 0 | 1 | 2;
    const key = (`chef_step_${idx}`) as SoundKey;
    // Deep pitched-down giant footsteps + sub-bass boom
    this.playBuffer(key, 0.95 * intensity, 0.42 + Math.random() * 0.06);
    this.synthChefThump(intensity);
  }

  public playBroomBonk(pos?: Vec3Like): void {
    this.playBuffer('vinyl_scratch', 0.65, 1.08, pos);
    this.playBuffer('broom_whoosh', 0.88, 0.95, pos);
    setTimeout(() => {
      this.playBuffer('comedy_sting', 0.52, 1.0, pos);
    }, 150);
  }

  public playVictory(): void {
    this.playBuffer('victory', 0.85, 1.0);
  }

  public playDefeat(): void {
    this.playBuffer('fail_wah', 0.85, 0.92);
  }

  // --- Procedural Web Audio Comedy Synth Layer ---

  private synthCartoonBoing(pos?: Vec3Like): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    const env = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.55);

    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(24, now);
    lfoGain.gain.setValueAtTime(65, now);
    lfoGain.gain.exponentialRampToValueAtTime(6, now + 0.55);

    const vol = 0.55 * this.spatialGain(pos);
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.6);

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    osc.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.62);
    lfo.stop(now + 0.62);
  }

  private synthChefThump(intensity: number): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(88, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.65 * intensity, now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  private synthSqueak(pos?: Vec3Like, panicked = false): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sine';
    const base = panicked ? 1900 : 1450;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.65, now + 0.06);
    osc.frequency.exponentialRampToValueAtTime(base * 0.9, now + 0.14);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.28 * this.spatialGain(pos), now + 0.015);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  private synthGunshot(pos?: Vec3Like): void {
    if (this.muted || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.24);
    env.gain.setValueAtTime(0.6 * this.spatialGain(pos), now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }
}
