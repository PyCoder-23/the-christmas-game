import {
  drawLampPost,
  drawPineTree,
  drawVillageChristmasTree,
  drawVillageHouse,
} from '../../art/backgrounds';
import { LightingEngine } from '../../art/lighting';
import { drawGlow, drawPixelStringLights } from '../../art/pixelCanvas';
import { getSpriteAtlas } from '../../art/sprites';
import { NATIVE_H, NATIVE_W } from '../../engine/constants';
import { TreeDesign } from '../../engine/types';

interface CoverFlake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  alpha: number;
}

interface CoverSparkle {
  x: number;
  y: number;
  vy: number;
  phase: number;
  color: string;
}

/**
 * Living, joyful HD-2D Storybook Cover Screen for "The Christmas Game"!
 * Features sweeping Northern Lights, Santa's sleigh gliding across the moonlit sky,
 * Santa's glowing timber Lodge with rising chimney smoke, the shimmering Village Tree,
 * Dasher & Rudolph, Santa, our little Elf hero, and drifting multi-depth snowfall.
 */
export class CoverScene {
  private time = 0;
  private flakes: CoverFlake[] = [];
  private sparkles: CoverSparkle[] = [];
  private smokePuffs: Array<{ x: number; y: number; r: number; life: number; maxLife: number }> = [];
  private smokeTimer = 0;

  constructor() {
    for (let i = 0; i < 82; i++) {
      const layer = i % 3;
      this.flakes.push({
        x: Math.random() * NATIVE_W,
        y: Math.random() * NATIVE_H,
        r: layer === 2 ? 1.8 : layer === 1 ? 1.2 : 0.8,
        vy: layer === 2 ? 22 : layer === 1 ? 14 : 8,
        vx: -4 - layer * 2.5,
        phase: Math.random() * Math.PI * 2,
        alpha: layer === 2 ? 0.85 : layer === 1 ? 0.6 : 0.38,
      });
    }

    const cols = ['#ffe585', '#ffffff', '#9beeff', '#ffd0e0'];
    for (let i = 0; i < 24; i++) {
      this.sparkles.push({
        x: 30 + Math.random() * (NATIVE_W - 60),
        y: 165 + Math.random() * 88,
        vy: 5 + Math.random() * 6,
        phase: Math.random() * Math.PI * 2,
        color: cols[i % cols.length],
      });
    }
  }

  public update(dt: number, reducedEffects: boolean): void {
    this.time += dt;

    // Gentle cozy chimney smoke rising from Santa's Lodge
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.42;
      this.smokePuffs.push({
        x: 112 + (Math.random() - 0.5) * 3,
        y: 136,
        r: 2.6,
        life: 3.4,
        maxLife: 3.4,
      });
    }
    for (let i = this.smokePuffs.length - 1; i >= 0; i--) {
      const p = this.smokePuffs[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.smokePuffs.splice(i, 1);
        continue;
      }
      p.y -= 9.5 * dt;
      p.x += (4.5 + Math.sin(this.time * 1.8 + i) * 2.5) * dt;
      p.r += 2.2 * dt;
    }

    if (reducedEffects) return;

    for (const f of this.flakes) {
      f.y += f.vy * dt;
      f.x += (f.vx + Math.sin(this.time * 1.5 + f.phase) * 5.5) * dt;
      if (f.y > NATIVE_H + 4) {
        f.y = -4;
        f.x = Math.random() * (NATIVE_W + 30);
      }
      if (f.x < -6) f.x = NATIVE_W + 4;
    }

    for (const s of this.sparkles) {
      s.y -= s.vy * dt;
      if (s.y < 142) {
        s.y = 248 + Math.random() * 14;
        s.x = 30 + Math.random() * (NATIVE_W - 60);
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    treeDesign: TreeDesign,
    reducedEffects: boolean,
    lighting?: LightingEngine
  ): void {
    // 1. Rich Midnight Celestial Winter Sky
    const sky = ctx.createLinearGradient(0, 0, 0, NATIVE_H);
    sky.addColorStop(0, '#04091c');
    sky.addColorStop(0.38, '#0e1f4a');
    sky.addColorStop(0.72, '#1f3f75');
    sky.addColorStop(1, '#31578c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);

    // 2. Twinkling Starfield + Occasional Gentle Shooting Star!
    for (let i = 0; i < 72; i++) {
      const sx = (i * 43 + 17) % NATIVE_W;
      const sy = (i * 23 + 7) % 138;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(this.time * (1.2 + (i % 4) * 0.45) + i * 1.7));
      ctx.globalAlpha = tw;
      ctx.fillStyle = i % 6 === 0 ? '#ffe7a6' : i % 9 === 0 ? '#a8e8ff' : '#ffffff';
      const sz = i % 11 === 0 ? 1.8 : 1.1;
      ctx.fillRect(sx, sy, sz, sz);
    }
    ctx.globalAlpha = 1;

    // Periodic magical shooting star across upper right sky
    if (!reducedEffects) {
      const shootCycle = this.time % 8.5;
      if (shootCycle < 1.1) {
        const sf = shootCycle / 1.1;
        const stx = 310 + sf * 130;
        const sty = 18 + sf * 38;
        ctx.save();
        ctx.globalAlpha = Math.sin(sf * Math.PI) * 0.9;
        ctx.strokeStyle = '#fff6cf';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(stx, sty);
        ctx.lineTo(stx - 22, sty - 6.5);
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(stx, sty, 1.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 3. Sweeping Emerald, Aqua & Violet Northern Lights (Aurora Borealis!)
    if (!reducedEffects) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let x = 0; x < NATIVE_W; x += 4) {
        const wave1 = Math.sin(x * 0.013 + this.time * 0.65) * 14 + Math.cos(x * 0.024 - this.time * 0.4) * 6;
        const ay = 26 + wave1;
        const ag = ctx.createLinearGradient(0, ay, 0, ay + 58);
        ag.addColorStop(0, 'rgba(72, 245, 195, 0)');
        ag.addColorStop(0.38, 'rgba(72, 245, 195, 0.28)');
        ag.addColorStop(0.7, 'rgba(116, 196, 255, 0.22)');
        ag.addColorStop(1, 'rgba(182, 120, 255, 0)');
        ctx.fillStyle = ag;
        ctx.fillRect(x, ay, 4, 58);
      }
      ctx.restore();
    }

    // 4. Luminous Full Winter Moon (upper-left sky framing the title!)
    const moonX = 78;
    const moonY = 54;
    if (!reducedEffects) {
      drawGlow(ctx, moonX, moonY, 56, '#bfe4ff', 0.28);
    }
    ctx.fillStyle = '#fffbe3';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(215, 228, 248, 0.35)';
    ctx.beginPath();
    ctx.arc(moonX - 4, moonY - 3, 4.5, 0, Math.PI * 2);
    ctx.arc(moonX + 5, moonY + 4, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // 5. Santa's Magical Sleigh + Dasher & Rudolph Gliding Across the Aurora Sky!
    this.drawSkySleigh(ctx, reducedEffects, lighting);

    // 6. Distant Majestic Snow-Capped Alpine Mountain Silhouettes
    ctx.fillStyle = '#142852';
    ctx.beginPath();
    ctx.moveTo(0, NATIVE_H);
    ctx.lineTo(0, 184);
    ctx.lineTo(66, 128);
    ctx.lineTo(138, 170);
    ctx.lineTo(222, 118);
    ctx.lineTo(312, 166);
    ctx.lineTo(394, 124);
    ctx.lineTo(480, 168);
    ctx.lineTo(480, NATIVE_H);
    ctx.fill();

    // Soft moonlit snow crests along distant mountain ridges
    ctx.fillStyle = 'rgba(205, 232, 255, 0.22)';
    const peaks = [
      [66, 128, 22],
      [222, 118, 28],
      [394, 124, 24],
    ];
    for (const [px, py, pw] of peaks) {
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px - pw * 0.45, py + pw * 0.55);
      ctx.lineTo(px + pw * 0.5, py + pw * 0.48);
      ctx.closePath();
      ctx.fill();
    }

    // 7. Midground Snow Hills + Tiny Distant Twinkling Village Cottages
    ctx.fillStyle = '#1b3563';
    ctx.beginPath();
    ctx.moveTo(0, NATIVE_H);
    ctx.quadraticCurveTo(120, 174, 245, 198);
    ctx.quadraticCurveTo(368, 172, NATIVE_W, 194);
    ctx.lineTo(NATIVE_W, NATIVE_H);
    ctx.fill();

    // Distant pine silhouettes & cozy tiny cottages nestled in the valley
    drawPineTree(ctx, 182, 212, 22, 34, this.time, false);
    drawPineTree(ctx, 294, 212, 24, 36, this.time, false);
    drawVillageHouse(ctx, 198, 216, 0, this.time, reducedEffects, lighting);
    drawVillageHouse(ctx, 252, 216, 2, this.time, reducedEffects, lighting);

    // 8. Sculpted Foreground Snow Hills & Winding Warm Village Square
    const groundY = 236;
    const hillG = ctx.createLinearGradient(0, groundY - 22, 0, NATIVE_H);
    hillG.addColorStop(0, '#eef7ff');
    hillG.addColorStop(0.42, '#c8e2fa');
    hillG.addColorStop(1, '#5d83b5');
    ctx.fillStyle = hillG;
    ctx.beginPath();
    ctx.moveTo(0, groundY - 8);
    ctx.quadraticCurveTo(118, groundY - 18, 240, groundY - 4);
    ctx.quadraticCurveTo(364, groundY - 18, NATIVE_W, groundY - 8);
    ctx.lineTo(NATIVE_W, NATIVE_H);
    ctx.lineTo(0, NATIVE_H);
    ctx.fill();

    // Soft snow highlight crest
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, groundY - 8);
    ctx.quadraticCurveTo(118, groundY - 18, 240, groundY - 4);
    ctx.quadraticCurveTo(364, groundY - 18, NATIVE_W, groundY - 8);
    ctx.stroke();

    // 9. Chimney Smoke behind Santa's Lodge
    for (const p of this.smokePuffs) {
      const a = Math.max(0, (p.life / p.maxLife) * 0.38);
      ctx.fillStyle = `rgba(225, 240, 255, ${a})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // 10. Framing Pine Trees on Far Left & Far Right
    drawPineTree(ctx, 18, groundY - 6, 36, 56, this.time, true);
    drawPineTree(ctx, 152, groundY - 8, 26, 42, this.time, true);
    drawPineTree(ctx, 344, groundY - 8, 28, 44, this.time, true);
    drawPineTree(ctx, 462, groundY - 6, 38, 58, this.time, true);

    // 11. LEFT HERO PIECE: Santa's Grand Cozy Timber Lodge!
    this.drawCoverLodge(ctx, 32, groundY - 9, lighting);

    // 12. RIGHT HERO PIECE: Giant Shimmering Village Christmas Tree + Pile of Presents!
    drawVillageChristmasTree(ctx, 404, groundY - 8, this.time, treeDesign, reducedEffects, lighting);

    // 13. Warm Vintage Lampposts & Overhead Festival Fairy Lights
    drawLampPost(ctx, 166, groundY - 6, this.time, reducedEffects, lighting);
    drawLampPost(ctx, 326, groundY - 6, this.time, reducedEffects, lighting);
    drawPixelStringLights(ctx, 166, groundY - 40, 326, groundY - 40, this.time, 7);

    // 14. JOYFUL LIVING FOREGROUND CAST!
    const atlas = getSpriteAtlas();

    // Cheerful Snowman near left lamppost
    ctx.drawImage(atlas.snowman, 178, groundY - 23, 18, 20);

    // Jolly Santa Claus smiling & occasionally waving warmly near his Lodge!
    const santaWave = Math.floor(this.time * 0.55) % 6 === 2 ? 1 : Math.floor(this.time * 1.4) % 9 === 7 ? 2 : 0;
    ctx.fillStyle = 'rgba(10, 18, 38, 0.34)';
    ctx.beginPath();
    ctx.ellipse(134, groundY - 4, 11, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(atlas.santa[santaWave], 118, groundY - 37, 32, 34);

    // Our Adorable Protagonist Elf cheering happily near center-front with wrapped Christmas gifts!
    const elfHappy = Math.floor(this.time * 0.9) % 5 === 2;
    const elfHop = elfHappy ? Math.abs(Math.sin(this.time * 9)) * 3.5 : 0;
    const elfSpr = elfHappy ? atlas.elfRight.celebrate : atlas.elfRight.idle[Math.floor(this.time * 2.2) % 4];
    ctx.fillStyle = 'rgba(10, 18, 38, 0.35)';
    ctx.beginPath();
    ctx.ellipse(240, groundY + 1, 7.5, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(elfSpr, 229, groundY - 25 - elfHop, 22, 26);

    // Brightly wrapped Christmas presents beside the Elf & under the giant tree!
    ctx.drawImage(atlas.gifts.large, 208, groundY - 12, 15, 14);
    ctx.drawImage(atlas.gifts.small[0], 222, groundY - 9, 12, 11);
    ctx.drawImage(atlas.gifts.golden, 255, groundY - 12, 15, 14);
    ctx.drawImage(atlas.gifts.small[2], 269, groundY - 9, 12, 11);
    ctx.drawImage(atlas.gifts.large, 384, groundY - 14, 15, 14);
    ctx.drawImage(atlas.gifts.golden, 412, groundY - 14, 15, 14);
    ctx.drawImage(atlas.gifts.small[1], 399, groundY - 11, 12, 11);

    // Expressive Dasher & Rudolph relaxing happily near the right Christmas Tree!
    const deerCyc = Math.floor(this.time * 1.8) % 8;
    const rudyFrame = deerCyc === 2 ? 1 : deerCyc === 5 ? 2 : deerCyc === 7 ? 3 : 0;
    ctx.fillStyle = 'rgba(10, 18, 38, 0.3)';
    ctx.beginPath();
    ctx.ellipse(358, groundY - 4, 12, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(atlas.reindeerRudolph[rudyFrame], 344, groundY - 27, 28, 24);
    if (lighting) {
      lighting.addLight({ x: 369, y: groundY - 19, radius: 24, color: '#ff384c', intensity: 0.65, flicker: 2.8 });
      lighting.addLight({ x: 240, y: groundY - 12, radius: 52, color: '#ffe08a', intensity: 0.42 });
      lighting.addLight({ x: moonX, y: moonY, radius: 88, color: '#bfe4ff', intensity: 0.35 });
    }

    // 15. Rising Golden Magic Sparkles & Multi-Depth Snowfall!
    if (!reducedEffects) {
      for (const s of this.sparkles) {
        const a = 0.35 + 0.55 * Math.abs(Math.sin(this.time * 2.8 + s.phase));
        ctx.globalAlpha = a;
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x + Math.sin(this.time * 1.8 + s.phase) * 4, s.y, 1.8, 1.8);
      }
      ctx.globalAlpha = 1;

      for (const f of this.flakes) {
        ctx.globalAlpha = f.alpha;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  private drawSkySleigh(ctx: CanvasRenderingContext2D, reduced: boolean, lighting?: LightingEngine): void {
    // Graceful continuous arc across the high aurora sky with pixel-art Sleigh + 2 galloping Reindeer!
    const cycle = (this.time * 0.044) % 1;
    const sx = -135 + cycle * (NATIVE_W + 250);
    const sy = 88 - Math.sin(cycle * Math.PI) * 24;
    // Gentle natural flight pitch following the parabolic arc!
    const pitch = -Math.cos(cycle * Math.PI) * 0.09;

    const atlas = getSpriteAtlas();
    const sleighW = 46;
    const sleighH = 28;
    const deerW = 28;
    const deerH = 21;

    // Delicate golden & ice-blue stardust wake streaming behind Santa's sleigh runners!
    if (!reduced) {
      for (let i = 0; i < 24; i++) {
        const px = sx - 6 - i * 5.2;
        const py = sy + sleighH * 0.65 + Math.sin(this.time * 4.5 + i * 0.55) * (2 + i * 0.12);
        ctx.globalAlpha = Math.max(0, 0.78 - i * 0.032);
        ctx.fillStyle = i % 3 === 0 ? '#ffe885' : i % 3 === 1 ? '#ffffff' : '#9beeff';
        const sz = i % 4 === 0 ? 2.1 : 1.4;
        ctx.fillRect(px, py, sz, sz);
      }
      ctx.globalAlpha = 1;
    }

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(pitch);

    const deer1X = sleighW + 8;
    const deer2X = sleighW + 36;
    const deer1Y = 3 + Math.sin(this.time * 7.5) * 1.4;
    const deer2Y = 1 + Math.sin(this.time * 7.5 + 1.6) * 1.4;

    // Crisp taut golden leather reins connecting Santa's hand -> Dasher -> Rudolph!
    ctx.strokeStyle = 'rgba(255, 224, 125, 0.85)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(sleighW * 0.72, sleighH * 0.43);
    ctx.quadraticCurveTo(sleighW + 4, sleighH * 0.52, deer1X + deerW * 0.76, deer1Y + deerH * 0.42);
    ctx.moveTo(deer1X + deerW * 0.45, deer1Y + deerH * 0.48);
    ctx.quadraticCurveTo(deer1X + deerW + 2, deer1Y + deerH * 0.52, deer2X + deerW * 0.76, deer2Y + deerH * 0.42);
    ctx.stroke();

    // Ornate pixel-art Santa's Sleigh (2-frame gentle Santa wave!)
    const sleighFrame = Math.floor(this.time * 1.4) % 2;
    ctx.drawImage(atlas.flyingSleigh[sleighFrame], 0, 0, sleighW, sleighH);

    // 4-frame anatomical galloping Dasher & Rudolph (staggered stride phases!)
    const f1 = Math.floor(this.time * 8.5) % 4;
    const f2 = Math.floor(this.time * 8.5 + 2) % 4;
    ctx.drawImage(atlas.flyingReindeer[f1], deer1X, deer1Y, deerW, deerH);
    ctx.drawImage(atlas.flyingRudolph[f2], deer2X, deer2Y, deerW, deerH);

    // Radiant crimson halo right on Rudolph's nose!
    const noseX = deer2X + deerW * 0.89;
    const noseY = deer2Y + deerH * 0.35;
    if (!reduced) {
      drawGlow(ctx, noseX, noseY, 13, '#ff334b', 0.6);
      drawGlow(ctx, sleighW * 0.85, sleighH * 0.41, 14, '#ffe585', 0.45);
    }
    ctx.restore();

    if (lighting && sx > -80 && sx < NATIVE_W + 40) {
      lighting.addLight({ x: sx + deer2X + 24, y: sy + 8, radius: 34, color: '#ff4258', intensity: 0.55 });
      lighting.addLight({ x: sx + sleighW * 0.85, y: sy + 12, radius: 36, color: '#ffdc78', intensity: 0.45 });
    }
  }

  private drawCoverLodge(ctx: CanvasRenderingContext2D, x: number, baseY: number, lighting?: LightingEngine): void {
    const w = 104;
    const h = 58;
    // Stone chimney
    ctx.fillStyle = '#615463';
    ctx.fillRect(x + w - 28, baseY - h - 30, 14, 34);
    ctx.fillStyle = '#f5faff';
    ctx.fillRect(x + w - 30, baseY - h - 32, 18, 3);

    // Rich cedar log cabin walls
    const wall = ctx.createLinearGradient(0, baseY - h, 0, baseY);
    wall.addColorStop(0, '#784122');
    wall.addColorStop(1, '#4f2713');
    ctx.fillStyle = wall;
    ctx.fillRect(x, baseY - h, w, h);
    ctx.fillStyle = 'rgba(22, 10, 6, 0.34)';
    for (let ly = baseY - h + 7; ly < baseY; ly += 7) {
      ctx.fillRect(x, ly, w, 1.2);
    }

    // Steep snowy pitched roof
    ctx.fillStyle = '#5c1f29';
    ctx.beginPath();
    ctx.moveTo(x - 10, baseY - h + 3);
    ctx.lineTo(x + w / 2, baseY - h - 30);
    ctx.lineTo(x + w + 10, baseY - h + 3);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f5faff';
    ctx.beginPath();
    ctx.moveTo(x - 10, baseY - h + 1);
    ctx.lineTo(x + w / 2, baseY - h - 31);
    ctx.lineTo(x + w + 10, baseY - h + 1);
    ctx.lineTo(x + w + 6, baseY - h + 7);
    ctx.lineTo(x + w / 2, baseY - h - 23);
    ctx.lineTo(x - 6, baseY - h + 7);
    ctx.closePath();
    ctx.fill();

    // Warm golden glowing Lodge windows!
    for (const wx of [x + 12, x + w - 34]) {
      ctx.fillStyle = '#29140c';
      ctx.fillRect(wx - 2, baseY - 36, 24, 19);
      const wg = ctx.createLinearGradient(0, baseY - 34, 0, baseY - 19);
      wg.addColorStop(0, '#fff7c4');
      wg.addColorStop(1, '#ffb84d');
      ctx.fillStyle = wg;
      ctx.fillRect(wx, baseY - 34, 20, 15);
      ctx.fillStyle = '#8c1d2b';
      ctx.fillRect(wx, baseY - 34, 3, 7);
      ctx.fillRect(wx + 17, baseY - 34, 3, 7);
      ctx.fillStyle = '#2e160d';
      ctx.fillRect(wx + 9.2, baseY - 34, 1.6, 15);
      ctx.fillRect(wx, baseY - 27, 20, 1.6);
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(wx - 2.5, baseY - 18, 25, 2.2);

      if (lighting) {
        lighting.addLight({ x: wx + 10, y: baseY - 26, radius: 66, color: '#ffd36b', intensity: 0.8, flicker: wx * 0.04 });
      }
    }

    // Welcoming crimson Lodge door + evergreen wreath
    ctx.fillStyle = '#38190d';
    ctx.fillRect(x + 41, baseY - 32, 22, 32);
    ctx.fillStyle = '#992030';
    ctx.fillRect(x + 43, baseY - 30, 18, 30);
    ctx.fillStyle = '#1f8050';
    ctx.beginPath();
    ctx.arc(x + 52, baseY - 19, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#992030';
    ctx.beginPath();
    ctx.arc(x + 52, baseY - 19, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd966';
    ctx.fillRect(x + 50.8, baseY - 23.8, 2.5, 1.8);

    drawPixelStringLights(ctx, x - 8, baseY - h + 4, x + w + 8, baseY - h + 4, this.time, 4);
  }
}
