import type { ChefEventState, MatchStats, MatchStatus, RatState } from '../core/types';
import { SIMULATION_CONFIG } from '../core/GameSimulation';

export interface HudCallbacks {
  onStartMatch: () => void;
  onPlayAgain: () => void;
  onToggleMute: () => boolean;
}

export class HudController {
  public readonly popupLayer: HTMLDivElement;

  private ingameHud: HTMLDivElement;
  private startModal: HTMLDivElement;
  private endModal: HTMLDivElement;
  private startBtn: HTMLButtonElement;
  private playAgainBtn: HTMLButtonElement;
  private muteBtn: HTMLButtonElement;

  private spyCountEl: HTMLElement;
  private spyPips: HTMLElement[] = [];
  private chefBanner: HTMLElement;
  private chefText: HTMLElement;
  private chefTimer: HTMLElement;
  private chaosFeed: HTMLElement;
  private crosshair: HTMLElement;
  private spyglassOverlay: HTMLElement;
  private exposedVignette: HTMLElement;
  private aimHint: HTMLElement;
  private statusPill: HTMLElement;

  private slotRevolver: HTMLElement;
  private revolverSub: HTMLElement;
  private jamBarFill: HTMLElement;
  private slotTrap: HTMLElement;
  private trapSub: HTMLElement;

  private endKicker: HTMLElement;
  private endTitle: HTMLElement;
  private endSub: HTMLElement;
  private statSpies: HTMLElement;
  private statInnocents: HTMLElement;
  private statTraps: HTMLElement;
  private statTime: HTMLElement;

  constructor(root: HTMLElement, callbacks: HudCallbacks) {
    root.innerHTML = `
      <div class="exposed-vignette" id="exposed-vignette"></div>
      <div class="spyglass-overlay" id="spyglass-overlay">
        <div class="spyglass-ring"></div>
        <div class="spyglass-label">SPYGLASS MODE — WATCH FOR SHIFTY EYES &amp; TINY SHADES</div>
      </div>
      <div class="comic-popup-layer" id="comic-popup-layer"></div>

      <div class="ingame-hud" id="ingame-hud">
        <div class="hud-top">
          <div class="spy-counter-card">
            <div class="spy-counter-label">Spy Rats Remaining</div>
            <div class="spy-counter-row">
              <span class="spy-count-num" id="spy-count-num">5</span>
              <div class="spy-pips" id="spy-pips">
                <span class="spy-pip"></span>
                <span class="spy-pip"></span>
                <span class="spy-pip"></span>
                <span class="spy-pip"></span>
                <span class="spy-pip"></span>
              </div>
            </div>
          </div>

          <div class="chef-banner" id="chef-banner">
            <span id="chef-text">Chef's Flashlight Sweep</span>
            <span class="chef-timer" id="chef-timer">35s</span>
          </div>

          <div class="hud-top-right">
            <div class="hud-icon-row">
              <button class="hud-mini-btn" id="btn-mute" type="button">[M] SFX: ON</button>
            </div>
            <div class="chaos-feed" id="chaos-feed"></div>
          </div>
        </div>

        <div class="aim-hint" id="aim-hint">Click anywhere on kitchen to lock mouse &amp; aim (Right-Click: Spyglass)</div>
        <div class="crosshair" id="crosshair"></div>

        <div class="hud-bottom">
          <div class="status-pill" id="status-pill">ACTING NATURAL</div>
          <div class="loadout-dock">
            <div class="slot-card" id="slot-revolver">
              <span class="slot-key">1</span>
              <div class="slot-info">
                <span class="slot-name">Big Iron Revolver</span>
                <span class="slot-sub" id="revolver-sub">Holstered (Stealth)</span>
                <div class="jam-bar-track"><div class="jam-bar-fill" id="jam-bar-fill"></div></div>
              </div>
            </div>
            <div class="slot-card" id="slot-trap">
              <span class="slot-key">2</span>
              <div class="slot-info">
                <span class="slot-name">Spring Mousetrap</span>
                <span class="slot-sub" id="trap-sub">0 / 2 Placed</span>
              </div>
            </div>
            <div class="emote-strip">
              <span><strong>E</strong> Nibble</span>
              <span><strong>Q</strong> Groom</span>
              <span><strong>F</strong> Squeak</span>
              <span><strong>RMB</strong> Spyglass</span>
            </div>
          </div>
        </div>
      </div>

      <div class="modal-backdrop" id="start-modal">
        <div class="modal-card">
          <div class="brand-kicker">Midnight Kitchen Chaos Royale</div>
          <h1 class="brand-title">RAT-A-TAT</h1>
          <p class="brand-tagline">
            5 undercover Spy Rats are hiding among 45 innocent kitchen rats.
            Blend in, catch their tells, blast the spies — and freeze when the Chef's flashlight sweeps!
          </p>
          <div class="controls-grid">
            <div class="ctrl-item"><span class="ctrl-key">WASD</span> Scurry / Climb Ramps</div>
            <div class="ctrl-item"><span class="ctrl-key">SHIFT</span> Sprint (Suspicious!)</div>
            <div class="ctrl-item"><span class="ctrl-key">SPACE</span> Jump</div>
            <div class="ctrl-item"><span class="ctrl-key">RMB</span> Spyglass Zoom</div>
            <div class="ctrl-item"><span class="ctrl-key">1 + LMB</span> Oversized Revolver</div>
            <div class="ctrl-item"><span class="ctrl-key">2 + LMB</span> Spring Mousetrap</div>
            <div class="ctrl-item"><span class="ctrl-key">E / Q</span> Nibble / Groom Cover</div>
            <div class="ctrl-item"><span class="ctrl-key">F</span> Squeak!</div>
          </div>
          <button class="primary-cta" id="btn-start" type="button" disabled>
            LOADING KITCHEN ASSETS...
          </button>
        </div>
      </div>

      <div class="modal-backdrop hidden" id="end-modal">
        <div class="modal-card">
          <div class="brand-kicker" id="end-kicker">MATCH COMPLETE</div>
          <h2 class="brand-title" id="end-title">TOP CHEESE AGENT!</h2>
          <p class="brand-tagline" id="end-sub">The giant cheddar wedge belongs to you.</p>
          <div class="stats-grid">
            <div class="stat-tile">
              <div class="stat-val good" id="stat-spies">5</div>
              <div class="stat-lbl">Spies Eliminated</div>
            </div>
            <div class="stat-tile">
              <div class="stat-val bad" id="stat-innocents">0</div>
              <div class="stat-lbl">Innocents Blasted</div>
            </div>
            <div class="stat-tile">
              <div class="stat-val" id="stat-traps">0</div>
              <div class="stat-lbl">Traps Sprung</div>
            </div>
            <div class="stat-tile">
              <div class="stat-val" id="stat-time">0:00</div>
              <div class="stat-lbl">Survival Time</div>
            </div>
          </div>
          <button class="primary-cta" id="btn-play-again" type="button">
            PLAY AGAIN
          </button>
        </div>
      </div>
    `;

    this.popupLayer = root.querySelector('#comic-popup-layer')!;
    this.ingameHud = root.querySelector('#ingame-hud')!;
    this.startModal = root.querySelector('#start-modal')!;
    this.endModal = root.querySelector('#end-modal')!;
    this.startBtn = root.querySelector('#btn-start')!;
    this.playAgainBtn = root.querySelector('#btn-play-again')!;
    this.muteBtn = root.querySelector('#btn-mute')!;

    this.spyCountEl = root.querySelector('#spy-count-num')!;
    this.spyPips = Array.from(root.querySelectorAll('.spy-pip'));
    this.chefBanner = root.querySelector('#chef-banner')!;
    this.chefText = root.querySelector('#chef-text')!;
    this.chefTimer = root.querySelector('#chef-timer')!;
    this.chaosFeed = root.querySelector('#chaos-feed')!;
    this.crosshair = root.querySelector('#crosshair')!;
    this.spyglassOverlay = root.querySelector('#spyglass-overlay')!;
    this.exposedVignette = root.querySelector('#exposed-vignette')!;
    this.aimHint = root.querySelector('#aim-hint')!;
    this.statusPill = root.querySelector('#status-pill')!;

    this.slotRevolver = root.querySelector('#slot-revolver')!;
    this.revolverSub = root.querySelector('#revolver-sub')!;
    this.jamBarFill = root.querySelector('#jam-bar-fill')!;
    this.slotTrap = root.querySelector('#slot-trap')!;
    this.trapSub = root.querySelector('#trap-sub')!;

    this.endKicker = root.querySelector('#end-kicker')!;
    this.endTitle = root.querySelector('#end-title')!;
    this.endSub = root.querySelector('#end-sub')!;
    this.statSpies = root.querySelector('#stat-spies')!;
    this.statInnocents = root.querySelector('#stat-innocents')!;
    this.statTraps = root.querySelector('#stat-traps')!;
    this.statTime = root.querySelector('#stat-time')!;

    this.startBtn.addEventListener('click', () => callbacks.onStartMatch());
    this.playAgainBtn.addEventListener('click', () => callbacks.onPlayAgain());
    this.muteBtn.addEventListener('click', () => {
      const muted = callbacks.onToggleMute();
      this.setMutedVisual(muted);
    });
  }

  public setLoadingProgress(loaded: number, total: number): void {
    if (loaded < total) {
      this.startBtn.disabled = true;
      this.startBtn.textContent = `LOADING KITCHEN (${loaded}/${total})...`;
    } else {
      this.startBtn.disabled = false;
      this.startBtn.textContent = 'INFILTRATE KITCHEN';
    }
  }

  public setMutedVisual(muted: boolean): void {
    this.muteBtn.textContent = muted ? '[M] SFX: OFF' : '[M] SFX: ON';
  }

  public pushToast(text: string, variant: 'default' | 'danger' | 'good' = 'default'): void {
    const el = document.createElement('div');
    el.className = `chaos-toast ${variant === 'default' ? '' : variant}`;
    el.textContent = text;
    this.chaosFeed.prepend(el);
    while (this.chaosFeed.children.length > 4) {
      this.chaosFeed.lastElementChild?.remove();
    }
    window.setTimeout(() => el.remove(), 4200);
  }

  public clearToasts(): void {
    this.chaosFeed.innerHTML = '';
  }

  public showEndScreen(outcome: 'won' | 'lost', stats: MatchStats): void {
    this.ingameHud.classList.remove('visible');
    this.spyglassOverlay.classList.remove('active');
    this.exposedVignette.classList.remove('active');
    this.endModal.classList.remove('hidden');

    if (outcome === 'won') {
      this.endKicker.textContent = 'MISSION ACCOMPLISHED';
      this.endTitle.textContent = 'TOP CHEESE AGENT!';
      this.endTitle.className = 'brand-title end-outcome-win';
      this.endSub.textContent =
        stats.innocentsBlasted === 0
          ? 'Flawless stealth! Not a single innocent whisker harmed.'
          : `All 5 spies neutralised (with ${stats.innocentsBlasted} hilarious collateral squeaks).`;
    } else {
      this.endKicker.textContent = 'COVER BLOWN';
      this.endTitle.textContent = 'SQUEAKED OUT!';
      this.endTitle.className = 'brand-title end-outcome-lose';
      this.endSub.textContent = `A rival Spy Rat outsmarted you with ${stats.spiesRemaining} spy rat${stats.spiesRemaining === 1 ? '' : 's'} still loose.`;
    }

    this.statSpies.textContent = `${stats.spiesEliminatedTotal} (${stats.spiesEliminatedByPlayer} by you)`;
    this.statInnocents.textContent = String(stats.innocentsBlasted);
    this.statTraps.textContent = String(stats.trapsSprung);
    this.statTime.textContent = formatTime(stats.survivalTime);
  }

  public sync(
    status: MatchStatus,
    player: RatState,
    stats: MatchStats,
    chef: ChefEventState,
    zooming: boolean,
    pointerLocked: boolean
  ): void {
    if (status === 'ready') {
      this.startModal.classList.remove('hidden');
      this.endModal.classList.add('hidden');
      this.ingameHud.classList.remove('visible');
      return;
    }

    this.startModal.classList.add('hidden');

    if (status !== 'playing') {
      return;
    }

    this.endModal.classList.add('hidden');
    this.ingameHud.classList.add('visible');

    // Spy Rats Remaining
    this.spyCountEl.textContent = String(stats.spiesRemaining);
    this.spyPips.forEach((pip, idx) => {
      pip.classList.toggle('eliminated', idx >= stats.spiesRemaining);
    });

    // Chef Flashlight Sweep Banner
    this.chefBanner.classList.remove('warning', 'sweeping');
    if (chef.phase === 'warning') {
      this.chefBanner.classList.add('warning');
      this.chefText.textContent = "CHEF FOOTSTEPS! HIDE OR FREEZE!";
      this.chefTimer.textContent = `${Math.ceil(chef.timeUntilNextSweep)}s`;
    } else if (chef.phase === 'sweeping') {
      this.chefBanner.classList.add('sweeping');
      this.chefText.textContent = "SPOTLIGHT SWEEP! DON'T SPRINT OR HOLD GUNS!";
      this.chefTimer.textContent = `${Math.max(0, SIMULATION_CONFIG.CHEF_SWEEP_DURATION - chef.phaseTimer).toFixed(1)}s`;
    } else {
      this.chefText.textContent = "Chef's Flashlight Sweep";
      this.chefTimer.textContent = `${Math.ceil(chef.timeUntilNextSweep)}s`;
    }

    // Crosshair, Spyglass & Exposed edge pulse
    const hasGun = player.equippedWeapon === 'revolver';
    this.crosshair.classList.toggle('visible', hasGun);
    this.crosshair.classList.toggle('jammed', player.gunJamTimer > 0);
    this.spyglassOverlay.classList.toggle('active', zooming);
    this.exposedVignette.classList.toggle('active', player.exposedTimer > 0);
    this.aimHint.classList.toggle('visible', !pointerLocked);

    // Loadout Dock
    this.slotRevolver.classList.toggle('active', hasGun);
    this.slotRevolver.classList.toggle('jammed', player.gunJamTimer > 0);
    if (player.gunJamTimer > 0) {
      this.revolverSub.textContent = `JAMMED (${player.gunJamTimer.toFixed(1)}s)`;
      const pct = (player.gunJamTimer / SIMULATION_CONFIG.INNOCENT_GUN_JAM_DURATION) * 100;
      this.jamBarFill.style.width = `${Math.min(100, pct)}%`;
    } else {
      this.revolverSub.textContent = hasGun ? 'EQUIPPED (COVER BLOWN!)' : 'Holstered (Stealth)';
    }

    this.slotTrap.classList.toggle('active', player.equippedWeapon === 'mousetrap');
    this.trapSub.textContent = `${player.activeTrapIds.length} / ${SIMULATION_CONFIG.MAX_TRAPS_PER_RAT} Active`;

    // Status Pill
    this.statusPill.className = 'status-pill';
    if (player.exposedTimer > 0) {
      this.statusPill.classList.add('exposed');
      this.statusPill.textContent = `EXPOSED! SPIES ALERTED (${player.exposedTimer.toFixed(1)}s)`;
    } else if (hasGun) {
      this.statusPill.classList.add('sus');
      this.statusPill.textContent = 'WEAPON DRAWN — COVER BLOWN!';
    } else if (player.isSprinting) {
      this.statusPill.classList.add('sus');
      this.statusPill.textContent = 'SPRINTING — LOOKING SUSPICIOUS!';
    } else if (player.emote === 'nibble') {
      this.statusPill.textContent = 'NIBBLING FLOOR — BLENDING IN';
    } else if (player.emote === 'groom') {
      this.statusPill.textContent = 'GROOMING WHISKERS — BLENDING IN';
    } else {
      this.statusPill.textContent = 'ACTING NATURAL';
    }
  }
}

function formatTime(sec: number): string {
  const whole = Math.max(0, Math.floor(sec));
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
