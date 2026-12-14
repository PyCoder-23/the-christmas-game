import { getSpriteAtlas } from '../art/sprites';
import { AudioManager } from '../engine/audio/audioManager';
import {
  AIR_ACCEL,
  AIR_DECEL,
  COYOTE_TIME,
  GRAVITY,
  GROUND_ACCEL,
  GROUND_DECEL,
  ICE_ACCEL,
  ICE_DECEL,
  JUMP_BUFFER_TIME,
  JUMP_CUT_MULTIPLIER,
  JUMP_VELOCITY,
  MAX_FALL_SPEED,
  RUN_SPEED,
  WALK_SPEED,
} from '../engine/constants';
import { InputManager } from '../engine/input';
import { ParticleSystem } from '../engine/particles';
import { PlatformKind, Rect } from '../engine/types';
import { ActivePlatform } from './physics';

export class Player {
  public x = 0;
  public y = 0;
  public w = 10;
  public h = 20;
  public vx = 0;
  public vy = 0;
  public facing = 1; // 1 right, -1 left

  public onGround = false;
  public onIce = false;
  public groundKind: PlatformKind = 'snow';
  public sitting = false;
  public celebrating = false;
  public dead = false;
  public respawnShimmer = 0;
  public deathDissolve = 0; // 0..1 while dissolving into winter sparkles

  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private landTimer = 0;
  private walkAnimTime = 0;
  private stepTimer = 0;
  private idleTime = 0;
  private iceSlideTimer = 0;
  private fromBounce = false;
  private ridingPlatform: ActivePlatform | null = null;

  public reset(x: number, y: number, withShimmer = false): void {
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.onGround = false;
    this.onIce = false;
    this.sitting = false;
    this.celebrating = false;
    this.dead = false;
    this.deathDissolve = 0;
    this.respawnShimmer = withShimmer ? 0.65 : 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.landTimer = 0;
    this.fromBounce = false;
    this.ridingPlatform = null;
  }

  public get rect(): Rect {
    return { x: this.x, y: this.y, w: this.w, h: this.h };
  }

  public get centerX(): number {
    return this.x + this.w / 2;
  }

  public get centerY(): number {
    return this.y + this.h / 2;
  }

  public update(
    dt: number,
    input: InputManager,
    platforms: ActivePlatform[],
    worldWidth: number,
    audio: AudioManager,
    particles: ParticleSystem,
    opts?: {
      windAccel?: number;
      gravityScale?: number;
      canJump?: boolean;
      indoor?: boolean;
      frozenInput?: boolean;
      autoWalkRight?: boolean;
    }
  ): void {
    const canJump = opts?.canJump ?? true;
    const windAccel = opts?.windAccel ?? 0;
    const gravityScale = opts?.gravityScale ?? 1;
    const indoor = opts?.indoor ?? false;
    const frozenInput = opts?.frozenInput ?? false;
    const autoWalkRight = opts?.autoWalkRight ?? false;

    this.idleTime += dt;
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);
    if (this.respawnShimmer > 0) this.respawnShimmer = Math.max(0, this.respawnShimmer - dt);

    if (this.dead) {
      // Gentle magical dissolve & upward winter-petal drift (no clunky arcade drop!)
      this.deathDissolve = Math.min(1, this.deathDissolve + dt * 2.4);
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= Math.pow(0.08, dt);
      this.vy *= Math.pow(0.15, dt);
      return;
    }

    // Carry player smoothly with moving platform or frosted speed chute
    if (this.onGround && this.ridingPlatform) {
      this.x += this.ridingPlatform.dx;
      this.y += this.ridingPlatform.dy;
      if (this.ridingPlatform.def.conveyorVx) {
        this.x += this.ridingPlatform.def.conveyorVx * dt;
      }
    }

    let moveDir = 0;
    if (autoWalkRight) {
      moveDir = 1;
    } else if (!frozenInput) {
      if (input.isDown('left')) moveDir -= 1;
      if (input.isDown('right')) moveDir += 1;
    }

    if (this.sitting) {
      if (moveDir !== 0 || (!frozenInput && input.wasPressed('jump'))) {
        this.sitting = false;
      } else {
        this.vx = 0;
        this.vy = 0;
        return;
      }
    }

    const running = !autoWalkRight && !frozenInput && input.isDown('run');
    const maxSpeed = autoWalkRight ? WALK_SPEED * 0.85 : running ? RUN_SPEED : WALK_SPEED;

    if (moveDir !== 0) {
      this.facing = moveDir;
      const accel = this.onGround ? (this.onIce ? ICE_ACCEL : GROUND_ACCEL) : AIR_ACCEL;
      const targetVx = moveDir * maxSpeed;
      if (this.vx < targetVx) {
        this.vx = Math.min(targetVx, this.vx + accel * dt);
      } else if (this.vx > targetVx) {
        this.vx = Math.max(targetVx, this.vx - accel * dt);
      }
    } else {
      const decel = this.onGround ? (this.onIce ? ICE_DECEL : GROUND_DECEL) : AIR_DECEL;
      if (Math.abs(this.vx) <= decel * dt) {
        this.vx = 0;
      } else {
        this.vx -= Math.sign(this.vx) * decel * dt;
      }
    }

    // Wind gust push (e.g. Snowfall Summit)
    if (windAccel !== 0 && !autoWalkRight) {
      const windFactor = this.onGround ? 0.52 : 0.82;
      this.vx += windAccel * windFactor * dt;
      const cap = RUN_SPEED + 42;
      if (this.vx > cap) this.vx = cap;
      if (this.vx < -cap) this.vx = -cap;
    }

    // Coyote & Jump buffer
    if (this.onGround) {
      this.coyoteTimer = COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (canJump && !frozenInput && !autoWalkRight && input.wasPressed('jump')) {
      this.jumpBufferTimer = JUMP_BUFFER_TIME;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (canJump && this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = JUMP_VELOCITY * (gravityScale < 0.85 ? 0.94 : 1);
      this.onGround = false;
      this.fromBounce = false;
      this.ridingPlatform = null;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      audio.playSfx('jump');
      if (!indoor) {
        particles.spawnSnowPuff(this.centerX, this.y + this.h, 5);
      }
    }

    // Variable jump height cut when jump key released early (never cut bounce-pad launches!)
    if (this.vy >= 0) this.fromBounce = false;
    if (canJump && !frozenInput && !autoWalkRight && !this.fromBounce && this.vy < -65 && !input.isDown('jump')) {
      this.vy *= Math.pow(JUMP_CUT_MULTIPLIER, dt * 16);
    }

    // Gravity
    this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * gravityScale * dt);

    // =========================================================================
    // HORIZONTAL MOVEMENT & SOLID COLLISION (All platforms are genuinely solid!)
    // =========================================================================
    this.x += this.vx * dt;
    if (this.x < 2) {
      this.x = 2;
      if (this.vx < 0) this.vx = 0;
    }
    if (!autoWalkRight && this.x + this.w > worldWidth - 2) {
      this.x = worldWidth - 2 - this.w;
      if (this.vx > 0) this.vx = 0;
    }

    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.state === 'broken') continue;
      if (
        this.x < p.x + p.w &&
        this.x + this.w > p.x &&
        this.y < p.y + p.h &&
        this.y + this.h > p.y
      ) {
        // Celeste/Mario toe ledge-snap: if airborne and feet are within 4px of top edge, step cleanly onto ledge!
        const feetBelowTop = this.y + this.h - p.y;
        if (!this.onGround && this.vy >= -40 && feetBelowTop > 0 && feetBelowTop <= 4.5) {
          this.y = p.y - this.h;
          this.handleLand(p, false, indoor, audio, particles);
          continue;
        }
        if (this.vx > 0) {
          this.x = p.x - this.w;
          this.vx = 0;
        } else if (this.vx < 0) {
          this.x = p.x + p.w;
          this.vx = 0;
        } else {
          const pushLeft = p.x - (this.x + this.w);
          const pushRight = p.x + p.w - this.x;
          if (Math.abs(pushLeft) < Math.abs(pushRight)) {
            this.x = p.x - this.w;
          } else {
            this.x = p.x + p.w;
          }
        }
      }
    }

    // =========================================================================
    // VERTICAL MOVEMENT, SOLID HEAD-BUMP & CELESTE-STYLE CORNER FORGIVENESS
    // =========================================================================
    const wasOnGround = this.onGround;
    this.y += this.vy * dt;
    this.onGround = false;
    this.onIce = false;
    this.ridingPlatform = null;

    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.state === 'broken') continue;
      if (this.x >= p.x + p.w || this.x + this.w <= p.x) continue;

      if (this.y < p.y + p.h && this.y + this.h > p.y) {
        if (this.vy >= 0) {
          this.y = p.y - this.h;
          this.handleLand(p, wasOnGround, indoor, audio, particles);
        } else if (this.vy < 0) {
          // Head hit solid underside of hanging plank / platform!
          // Celeste-style 3px corner forgiveness if ONLY the very outer tip grazed the ledge edge,
          // while firmly blocking jumping straight up through a plank from underneath!
          const overlapLeftEdge = this.x + this.w - p.x;
          const overlapRightEdge = p.x + p.w - this.x;
          if (overlapLeftEdge <= 3.2 && this.vx <= 20) {
            this.x = p.x - this.w - 0.2;
          } else if (overlapRightEdge <= 3.2 && this.vx >= -20) {
            this.x = p.x + p.w + 0.2;
          } else {
            this.y = p.y + p.h;
            this.vy = 0;
            this.fromBounce = false;
            if (!indoor) {
              particles.spawnSnowPuff(this.centerX, p.y + p.h, 3);
            }
          }
        }
      }
    }

    // Animation & snow footsteps
    if (this.onGround && Math.abs(this.vx) > 8) {
      const speedRatio = Math.abs(this.vx) / WALK_SPEED;
      this.walkAnimTime += dt * (7.5 * Math.max(0.7, speedRatio));
      this.stepTimer -= dt * Math.max(0.7, speedRatio);

      if (this.onIce && Math.abs(this.vx) > 55 && moveDir !== Math.sign(this.vx)) {
        this.iceSlideTimer -= dt;
        if (this.iceSlideTimer <= 0) {
          audio.playSfx('ice_slide');
          this.iceSlideTimer = 0.25;
        }
      }

      if (this.stepTimer <= 0) {
        this.stepTimer = 0.26;
        if (!indoor) {
          if (this.onIce) {
            audio.playSfx('ice_slide');
          } else {
            audio.playSfx('step_snow');
          }
          if (this.groundKind === 'snow' || this.groundKind === 'rock' || this.groundKind === 'street') {
            particles.spawnFootprint(this.centerX - 1, this.y + this.h - 1);
          }
        }
      }
    } else {
      this.walkAnimTime = 0;
    }
  }

  private handleLand(
    p: ActivePlatform,
    wasOnGround: boolean,
    indoor: boolean,
    audio: AudioManager,
    particles: ParticleSystem
  ): void {
    if (p.def.bouncy && p.def.bouncy > 0) {
      this.vy = -p.def.bouncy;
      this.onGround = false;
      this.fromBounce = true;
      this.ridingPlatform = null;
      audio.playSfx('bounce');
      particles.spawnSparkles(this.centerX, this.y + this.h, '#ffd6eb', 8);
      return;
    }

    const impactSpeed = this.vy;
    this.vy = 0;
    this.onGround = true;
    this.fromBounce = false;
    this.onIce = Boolean(p.def.slippery || p.def.kind === 'ice');
    this.groundKind = p.def.kind;
    this.ridingPlatform = p;

    // Trigger fragile frost-ice crumble timer when stepped on!
    if (p.def.fragile && p.state === 'solid') {
      p.state = 'shaking';
      p.stateTimer = 0.65;
      audio.playSfx('ice_slide');
      particles.spawnSnowPuff(this.centerX, p.y, 4);
    }

    if (!wasOnGround && impactSpeed > 70) {
      this.landTimer = 0.09;
      audio.playSfx('land');
      if (!indoor) {
        particles.spawnSnowPuff(this.centerX, this.y + this.h, 6);
      }
    }
  }

  /** Applies an external mid-air star-ring boost or updraft lift without being clipped by jump-cut */
  public applyBoost(vx: number | null, vy: number): void {
    if (vx !== null) this.vx = vx;
    this.vy = vy;
    this.onGround = false;
    this.fromBounce = true;
    this.ridingPlatform = null;
  }

  /** Smoothly lifts the Elf inside a warm updraft column without triggering variable jump-cut */
  public applyUpdraft(targetVy: number, dt: number): void {
    this.onGround = false;
    this.fromBounce = true;
    this.ridingPlatform = null;
    if (this.vy > targetVy) {
      this.vy = Math.max(targetVy, this.vy - 980 * dt);
    }
  }

  public render(ctx: CanvasRenderingContext2D, camX: number, camY: number, visualScale = 1): void {
    const atlas = getSpriteAtlas();
    const set = this.facing >= 0 ? atlas.elfRight : atlas.elfLeft;

    let sprite = set.idle[0];
    if (this.dead) {
      sprite = set.hurt;
    } else if (this.celebrating) {
      sprite = set.celebrate;
    } else if (this.sitting) {
      sprite = set.sit;
    } else if (!this.onGround) {
      sprite = this.vy < 0 ? set.jump : set.fall;
    } else if (this.landTimer > 0) {
      sprite = set.land;
    } else if (Math.abs(this.vx) > 105) {
      const idx = Math.floor(this.walkAnimTime * 1.15) % set.run.length;
      sprite = set.run[idx];
    } else if (Math.abs(this.vx) > 8) {
      const idx = Math.floor(this.walkAnimTime * 1.1) % set.walk.length;
      sprite = set.walk[idx];
    } else {
      const cycle = Math.floor(this.idleTime * 1.7) % 10;
      const idx = cycle === 6 ? 2 : cycle === 8 ? 3 : cycle % 2;
      sprite = set.idle[idx];
    }

    const drawW = 20 * visualScale;
    const drawH = 24 * visualScale;
    const footY = this.y + this.h - camY;
    const drawX = this.centerX - drawW / 2 - camX;
    const drawY = footY - drawH;

    // Soft feathered elliptical ground contact shadow
    if (this.onGround && !this.dead) {
      ctx.save();
      ctx.fillStyle = 'rgba(8, 14, 30, 0.36)';
      ctx.beginPath();
      ctx.ellipse(this.centerX - camX, footY, 6.5 * visualScale, 2 * visualScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.save();
    if (this.dead) {
      const alpha = Math.max(0, 1 - this.deathDissolve * 1.15);
      ctx.globalAlpha = alpha;
      const cx = drawX + drawW / 2;
      const cy = drawY + drawH / 2;
      ctx.translate(cx, cy);
      ctx.scale(1 + this.deathDissolve * 0.25, 1 - this.deathDissolve * 0.2);
      ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
    } else if (this.respawnShimmer > 0) {
      const pulse = 0.65 + 0.35 * Math.sin(this.respawnShimmer * 28);
      ctx.globalAlpha = pulse;
      ctx.drawImage(sprite, drawX, drawY, drawW, drawH);
    } else {
      ctx.drawImage(sprite, drawX, drawY, drawW, drawH);
    }
    ctx.restore();
  }
}
