import { LightingEngine } from '../art/lighting';
import { AudioManager } from '../engine/audio/audioManager';
import { Camera } from '../engine/camera';
import { NATIVE_H, NATIVE_W } from '../engine/constants';
import { InputManager } from '../engine/input';
import { ParticleSystem } from '../engine/particles';
import { SaveManager } from '../engine/save';
import { SceneId } from '../engine/types';
import { getStageTotalsMap } from './levels';
import { Player } from './player';
import { AdventureScene } from './scenes/adventureScene';
import { CoverScene } from './scenes/coverScene';
import { EndingScene } from './scenes/endingScene';
import { LodgeScene } from './scenes/lodgeScene';
import { TownScene } from './scenes/townScene';
import { UIManager } from './ui/uiManager';

export class Game {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  public save: SaveManager;
  public audio: AudioManager;
  public input: InputManager;
  public camera: Camera;
  public particles: ParticleSystem;
  public lighting: LightingEngine;
  public player: Player;
  public ui: UIManager;
  private renderTime = 0;

  public scene: SceneId = 'cover';
  private coverScene: CoverScene;
  private lodgeScene: LodgeScene;
  private townScene: TownScene;
  private adventureScene: AdventureScene;
  private endingScene: EndingScene;

  private rafId = 0;
  private lastTs = 0;
  private saveAccum = 0;
  private coverEntering = false;

  // Smooth fade transition between scenes
  private fadeAlpha = 1;
  private fadeDir: -1 | 0 | 1 = -1;
  private pendingTransition: (() => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;

    this.save = new SaveManager();
    this.save.syncStageTotals(getStageTotalsMap());

    this.audio = new AudioManager();
    this.audio.setVolumes(this.save.data.settings.musicVolume, this.save.data.settings.sfxVolume);

    this.input = new InputManager(this.save.data.settings.keyBindings);
    this.camera = new Camera();
    this.particles = new ParticleSystem();
    this.lighting = new LightingEngine();
    this.player = new Player();

    this.ui = new UIManager(this.save, this.audio, this.input, {
      onEnterGame: () => this.enterFromCover(),
      onContinueDelivery: () => this.continueDelivery(),
      onStartFreshDelivery: () => this.startFreshDelivery(),
      onTravelToStage: (idx) => this.travelToStage(idx),
      onRestartStage: () => this.restartCurrentStage(),
      onReturnToTown: () => this.transitionTo(() => this.enterTown(true)),
      onEnterLodge: () => this.transitionTo(() => this.enterLodge(true)),
      onExitToTown: () => this.transitionTo(() => this.enterTown(false)),
    });

    this.save.setAchievementHandler((id) => this.ui.showAchievementToast(id));

    this.coverScene = new CoverScene();

    this.lodgeScene = new LodgeScene({
      onExitToTown: () => this.transitionTo(() => this.enterTown(false)),
      onStartDelivery: () => this.ui.openDeliveryLaunchPrompt(),
      onOpenNoticeboard: () => this.ui.openStats('noticeboard'),
      onOpenDeskRecords: () => this.ui.openStats('desk'),
      onOpenWorldMap: () => this.ui.openWorldMap(),
      onOpenMinigame: (kind) => this.ui.openMinigame(kind),
      onOpenSettings: () => this.ui.openSettings(),
      onStartConversation: (spec) => this.ui.startConversation(spec),
    });

    this.townScene = new TownScene({
      onEnterLodge: () => this.transitionTo(() => this.enterLodge(true)),
      onStartDelivery: () => this.ui.openDeliveryLaunchPrompt(),
      onOpenMinigame: (kind) => this.ui.openMinigame(kind),
      onStartConversation: (spec) => this.ui.startConversation(spec),
    });

    this.adventureScene = new AdventureScene({
      onStageComplete: (nextIdx) => {
        this.transitionTo(() => {
          this.adventureScene.loadStage(
            nextIdx,
            this.player,
            this.camera,
            this.particles,
            this.audio,
            this.save
          );
        });
      },
      onFinalDeliveryComplete: () => {
        this.transitionTo(() => this.enterEnding());
      },
      onToast: (icon, title, desc) => this.ui.showToast(icon, title, desc),
    });

    this.endingScene = new EndingScene();

    // Start on the living, animated Christmas Cover Screen!
    // Music & gameplay begin warmly when the player presses "Enter Game".
    this.scene = 'cover';
    this.ui.setCoverVisible(true);
    this.ui.updateHud('cover');

    this.lastTs = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private enterFromCover(): void {
    if (this.scene !== 'cover' || this.coverEntering) return;
    this.coverEntering = true;
    this.input.clearAll();
    this.audio.unlock();
    this.audio.playSfx('collect_star');
    this.ui.setCoverVisible(false);
    this.transitionTo(() => {
      this.input.clearAll();
      this.enterLodge(false);
      this.audio.playTrack('santas_town');
    });
  }

  private transitionTo(action: () => void): void {
    if (this.pendingTransition) return;
    this.pendingTransition = action;
    this.fadeDir = 1;
  }

  private enterLodge(fromTown: boolean): void {
    this.scene = 'lodge';
    this.ui.setEndingOverlay(null);
    this.lodgeScene.enter(this.player, fromTown);
    this.camera.snapTo(this.player.centerX, this.player.centerY, this.lodgeScene.width, this.lodgeScene.height);
    this.particles.clearWorldParticles();
    this.particles.setSnowDensity(0);
    this.audio.setBandProximity(0, 1);
    this.audio.playTrack('santas_town');
  }

  private enterTown(atGate: boolean): void {
    this.scene = 'town';
    this.ui.setEndingOverlay(null);
    this.townScene.enter(this.player, atGate);
    this.camera.snapTo(this.player.centerX, this.player.centerY, this.townScene.width, this.townScene.height);
    this.particles.clearWorldParticles();
    this.particles.setSnowDensity(0.85);
    this.audio.playTrack('santas_town');
  }

  private continueDelivery(): void {
    if (!this.save.data.currentRun.active) {
      this.save.startFreshDelivery();
    }
    const idx = this.save.data.currentRun.stageIndex;
    this.transitionTo(() => {
      this.scene = 'adventure';
      this.audio.setBandProximity(0, 1);
      this.ui.setEndingOverlay(null);
      this.adventureScene.loadStage(idx, this.player, this.camera, this.particles, this.audio, this.save);
    });
  }

  private startFreshDelivery(): void {
    this.save.startFreshDelivery();
    this.transitionTo(() => {
      this.scene = 'adventure';
      this.audio.setBandProximity(0, 1);
      this.ui.setEndingOverlay(null);
      this.adventureScene.loadStage(0, this.player, this.camera, this.particles, this.audio, this.save);
    });
  }

  private travelToStage(stageIndex: number): void {
    if (!this.save.data.currentRun.active) {
      this.save.startFreshDelivery();
    }
    this.save.data.currentRun.stageIndex = stageIndex;
    this.save.save();
    this.transitionTo(() => {
      this.scene = 'adventure';
      this.audio.setBandProximity(0, 1);
      this.ui.setEndingOverlay(null);
      this.adventureScene.loadStage(stageIndex, this.player, this.camera, this.particles, this.audio, this.save);
    });
  }

  private restartCurrentStage(): void {
    if (this.scene !== 'adventure') return;
    this.adventureScene.respawnAtCheckpoint(this.player, this.camera, this.particles);
  }

  private enterEnding(): void {
    this.scene = 'ending';
    this.endingScene.enter();
    this.particles.clearWorldParticles();
    this.particles.setSnowDensity(0.5);
    this.audio.setBandProximity(0, 1);
    this.audio.playTrack('final_delivery');
  }

  private loop = (now: number): void => {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
    this.lastTs = now;

    this.update(dt);
    this.render();
    this.input.endFrame();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.renderTime += dt;
    // Handle scene fade transitions
    if (this.fadeDir === 1) {
      this.fadeAlpha = Math.min(1, this.fadeAlpha + dt * 3.4);
      if (this.fadeAlpha >= 1 && this.pendingTransition) {
        const fn = this.pendingTransition;
        this.pendingTransition = null;
        fn();
        this.fadeDir = -1;
      }
    } else if (this.fadeDir === -1) {
      this.fadeAlpha = Math.max(0, this.fadeAlpha - dt * 2.8);
      if (this.fadeAlpha <= 0) {
        this.fadeDir = 0;
      }
    }

    // Cover Screen keyboard shortcut (Enter or Space enters Santa's Lodge!)
    if (this.scene === 'cover') {
      const reduced = this.save.data.settings.reducedEffects;
      this.coverScene.update(dt, reduced);
      this.ui.updateHud('cover');
      if (!this.coverEntering && (this.input.wasPressed('interact') || this.input.wasPressed('jump'))) {
        this.enterFromCover();
      }
      return;
    }

    // Pause / Dialogue quick keys
    if (this.ui.isBlockingGameplay) {
      if (this.input.wasPressed('interact') || this.input.wasPressed('jump')) {
        this.ui.advanceDialogue();
      }
      if (this.input.wasPressed('pause')) {
        this.ui.endConversation(true);
        this.ui.closeModal();
      }
    } else if (this.scene !== 'ending' && this.input.wasPressed('pause')) {
      this.audio.playSfx('ui_click');
      this.ui.openPauseMenu(this.scene);
    }

    // Track playtime & persist every 5s
    const playingRun = this.scene === 'adventure' && !this.ui.isBlockingGameplay;
    this.save.addPlaytime(dt, playingRun);
    this.saveAccum += dt;
    if (this.saveAccum >= 5) {
      this.saveAccum = 0;
      this.save.save();
    }

    const prevCamX = this.camera.x;
    const reduced = this.save.data.settings.reducedEffects;

    if (this.scene === 'lodge') {
      this.lodgeScene.update(dt, this.player, this.input, this.audio, this.particles, this.ui.isBlockingGameplay);
      this.camera.update(dt, this.player.centerX, this.player.centerY, this.player.facing, this.lodgeScene.width, this.lodgeScene.height);
      this.particles.update(dt, 0, this.camera.x - prevCamX, reduced);
      this.ui.updateHud('lodge');
    } else if (this.scene === 'town') {
      this.townScene.update(dt, this.player, this.input, this.audio, this.particles, this.ui.isBlockingGameplay);
      this.camera.update(dt, this.player.centerX, this.player.centerY, this.player.facing, this.townScene.width, this.townScene.height);
      this.particles.update(dt, -6, this.camera.x - prevCamX, reduced);
      this.ui.updateHud('town');
    } else if (this.scene === 'adventure') {
      this.adventureScene.update(
        dt,
        this.player,
        this.camera,
        this.input,
        this.audio,
        this.particles,
        this.save,
        this.ui.isBlockingGameplay
      );
      this.camera.update(
        dt,
        this.player.centerX,
        this.player.centerY,
        this.player.facing,
        this.adventureScene.level.width,
        this.adventureScene.level.height
      );
      const windX = this.adventureScene.windAccel !== 0 ? this.adventureScene.windAccel * 1.4 : -10;
      this.particles.update(dt, windX, this.camera.x - prevCamX, reduced);
      this.ui.updateHud('adventure', {
        stageNumber: this.adventureScene.level.stageNumber,
        stageName: this.adventureScene.level.name,
        checkpoint: this.adventureScene.level.checkpointStart,
        provisionalGifts: this.adventureScene.provisionalGiftsCount,
        provisionalStars: this.adventureScene.provisionalStarsCount,
        provisionalSnowflakes: this.adventureScene.provisionalSnowflakesCount,
      });
    } else if (this.scene === 'ending') {
      this.endingScene.update(dt);
      this.particles.update(dt, 0, 0, reduced);
      this.ui.updateHud('ending');
      if (this.endingScene.showEpilogueCard) {
        this.ui.setEndingOverlay(this.endingScene.getSummaryHtml(this.save));
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    const scaleX = this.canvas.width / NATIVE_W;
    const scaleY = this.canvas.height / NATIVE_H;

    ctx.save();
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, NATIVE_W, NATIVE_H);

    const camX = this.camera.x + this.camera.shakeOffsetX;
    const camY = this.camera.y + this.camera.shakeOffsetY;
    const reduced = this.save.data.settings.reducedEffects;
    this.lighting.beginFrame();

    if (this.scene === 'cover') {
      this.coverScene.render(ctx, this.save.data.treeDesign, reduced, this.lighting);
      this.lighting.render(ctx, 'santas_town', this.renderTime, reduced);
    } else if (this.scene === 'lodge') {
      this.lodgeScene.render(ctx, camX, camY, this.player, this.save.data.treeDesign, reduced, this.lighting);
      this.particles.renderWorld(ctx, camX, camY);
      this.lighting.render(ctx, 'lodge', this.renderTime, reduced);
      this.lodgeScene.renderOverlay(ctx, camX, camY);
    } else if (this.scene === 'town') {
      this.townScene.render(ctx, camX, camY, this.player, this.save.data.treeDesign, reduced, this.lighting);
      this.particles.renderWorld(ctx, camX, camY);
      this.lighting.render(ctx, 'santas_town', this.renderTime, reduced);
      this.particles.renderScreenSnow(ctx, -6, reduced, false);
      this.townScene.renderOverlay(ctx, camX, camY);
    } else if (this.scene === 'adventure') {
      this.adventureScene.render(ctx, camX, camY, this.player, this.save, this.lighting);
      this.particles.renderWorld(ctx, camX, camY);
      this.lighting.render(ctx, this.adventureScene.level.biome, this.renderTime, reduced);
      this.particles.renderScreenSnow(ctx, this.adventureScene.windAccel * 1.4, reduced, false);
      this.adventureScene.renderOverlay(ctx);
    } else if (this.scene === 'ending') {
      this.endingScene.render(ctx, this.save, this.lighting);
      this.lighting.render(ctx, 'ending', this.renderTime, reduced);
    }

    // Smooth midnight transition curtain
    if (this.fadeAlpha > 0.005) {
      ctx.fillStyle = `rgba(7, 13, 28, ${this.fadeAlpha})`;
      ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
    }
    ctx.restore();
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.input.destroy();
    this.audio.destroy();
  }
}
