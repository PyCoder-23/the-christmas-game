import { renderBiomeBackground, renderDecoration, renderForegroundDepth, renderPlatform } from '../../art/backgrounds';
import { LightingEngine } from '../../art/lighting';
import { drawPixelText } from '../../art/pixelCanvas';
import { getSpriteAtlas } from '../../art/sprites';
import { AudioManager } from '../../engine/audio/audioManager';
import { Camera } from '../../engine/camera';
import { GIFT_VALUES, NATIVE_H, NATIVE_W } from '../../engine/constants';
import { InputManager } from '../../engine/input';
import { ParticleSystem } from '../../engine/particles';
import { SaveManager } from '../../engine/save';
import { CollectibleDef, HazardDef, LevelDef, Rect } from '../../engine/types';
import {
  getLevelGiftCount,
  getLevelSnowflakeCount,
  getTotalGameGiftCount,
  getTotalGameStarCount,
  isGiftCollectible,
  LEVELS,
} from '../levels';
import { ActivePlatform, createActivePlatforms, rectsOverlap, resetActivePlatforms, updateActivePlatforms } from '../physics';
import { Player } from '../player';

interface ActiveHazard {
  def: HazardDef;
  x: number;
  y: number;
  dir: number;
  active: boolean;
}

export interface AdventureCallbacks {
  onStageComplete: (nextStageIndex: number) => void;
  onFinalDeliveryComplete: () => void;
  onToast: (icon: string, title: string, desc: string) => void;
}

export class AdventureScene {
  public level: LevelDef = LEVELS[0];
  private platforms: ActivePlatform[] = [];
  private hazards: ActiveHazard[] = [];
  private provisionalIds = new Set<string>();
  private provisionalGiftIds: string[] = [];
  private provisionalStarIds: string[] = [];
  private provisionalSnowflakeIds: string[] = [];
  private provisionalGiftValue = 0;
  private discoveredSecrets = new Set<number>();

  private midCheckpointLit = false;
  private goalLit = false;
  private ringCooldowns: number[] = [];

  private time = 0;
  private stageBannerTimer = 0;
  private hitStopTimer = 0;
  private deathTimer = 0;
  private deathFadeAlpha = 0;
  private walkThroughTimer = 0;
  private collectCombo = 0;
  private comboResetTimer = 0;
  private currentWind = 0;

  private cbs: AdventureCallbacks;

  constructor(cbs: AdventureCallbacks) {
    this.cbs = cbs;
  }

  public get provisionalGiftsCount(): number {
    return this.provisionalGiftIds.length;
  }

  public get provisionalStarsCount(): number {
    return this.provisionalStarIds.length;
  }

  public get provisionalSnowflakesCount(): number {
    return this.provisionalSnowflakeIds.length;
  }

  public get windAccel(): number {
    return this.currentWind;
  }

  public loadStage(
    stageIndex: number,
    player: Player,
    camera: Camera,
    particles: ParticleSystem,
    audio: AudioManager,
    _save: SaveManager
  ): void {
    const idx = Math.max(0, Math.min(LEVELS.length - 1, stageIndex));
    this.level = LEVELS[idx];
    this.platforms = createActivePlatforms(this.level.platforms);
    this.hazards = this.level.hazards.map((def) => ({
      def,
      x: def.x,
      y: def.y,
      dir: 1,
      active: true,
    }));

    this.resetProvisional();
    this.discoveredSecrets.clear();
    this.midCheckpointLit = false;
    this.goalLit = false;
    this.ringCooldowns = (this.level.boostRings ?? []).map(() => 0);
    this.time = 0;
    this.hitStopTimer = 0;
    this.deathTimer = 0;
    this.deathFadeAlpha = 0;
    this.walkThroughTimer = 0;
    this.collectCombo = 0;
    this.stageBannerTimer = 3.4;
    this.currentWind = 0;

    player.reset(this.level.spawn.x, this.level.spawn.y);
    player.facing = 1;
    camera.snapTo(player.centerX, player.centerY, this.level.width, this.level.height);
    particles.clearWorldParticles();
    particles.setSnowDensity(this.level.snowDensity);
    audio.playTrack(this.level.track);
  }

  private resetProvisional(): void {
    this.provisionalIds.clear();
    this.provisionalGiftIds = [];
    this.provisionalStarIds = [];
    this.provisionalSnowflakeIds = [];
    this.provisionalGiftValue = 0;
  }

  public respawnAtCheckpoint(
    player: Player,
    camera: Camera,
    particles: ParticleSystem
  ): void {
    // Provisional gifts collected since the latest committed checkpoint are lost on death
    this.resetProvisional();
    resetActivePlatforms(this.platforms);
    this.ringCooldowns = (this.level.boostRings ?? []).map(() => 0);
    this.deathTimer = 0;
    this.hitStopTimer = 0;
    this.collectCombo = 0;

    const spawnPos =
      this.midCheckpointLit && this.level.midCheckpoint
        ? this.level.midCheckpoint
        : this.level.spawn;

    player.reset(spawnPos.x, spawnPos.y, true);
    player.facing = 1;
    camera.snapTo(player.centerX, player.centerY, this.level.width, this.level.height);
    particles.clearWorldParticles();
    particles.spawnRespawnSwirl(player.centerX, player.centerY);
  }

  public update(
    dt: number,
    player: Player,
    camera: Camera,
    input: InputManager,
    audio: AudioManager,
    particles: ParticleSystem,
    save: SaveManager,
    uiBusy: boolean
  ): void {
    if (uiBusy) return;

    this.time += dt;
    if (this.stageBannerTimer > 0) this.stageBannerTimer = Math.max(0, this.stageBannerTimer - dt);
    if (this.comboResetTimer > 0) {
      this.comboResetTimer -= dt;
      if (this.comboResetTimer <= 0) this.collectCombo = 0;
    }

    // Brief 60ms tactile hit-stop on impact before smooth petal dissolve
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      return;
    }

    // Smooth veil fade-in after respawn
    if (this.deathTimer <= 0 && this.deathFadeAlpha > 0) {
      this.deathFadeAlpha = Math.max(0, this.deathFadeAlpha - dt * 2.6);
    }

    // Wind gusts on Snowfall Summit
    if (this.level.windStrength) {
      const period = this.level.windGustPeriod ?? 5.5;
      const wave = Math.sin((this.time * Math.PI * 2) / period);
      this.currentWind = wave > 0.15 ? this.level.windStrength * ((wave - 0.15) / 0.85) : 0;
    } else {
      this.currentWind = 0;
    }

    // Update moving & fragile frost platforms
    updateActivePlatforms(this.platforms, this.time, dt);
    for (let i = 0; i < this.ringCooldowns.length; i++) {
      if (this.ringCooldowns[i] > 0) this.ringCooldowns[i] = Math.max(0, this.ringCooldowns[i] - dt);
    }

    // Update hazards
    for (const h of this.hazards) {
      if (h.def.patrol) {
        const pt = h.def.patrol;
        if (pt.vertical && pt.minY !== undefined && pt.maxY !== undefined) {
          h.y += h.dir * pt.speed * dt;
          if (h.y <= pt.minY) {
            h.y = pt.minY;
            h.dir = 1;
          } else if (h.y >= pt.maxY) {
            h.y = pt.maxY;
            h.dir = -1;
          }
        } else {
          h.x += h.dir * pt.speed * dt;
          if (h.x <= pt.minX) {
            h.x = pt.minX;
            h.dir = 1;
          } else if (h.x >= pt.maxX) {
            h.x = pt.maxX;
            h.dir = -1;
          }
        }
      }
      if (h.def.cycle) {
        const total = h.def.cycle.onSec + h.def.cycle.offSec;
        const t = (this.time + (h.def.cycle.phase ?? 0)) % total;
        h.active = t < h.def.cycle.onSec;
      }
    }

    // Graceful magical death dissolve & smooth veil transition back to checkpoint
    if (this.deathTimer > 0) {
      player.update(dt, input, this.platforms, this.level.width, audio, particles, {
        frozenInput: true,
      });
      this.deathTimer -= dt;
      if (this.deathTimer < 0.36) {
        this.deathFadeAlpha = Math.min(1, (0.36 - this.deathTimer) / 0.32);
      }
      if (this.deathTimer <= 0) {
        this.respawnAtCheckpoint(player, camera, particles);
      }
      return;
    }

    // Seamless continuous walk-through transition into the next realm (NO abrupt pause or freeze!)
    if (this.walkThroughTimer > 0) {
      this.walkThroughTimer -= dt;
      player.update(dt, input, this.platforms, this.level.width + 120, audio, particles, {
        windAccel: 0,
        gravityScale: this.level.gravityScale ?? 1,
        canJump: false,
        indoor: false,
        autoWalkRight: true,
      });
      if (Math.random() < dt * 10) {
        particles.spawnMagicMote(player.centerX, player.centerY - 4, '#ffe078');
      }
      if (this.walkThroughTimer <= 0) {
        if (this.level.index === LEVELS.length - 1) {
          this.cbs.onFinalDeliveryComplete();
        } else {
          this.cbs.onStageComplete(this.level.index + 1);
        }
      }
      return;
    }

    // Normal platformer movement
    player.update(dt, input, this.platforms, this.level.width, audio, particles, {
      windAccel: this.currentWind,
      gravityScale: this.level.gravityScale ?? 1,
      canJump: true,
      indoor: false,
      frozenInput: false,
    });

    // Warm Updraft Columns (chimney drafts, cocoa steam vents, aurora thermals!)
    if (this.level.updrafts) {
      const pRect = player.rect;
      for (const up of this.level.updrafts) {
        if (rectsOverlap(pRect, up)) {
          player.applyUpdraft(up.liftSpeed ?? -155, dt);
          if (Math.random() < dt * 14) {
            particles.spawnMagicMote(
              up.x + Math.random() * up.w,
              player.y + player.h,
              up.color ?? '#ffe8a8'
            );
          }
        }
      }
    }

    // Starlight Boost Rings (mid-air golden star-wreaths that launch you with a chime!)
    if (this.level.boostRings) {
      const pRect = player.rect;
      for (let i = 0; i < this.level.boostRings.length; i++) {
        if (this.ringCooldowns[i] > 0) continue;
        const r = this.level.boostRings[i];
        const ringRect: Rect = { x: r.x - 11, y: r.y - 11, w: 22, h: 22 };
        if (rectsOverlap(pRect, ringRect)) {
          this.ringCooldowns[i] = 1.1;
          player.applyBoost(r.boostVx ?? player.facing * 145, r.boostVy ?? -245);
          audio.playSfx('collect_star');
          particles.spawnSparkles(r.x, r.y, '#ffe078', 16);
        }
      }
    }

    // Ambient sparkles in magical biomes
    if (
      (this.level.biome === 'northern_lights' ||
        this.level.biome === 'evergreen_forest' ||
        this.level.biome === 'final_delivery') &&
      Math.random() < dt * 5
    ) {
      particles.spawnMagicMote(
        camera.x + Math.random() * NATIVE_W,
        camera.y + 40 + Math.random() * 190,
        this.level.biome === 'northern_lights' ? '#63f5d0' : '#ffe07d'
      );
    }

    // Rising warm cocoa steam wisps in Gingerbread Kingdom (Chocolate Land!)
    if (this.level.biome === 'gingerbread_kingdom' && Math.random() < dt * 6) {
      for (const h of this.hazards) {
        if (h.def.kind === 'chocolate' && Math.random() < 0.25) {
          particles.spawnChimneySmoke(h.x + Math.random() * h.def.w, h.y);
        }
      }
    }

    // Fall into chasm
    if (player.y > this.level.height + 24) {
      this.triggerDeath(player, camera, audio, particles, save);
      return;
    }

    // Hazard collision (fair, crisp inner hitbox)
    const pRect: Rect = { x: player.x + 2, y: player.y + 3, w: player.w - 4, h: player.h - 4 };
    for (const h of this.hazards) {
      if (!h.active) continue;
      const hRect: Rect = {
        x: h.x + 2,
        y: h.y + 2,
        w: Math.max(4, h.def.w - 4),
        h: Math.max(4, h.def.h - 4),
      };
      if (rectsOverlap(pRect, hRect)) {
        this.triggerDeath(player, camera, audio, particles, save);
        return;
      }
    }

    // Collectibles
    const fullPlayerRect = player.rect;
    for (const c of this.level.collectibles) {
      if (this.provisionalIds.has(c.id)) continue;
      if (save.data.currentRun.committedGiftIds.includes(c.id)) continue;
      if (save.data.currentRun.committedStarIds.includes(c.id)) continue;
      if (save.data.currentRun.committedSnowflakeIds.includes(c.id)) continue;

      const cRect: Rect = { x: c.x - 6, y: c.y - 6, w: 14, h: 14 };
      if (rectsOverlap(fullPlayerRect, cRect)) {
        this.collectItem(c, audio, particles);
      }
    }

    // Silent diegetic mid-stage lantern checkpoint (lights warmly as you pass, zero pause/popup!)
    if (this.level.midCheckpoint && !this.midCheckpointLit) {
      const mc = this.level.midCheckpoint;
      const mcRect: Rect = { x: mc.x - 14, y: mc.y - 34, w: 32, h: 58 };
      if (rectsOverlap(fullPlayerRect, mcRect)) {
        this.midCheckpointLit = true;
        audio.playSfx('checkpoint');
        particles.spawnSparkles(mc.x + 4, mc.y - 14, '#ffe078', 14);
      }
    }

    // Subtle secret area sparkle discovery
    if (this.level.secrets) {
      this.level.secrets.forEach((sec, i) => {
        if (this.discoveredSecrets.has(i)) return;
        if (rectsOverlap(fullPlayerRect, sec)) {
          this.discoveredSecrets.add(i);
          particles.spawnSparkles(player.centerX, player.y, '#ffe078', 12);
          audio.playSfx('collect_snowflake');
        }
      });
    }

    // Seamless Realm Exit / Checkpoint Archway — player walks right through without stopping!
    const goalRect: Rect = { x: this.level.goalX - 18, y: this.level.goalY - 68, w: 48, h: 72 };
    if (!this.goalLit && rectsOverlap(fullPlayerRect, goalRect)) {
      this.enterRealmTransition(audio, particles, save);
    }
  }

  private collectItem(c: CollectibleDef, audio: AudioManager, particles: ParticleSystem): void {
    this.provisionalIds.add(c.id);
    this.collectCombo += 1;
    this.comboResetTimer = 1.8;

    if (isGiftCollectible(c.kind)) {
      this.provisionalGiftIds.push(c.id);
      const val = GIFT_VALUES[c.kind];
      this.provisionalGiftValue += val;
      if (c.kind === 'small_gift') {
        audio.playSfx('collect_gift', this.collectCombo);
        particles.spawnSparkles(c.x, c.y, '#ff6b78', 7);
        particles.spawnFloatingText(c.x, c.y - 6, '+1', '#fff4cc');
      } else if (c.kind === 'large_gift') {
        audio.playSfx('collect_large');
        particles.spawnSparkles(c.x, c.y, '#ffe078', 12);
        particles.spawnFloatingText(c.x, c.y - 6, '+3', '#ffe078');
      } else {
        audio.playSfx('collect_large');
        particles.spawnSparkles(c.x, c.y, '#fff099', 16);
        particles.spawnFloatingText(c.x, c.y - 6, '+5', '#ffe078');
      }
    } else if (c.kind === 'golden_star') {
      this.provisionalStarIds.push(c.id);
      audio.playSfx('collect_star');
      particles.spawnSparkles(c.x, c.y, '#ffe078', 22);
      particles.spawnFloatingText(c.x, c.y - 8, '★', '#ffe078');
      this.cbs.onToast('⭐', 'Hidden Golden Star Found!', `Secret star discovered in ${this.level.name}.`);
    } else if (c.kind === 'snowflake') {
      this.provisionalSnowflakeIds.push(c.id);
      audio.playSfx('collect_snowflake');
      particles.spawnSparkles(c.x, c.y, '#7ce6ff', 10);
    }
  }

  private triggerDeath(
    player: Player,
    camera: Camera,
    audio: AudioManager,
    particles: ParticleSystem,
    save: SaveManager
  ): void {
    player.dead = true;
    player.deathDissolve = 0;
    // Gentle recoil drift upward as Elf disperses into swirling starlight petals
    player.vy = -34;
    player.vx = -player.facing * 26;
    this.hitStopTimer = 0.065;
    this.deathTimer = 0.72;
    camera.shake(3.2, 0.22);
    audio.playSfx('death');
    particles.spawnDeathBurst(player.centerX, player.centerY);
    save.recordDeath();
  }

  private enterRealmTransition(
    audio: AudioManager,
    particles: ParticleSystem,
    save: SaveManager
  ): void {
    this.goalLit = true;
    // Smooth continuous walk-through (0.68s) straight into crossfade — NO pause, NO modal box, NO checkpoint toast!
    this.walkThroughTimer = 0.68;
    const isFinal = this.level.index === LEVELS.length - 1;

    save.commitStageCheckpoint({
      biome: this.level.biome,
      nextStageIndex: this.level.index + 1,
      checkpointReached: this.level.checkpointEnd,
      provisionalGiftIds: this.provisionalGiftIds,
      provisionalGiftValue: this.provisionalGiftValue,
      provisionalStarIds: this.provisionalStarIds,
      provisionalSnowflakeIds: this.provisionalSnowflakeIds,
      stageTotalGifts: getLevelGiftCount(this.level),
      stageTotalSnowflakes: getLevelSnowflakeCount(this.level),
      totalGameGiftIds: getTotalGameGiftCount(),
      totalGameStars: getTotalGameStarCount(),
      isFinalStage: isFinal,
    });

    this.resetProvisional();
    audio.playSfx(isFinal ? 'level_complete' : 'checkpoint');
    particles.spawnSparkles(this.level.goalX, this.level.goalY - 26, '#ffe078', 20);
  }

  public render(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    player: Player,
    save: SaveManager,
    lighting?: LightingEngine
  ): void {
    const reduced = save.data.settings.reducedEffects;

    // 1. Multi-layer parallax biome sky & background
    renderBiomeBackground(ctx, this.level.biome, camX, this.time, reduced, lighting);

    // Special rushing snowy railway bed for Level 8: Christmas Express!
    if (this.level.biome === 'christmas_express') {
      this.renderTrainTracks(ctx, camY);
    }

    // 2. Background Decorations
    for (const d of this.level.decorations) {
      renderDecoration(ctx, d, camX, camY, this.time, reduced, lighting);
    }

    // 3. Platforms (all solid! Fragile ice shimmers when shaking & fades ghost-outline while reforming)
    for (const p of this.platforms) {
      if (p.state === 'broken') {
        // Subtle shimmering ice-outline showing where the fragile bridge will re-freeze
        ctx.save();
        ctx.globalAlpha = 0.24;
        ctx.strokeStyle = '#9beaff';
        ctx.setLineDash([3, 3]);
        ctx.strokeRect(p.x - camX, p.y - camY, p.w, p.h);
        ctx.restore();
        continue;
      }
      const jitterX = p.state === 'shaking' ? Math.sin(this.time * 55) * 1.4 : 0;
      const jitterY = p.state === 'shaking' ? Math.cos(this.time * 48) * 0.8 : 0;
      renderPlatform(ctx, { ...p.def, x: p.x + jitterX, y: p.y + jitterY }, camX, camY, this.time, lighting);
    }

    // 3b. Warm Rising Updraft Columns (Chimney Steam / Cocoa Drafts / Aurora Thermals)
    if (this.level.updrafts) {
      for (const up of this.level.updrafts) {
        const ux = up.x - camX;
        const uy = up.y - camY;
        if (ux + up.w < -16 || ux > NATIVE_W + 16) continue;
        const col = up.color ?? '#ffe8a8';
        ctx.save();
        const g = ctx.createLinearGradient(0, uy + up.h, 0, uy);
        g.addColorStop(0, 'rgba(255, 255, 255, 0.22)');
        g.addColorStop(0.7, 'rgba(255, 255, 255, 0.09)');
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(ux, uy, up.w, up.h);
        // Animated rising wind ribbons
        ctx.strokeStyle = col;
        ctx.lineWidth = 1;
        for (let s = 0; s < 3; s++) {
          const sx = ux + up.w * (0.22 + s * 0.28);
          const prog = ((this.time * 1.5 + s * 0.37) % 1);
          const sy = uy + up.h - prog * up.h;
          ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.65;
          ctx.beginPath();
          ctx.moveTo(sx + Math.sin(sy * 0.12) * 2.5, sy);
          ctx.lineTo(sx - Math.sin(sy * 0.12) * 2.5, sy + 12);
          ctx.stroke();
        }
        ctx.restore();
        if (lighting) {
          lighting.addLight({ x: ux + up.w / 2, y: uy + up.h * 0.6, radius: up.w * 1.1, color: col, intensity: 0.28 });
        }
      }
    }

    // 3c. Glowing Starlight Boost Rings!
    if (this.level.boostRings) {
      for (let i = 0; i < this.level.boostRings.length; i++) {
        const r = this.level.boostRings[i];
        const rx = r.x - camX;
        const ry = r.y - camY + Math.sin(this.time * 3.2 + i) * 2;
        if (rx < -24 || rx > NATIVE_W + 24) continue;
        const ready = (this.ringCooldowns[i] ?? 0) <= 0;
        ctx.save();
        ctx.globalAlpha = ready ? 0.92 : 0.35;
        ctx.strokeStyle = ready ? '#ffe078' : '#8cb4d9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(rx, ry, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.arc(rx, ry, 7, 0, Math.PI * 2);
        ctx.stroke();
        // Little upward chevron star inside ring
        ctx.fillStyle = '#fff5b8';
        ctx.beginPath();
        ctx.moveTo(rx, ry - 4);
        ctx.lineTo(rx - 3.5, ry + 2);
        ctx.lineTo(rx + 3.5, ry + 2);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        if (lighting && ready) {
          lighting.addLight({ x: rx, y: ry, radius: 36, color: '#ffe078', intensity: 0.52, flicker: i + 1 });
        }
      }
    }

    // 4. Diegetic Start Lantern (no noisy "CP X" floating billboard!)
    this.renderWaystoneLantern(
      ctx,
      this.level.spawn.x - 14 - camX,
      this.level.spawn.y + 20 - camY,
      true,
      false,
      lighting
    );

    // 5. Optional Mid-Stage Diegetic Lantern
    if (this.level.midCheckpoint) {
      this.renderWaystoneLantern(
        ctx,
        this.level.midCheckpoint.x - camX,
        this.level.midCheckpoint.y + 20 - camY,
        this.midCheckpointLit,
        false,
        lighting
      );
    }

    // 6. Seamless Realm Archway / Glowing Porch Hearth at Destination
    if (this.level.index < LEVELS.length - 1) {
      this.renderWaystoneLantern(
        ctx,
        this.level.goalX - camX,
        this.level.goalY - camY,
        this.goalLit,
        true,
        lighting
      );
    } else {
      // Soft glowing welcome hearth halo on the little boy's porch
      const gx = this.level.goalX - camX;
      const gy = this.level.goalY - 22 - camY;
      if (lighting) {
        lighting.addLight({ x: gx, y: gy, radius: 64, color: '#ffe078', intensity: 0.78, flicker: 2.2 });
      }
    }

    // 7. Collectibles
    this.renderCollectibles(ctx, camX, camY, save, lighting);

    // 8. Hazards
    this.renderHazards(ctx, camX, camY, lighting);

    // 9. Player Elf + soft warm cloak-clasp lantern aura
    player.render(ctx, camX, camY);
    if (lighting && !player.dead) {
      lighting.addLight({
        x: player.centerX - camX,
        y: player.centerY - camY,
        radius: 42,
        color: '#ffe0a6',
        intensity: 0.36,
      });
    }

    // 10. Foreground parallax silhouettes
    renderForegroundDepth(ctx, this.level.biome, camX, this.time, reduced);
  }

  public renderOverlay(ctx: CanvasRenderingContext2D): void {
    // Delicate, aesthetic realm title whisper (no heavy boxed banner!)
    if (this.stageBannerTimer > 0) {
      const alpha = Math.min(1, this.stageBannerTimer * 0.9, (3.4 - this.stageBannerTimer) * 2.5);
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      // Soft horizontal gradient scrim behind text only
      const g = ctx.createLinearGradient(110, 0, 370, 0);
      g.addColorStop(0, 'rgba(7, 13, 28, 0)');
      g.addColorStop(0.2, 'rgba(7, 13, 28, 0.52)');
      g.addColorStop(0.8, 'rgba(7, 13, 28, 0.52)');
      g.addColorStop(1, 'rgba(7, 13, 28, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(110, 44, 260, 28);
      drawPixelText(ctx, this.level.name, NATIVE_W / 2, 54, '#ffe58f', 'center', 8);
      drawPixelText(ctx, this.level.subtitle, NATIVE_W / 2, 65, '#d6eeff', 'center', 5.5);
      ctx.restore();
    }

    // Subtle Wind Gust indicator on Snowfall Summit
    if (Math.abs(this.currentWind) > 25) {
      ctx.save();
      ctx.globalAlpha = 0.72;
      drawPixelText(ctx, '« Alpine Gust «', NATIVE_W / 2, 34, '#b8f0ff', 'center', 5.5);
      ctx.restore();
    }

    // Soft winter-mist veil during death respawn transition
    if (this.deathFadeAlpha > 0.01) {
      ctx.save();
      ctx.fillStyle = `rgba(9, 17, 38, ${this.deathFadeAlpha * 0.92})`;
      ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
      ctx.restore();
    }
  }

  private renderTrainTracks(ctx: CanvasRenderingContext2D, camY: number): void {
    const railY = Math.round(252 - camY);
    ctx.fillStyle = '#141f38';
    ctx.fillRect(0, railY, NATIVE_W, 24);
    ctx.fillStyle = '#9bb5d6';
    ctx.fillRect(0, railY, NATIVE_W, 2);
    const tieOffset = Math.floor(this.time * 260) % 18;
    ctx.fillStyle = '#472c1e';
    for (let x = -tieOffset; x < NATIVE_W + 18; x += 18) {
      ctx.fillRect(x, railY + 2, 7, 4);
    }
  }

  /**
   * Diegetic lantern post or realm boundary archway — glows warmly when lit,
   * blends seamlessly into the winter storybook world without loud HUD billboards!
   */
  private renderWaystoneLantern(
    ctx: CanvasRenderingContext2D,
    sx: number,
    sy: number,
    lit: boolean,
    isRealmArch: boolean,
    lighting?: LightingEngine
  ): void {
    if (sx < -42 || sx > NATIVE_W + 42) return;

    if (isRealmArch) {
      // Elegant frosted timber & evergreen realm boundary archway you walk right through!
      ctx.fillStyle = '#4a2614';
      ctx.fillRect(sx - 16, sy - 46, 4, 46);
      ctx.fillRect(sx + 14, sy - 46, 4, 46);
      ctx.fillStyle = '#6b391e';
      ctx.fillRect(sx - 20, sy - 50, 42, 6);
      // Snow cap & pine boughs over arch
      ctx.fillStyle = '#1b6b4b';
      ctx.fillRect(sx - 18, sy - 45, 38, 3);
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(sx - 21, sy - 52, 44, 3);

      // Hanging center archway lantern
      ctx.fillStyle = '#1d2740';
      ctx.fillRect(sx - 2.5, sy - 44, 7, 9);
      ctx.fillStyle = lit ? '#ffeb94' : '#8ce4ff';
      ctx.fillRect(sx - 1.5, sy - 43, 5, 7);

      if (lighting) {
        lighting.addLight({
          x: sx + 1,
          y: sy - 38,
          radius: lit ? 82 : 52,
          color: lit ? '#ffd966' : '#85e4ff',
          intensity: lit ? 0.85 : 0.5,
          flicker: 2.6,
        });
      }
      return;
    }

    // Cozy single waystone lantern
    ctx.fillStyle = '#452414';
    ctx.fillRect(sx - 1.5, sy - 36, 3.2, 36);
    ctx.fillRect(sx - 1.5, sy - 35, 13, 2.5);
    ctx.fillStyle = '#1d2842';
    ctx.fillRect(sx + 7, sy - 33, 6, 8);
    ctx.fillStyle = lit ? '#ffe88a' : '#7ac8f5';
    ctx.fillRect(sx + 8, sy - 32, 4, 6);

    if (lighting) {
      lighting.addLight({
        x: sx + 10,
        y: sy - 28,
        radius: lit ? 56 : 30,
        color: lit ? '#ffd966' : '#7ce6ff',
        intensity: lit ? 0.7 : 0.35,
        flicker: 2.1,
      });
    }
  }

  private renderCollectibles(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    save: SaveManager,
    lighting?: LightingEngine
  ): void {
    const atlas = getSpriteAtlas();
    const run = save.data.currentRun;

    for (let i = 0; i < this.level.collectibles.length; i++) {
      const c = this.level.collectibles[i];
      if (
        this.provisionalIds.has(c.id) ||
        run.committedGiftIds.includes(c.id) ||
        run.committedStarIds.includes(c.id) ||
        run.committedSnowflakeIds.includes(c.id)
      ) {
        continue;
      }
      const sx = c.x - camX;
      const bob = Math.sin(this.time * 3.4 + i * 0.9) * 2.2;
      const sy = c.y - camY + bob;
      if (sx < -20 || sx > NATIVE_W + 20 || sy < -20 || sy > NATIVE_H + 20) continue;

      if (c.kind === 'small_gift') {
        const sprite = atlas.gifts.small[i % atlas.gifts.small.length];
        ctx.drawImage(sprite, sx - 6, sy - 5.5, 12, 11);
        if (lighting) {
          lighting.addLight({ x: sx, y: sy, radius: 18, color: '#ffe08c', intensity: 0.22 });
        }
      } else if (c.kind === 'large_gift') {
        ctx.drawImage(atlas.gifts.large, sx - 7.5, sy - 7, 15, 14);
        if (lighting) {
          lighting.addLight({ x: sx, y: sy, radius: 28, color: '#ffd966', intensity: 0.42 });
        }
      } else if (c.kind === 'golden_gift') {
        ctx.drawImage(atlas.gifts.golden, sx - 7.5, sy - 7, 15, 14);
        if (lighting) {
          lighting.addLight({ x: sx, y: sy, radius: 36, color: '#ffe278', intensity: 0.58, flicker: i + 1 });
        }
      } else if (c.kind === 'golden_star') {
        ctx.drawImage(atlas.gifts.star, sx - 8, sy - 8, 16, 16);
        if (lighting) {
          lighting.addLight({ x: sx, y: sy, radius: 44, color: '#ffe880', intensity: 0.72, flicker: 2.8 });
        }
      } else if (c.kind === 'snowflake') {
        ctx.drawImage(atlas.gifts.snowflake, sx - 6, sy - 6, 12, 12);
        if (lighting) {
          lighting.addLight({ x: sx, y: sy, radius: 26, color: '#80ecff', intensity: 0.45 });
        }
      }
    }
  }

  private renderHazards(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    lighting?: LightingEngine
  ): void {
    const atlas = getSpriteAtlas();
    for (const h of this.hazards) {
      const sx = h.x - camX;
      const sy = h.y - camY;
      if (sx + h.def.w < -24 || sx > NATIVE_W + 24) continue;

      switch (h.def.kind) {
        case 'icicle': {
          const spikes = Math.max(2, Math.floor(h.def.w / 5));
          for (let i = 0; i < spikes; i++) {
            const bx = sx + i * 5;
            ctx.fillStyle = '#3b9be0';
            ctx.beginPath();
            ctx.moveTo(bx, sy + h.def.h);
            ctx.lineTo(bx + 2.5, sy);
            ctx.lineTo(bx + 5, sy + h.def.h);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#e6fbff';
            ctx.fillRect(bx + 2, sy + 2, 1, h.def.h - 3);
          }
          break;
        }
        case 'snowball': {
          ctx.save();
          ctx.translate(sx + 6, sy + 6);
          ctx.rotate(this.time * 7 * h.dir);
          ctx.drawImage(atlas.snowball, -6, -6, 12, 12);
          ctx.restore();
          break;
        }
        case 'chocolate': {
          // Rich flowing hot-chocolate river with caramel shimmer & cream swirls!
          const cg = ctx.createLinearGradient(0, sy, 0, sy + h.def.h);
          cg.addColorStop(0, '#9e522b');
          cg.addColorStop(0.25, '#662d16');
          cg.addColorStop(1, '#2b0f08');
          ctx.fillStyle = cg;
          ctx.fillRect(sx, sy, h.def.w, h.def.h);
          // Flowing cocoa waves
          ctx.fillStyle = '#d98f5b';
          for (let cx = 2; cx < h.def.w - 6; cx += 13) {
            const waveX = (cx + this.time * 18) % Math.max(8, h.def.w - 6);
            const waveY = Math.sin(this.time * 4 + cx) * 1.1;
            ctx.fillRect(sx + waveX, sy + 1.5 + waveY, 6, 1.6);
          }
          if (lighting) {
            lighting.addLight({
              x: sx + h.def.w / 2,
              y: sy + 4,
              radius: Math.min(70, h.def.w * 0.55),
              color: '#ff9f59',
              intensity: 0.22,
            });
          }
          break;
        }
        case 'steam': {
          ctx.fillStyle = '#47362e';
          ctx.fillRect(sx + 2, sy + h.def.h - 4, h.def.w - 4, 4);
          if (h.active) {
            for (let k = 0; k < 5; k++) {
              const py = sy + h.def.h - 6 - k * 3.5 - ((this.time * 22 + k * 2) % 4);
              ctx.globalAlpha = 0.75 - k * 0.12;
              ctx.fillStyle = '#f5faff';
              ctx.beginPath();
              ctx.arc(sx + h.def.w / 2 + Math.sin(this.time * 10 + k) * 1.5, py, 3.8 + k * 0.6, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.globalAlpha = 1;
          } else {
            ctx.globalAlpha = 0.35;
            ctx.fillStyle = '#cdeeff';
            ctx.fillRect(sx + 5, sy + h.def.h - 7, 4, 3);
            ctx.globalAlpha = 1;
          }
          break;
        }
        case 'frost_wisp': {
          if (lighting) {
            lighting.addLight({ x: sx + 6, y: sy + 6, radius: 28, color: '#7ce6ff', intensity: 0.55 });
          }
          ctx.fillStyle = '#4fb8ff';
          ctx.beginPath();
          ctx.arc(sx + 6, sy + 6, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#e8fcff';
          ctx.beginPath();
          ctx.arc(sx + 6, sy + 6, 2.5, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'chasm_spikes': {
          ctx.fillStyle = '#7ce6ff';
          ctx.fillRect(sx, sy, h.def.w, h.def.h);
          break;
        }
      }
    }
  }
}
