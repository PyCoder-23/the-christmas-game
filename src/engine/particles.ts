import { NATIVE_H, NATIVE_W } from './constants';

interface SnowFlake {
  x: number;
  y: number;
  size: number;
  speedY: number;
  driftPhase: number;
  driftAmp: number;
  depth: number; // 0.35 (far) .. 1.15 (near)
  alpha: number;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity: number;
  kind: 'spark' | 'smoke' | 'snow' | 'star' | 'heart' | 'floating_text';
  text?: string;
}

interface Footprint {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface WindStreak {
  x: number;
  y: number;
  len: number;
  speed: number;
  alpha: number;
}

export class ParticleSystem {
  private snow: SnowFlake[] = [];
  private bursts: BurstParticle[] = [];
  private footprints: Footprint[] = [];
  private windStreaks: WindStreak[] = [];
  private time = 0;
  private snowDensity = 1;

  constructor() {
    this.initSnow(85);
    this.initWind(16);
  }

  private initSnow(count: number): void {
    this.snow = [];
    for (let i = 0; i < count; i++) {
      const depth = 0.35 + Math.random() * 0.85;
      this.snow.push({
        x: Math.random() * NATIVE_W,
        y: Math.random() * NATIVE_H,
        size: depth > 0.9 ? 2 : 1,
        speedY: 12 + depth * 24,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 6 + depth * 12,
        depth,
        alpha: 0.35 + depth * 0.55,
      });
    }
  }

  private initWind(count: number): void {
    this.windStreaks = [];
    for (let i = 0; i < count; i++) {
      this.windStreaks.push({
        x: Math.random() * NATIVE_W,
        y: Math.random() * NATIVE_H,
        len: 14 + Math.random() * 26,
        speed: 130 + Math.random() * 110,
        alpha: 0.14 + Math.random() * 0.22,
      });
    }
  }

  public setSnowDensity(density: number): void {
    this.snowDensity = density;
    const target = Math.max(0, Math.round(density * 78));
    if (Math.abs(target - this.snow.length) > 12) {
      this.initSnow(target);
    }
  }

  public clearWorldParticles(): void {
    this.bursts = [];
    this.footprints = [];
  }

  public spawnSparkles(x: number, y: number, color: string, count = 10): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
      const speed = 22 + Math.random() * 58;
      this.bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        color,
        size: Math.random() > 0.5 ? 2 : 1,
        gravity: 90,
        kind: Math.random() > 0.65 ? 'star' : 'spark',
      });
    }
  }

  public spawnSnowPuff(x: number, y: number, count = 6): void {
    for (let i = 0; i < count; i++) {
      this.bursts.push({
        x: x + (Math.random() * 8 - 4),
        y: y + (Math.random() * 2 - 1),
        vx: (Math.random() - 0.5) * 38,
        vy: -14 - Math.random() * 22,
        life: 0.3 + Math.random() * 0.2,
        maxLife: 0.5,
        color: '#eaf6ff',
        size: Math.random() > 0.4 ? 2 : 1,
        gravity: 75,
        kind: 'snow',
      });
    }
  }

  public spawnChimneySmoke(x: number, y: number): void {
    this.bursts.push({
      x: x + (Math.random() * 4 - 2),
      y,
      vx: 6 + Math.random() * 6,
      vy: -12 - Math.random() * 8,
      life: 1.8 + Math.random() * 0.8,
      maxLife: 2.6,
      color: '#dce8f8',
      size: 2 + Math.floor(Math.random() * 2),
      gravity: -2,
      kind: 'smoke',
    });
  }

  public spawnFloatingText(x: number, y: number, text: string, color = '#ffd966'): void {
    this.bursts.push({
      x,
      y,
      vx: 0,
      vy: -22,
      life: 1.0,
      maxLife: 1.0,
      color,
      size: 1,
      gravity: 0,
      kind: 'floating_text',
      text,
    });
  }

  public spawnFootprint(x: number, y: number): void {
    this.footprints.push({ x, y, life: 4.5, maxLife: 4.5 });
    if (this.footprints.length > 48) {
      this.footprints.shift();
    }
  }

  public spawnMagicMote(x: number, y: number, color: string): void {
    this.bursts.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 14,
      vy: -10 - Math.random() * 14,
      life: 0.9 + Math.random() * 0.6,
      maxLife: 1.5,
      color,
      size: 1,
      gravity: -4,
      kind: 'spark',
    });
  }

  public spawnDeathBurst(x: number, y: number): void {
    const colors = ['#ffffff', '#9beaff', '#ffe078', '#d6f2ff', '#ff7b8a'];
    // Swirling outer ring of snow petals & starlight motes
    for (let i = 0; i < 24; i++) {
      const angle = (Math.PI * 2 * i) / 24 + Math.random() * 0.2;
      const speed = 26 + Math.random() * 68;
      this.bursts.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 12,
        life: 0.55 + Math.random() * 0.35,
        maxLife: 0.9,
        color: colors[i % colors.length],
        size: i % 3 === 0 ? 2 : 1.3,
        gravity: 34,
        kind: i % 2 === 0 ? 'star' : 'snow',
      });
    }
  }

  public spawnRespawnSwirl(x: number, y: number): void {
    for (let i = 0; i < 16; i++) {
      const angle = (Math.PI * 2 * i) / 16;
      this.bursts.push({
        x: x + Math.cos(angle) * 14,
        y: y + Math.sin(angle) * 14,
        vx: -Math.cos(angle) * 26,
        vy: -Math.sin(angle) * 26 - 8,
        life: 0.5 + Math.random() * 0.25,
        maxLife: 0.75,
        color: i % 2 === 0 ? '#ffe078' : '#a6eeff',
        size: 1.6,
        gravity: -8,
        kind: 'star',
      });
    }
  }

  public update(dt: number, windX = 0, cameraDx = 0, reducedEffects = false): void {
    this.time += dt;
    const snowFactor = reducedEffects ? 0.45 : 1;

    for (let i = 0; i < this.snow.length; i++) {
      const f = this.snow[i];
      const sway = Math.sin(this.time * 1.4 + f.driftPhase) * f.driftAmp;
      f.x += (sway + windX * 0.45 * f.depth) * dt - cameraDx * f.depth * 0.4;
      f.y += f.speedY * dt;

      if (f.y > NATIVE_H + 4) {
        f.y = -4;
        f.x = Math.random() * NATIVE_W;
      }
      if (f.x < -6) f.x += NATIVE_W + 12;
      if (f.x > NATIVE_W + 6) f.x -= NATIVE_W + 12;
    }

    if (Math.abs(windX) > 20 && !reducedEffects) {
      const dir = Math.sign(windX);
      for (let i = 0; i < this.windStreaks.length; i++) {
        const w = this.windStreaks[i];
        w.x += dir * w.speed * dt;
        w.y += 14 * dt;
        if (w.x < -40) w.x = NATIVE_W + 20;
        if (w.x > NATIVE_W + 40) w.x = -20;
        if (w.y > NATIVE_H) w.y = Math.random() * NATIVE_H;
      }
    }

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const p = this.bursts[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.bursts.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'smoke' && snowFactor > 0.5) {
        p.size = Math.min(5, p.size + dt * 1.4);
      }
    }

    for (let i = this.footprints.length - 1; i >= 0; i--) {
      this.footprints[i].life -= dt;
      if (this.footprints[i].life <= 0) {
        this.footprints.splice(i, 1);
      }
    }
  }

  public renderWorld(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    // Footprints in snow
    for (let i = 0; i < this.footprints.length; i++) {
      const fp = this.footprints[i];
      const sx = Math.round(fp.x - camX);
      const sy = Math.round(fp.y - camY);
      if (sx < -4 || sx > NATIVE_W + 4 || sy < -4 || sy > NATIVE_H + 4) continue;
      ctx.globalAlpha = Math.min(0.55, (fp.life / fp.maxLife) * 0.6);
      ctx.fillStyle = '#7ea1c9';
      ctx.fillRect(sx, sy, 3, 1);
    }
    ctx.globalAlpha = 1;

    // World burst particles
    for (let i = 0; i < this.bursts.length; i++) {
      const p = this.bursts[i];
      const sx = Math.round(p.x - camX);
      const sy = Math.round(p.y - camY);
      if (sx < -24 || sx > NATIVE_W + 24 || sy < -24 || sy > NATIVE_H + 24) continue;
      const ratio = Math.max(0, p.life / p.maxLife);

      if (p.kind === 'floating_text' && p.text) {
        ctx.save();
        ctx.globalAlpha = Math.min(1, ratio * 1.4);
        ctx.font = 'bold 7px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#091126';
        ctx.fillText(p.text, sx + 1, sy + 1);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, sx, sy);
        ctx.restore();
        continue;
      }

      if (p.kind === 'smoke') {
        ctx.globalAlpha = ratio * 0.32;
        ctx.fillStyle = p.color;
        const r = Math.round(p.size);
        ctx.fillRect(sx - r, sy - r, r * 2, r * 2);
      } else if (p.kind === 'star') {
        ctx.globalAlpha = ratio;
        ctx.fillStyle = p.color;
        ctx.fillRect(sx - 1, sy, 3, 1);
        ctx.fillRect(sx, sy - 1, 1, 3);
      } else {
        ctx.globalAlpha = ratio;
        ctx.fillStyle = p.color;
        const s = Math.max(1, Math.round(p.size));
        ctx.fillRect(sx, sy, s, s);
      }
    }
    ctx.globalAlpha = 1;
  }

  public renderScreenSnow(
    ctx: CanvasRenderingContext2D,
    windX = 0,
    reducedEffects = false,
    indoor = false
  ): void {
    if (indoor || this.snowDensity <= 0) return;
    const step = reducedEffects ? 2 : 1;

    for (let i = 0; i < this.snow.length; i += step) {
      const f = this.snow[i];
      ctx.globalAlpha = f.alpha * (f.depth > 0.95 ? 0.8 : 0.72);
      ctx.fillStyle = f.depth > 0.88 ? '#ffffff' : '#d6eeff';
      if (f.depth > 0.95 && !reducedEffects) {
        // Soft bokeh foreground snowflake!
        ctx.beginPath();
        ctx.arc(f.x, f.y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(f.x, f.y, f.size * 0.85, f.size * 0.85);
      }
    }

    if (Math.abs(windX) > 20 && !reducedEffects) {
      ctx.fillStyle = '#d6f0ff';
      for (let i = 0; i < this.windStreaks.length; i++) {
        const w = this.windStreaks[i];
        ctx.globalAlpha = w.alpha * Math.min(1, Math.abs(windX) / 90);
        ctx.fillRect(Math.round(w.x), Math.round(w.y), Math.round(w.len), 1);
      }
    }
    ctx.globalAlpha = 1;
  }
}
