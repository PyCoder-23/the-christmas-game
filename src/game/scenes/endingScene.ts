import { drawLampPost, drawPineTree } from '../../art/backgrounds';
import { LightingEngine } from '../../art/lighting';
import { drawGlow, drawPixelStringLights, drawPixelText } from '../../art/pixelCanvas';
import { getSpriteAtlas } from '../../art/sprites';
import { NATIVE_H, NATIVE_W } from '../../engine/constants';
import { formatTime, SaveManager } from '../../engine/save';
import { getTotalGameGiftCount, getTotalGameStarCount } from '../levels';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function easeOutCubic(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

export class EndingScene {
  private time = 0;

  public enter(): void {
    this.time = 0;
  }

  public update(dt: number): void {
    this.time += dt;
  }

  public get showEpilogueCard(): boolean {
    return this.time >= 23.6;
  }

  public render(ctx: CanvasRenderingContext2D, save: SaveManager, lighting?: LightingEngine): void {
    const reduced = save.data.settings.reducedEffects;

    if (this.time < 5.2) {
      this.renderAct1MapleLane(ctx, this.time, reduced, lighting);
      this.drawActFade(ctx, this.time, 0, 5.2);
      this.drawCinemaBars(ctx, 1, 'Late on Christmas Eve, quiet snow blankets a peaceful little street...');
    } else if (this.time < 11.8) {
      this.renderAct2UnderTheTree(ctx, this.time - 5.2, reduced, lighting);
      this.drawActFade(ctx, this.time, 5.2, 11.8);
      const t2 = this.time - 5.2;
      const line =
        t2 < 4.1
          ? 'One by one, every present finds its place beneath the glowing tree...'
          : 'A quick nibble of a cookie, a sprinkle of magic, and back into the snowy night!';
      this.drawCinemaBars(ctx, 1, line);
    } else if (this.time < 17.6) {
      this.renderAct3AuroraSleigh(ctx, this.time - 11.8, reduced, lighting);
      this.drawActFade(ctx, this.time, 11.8, 17.6);
      const t3 = this.time - 11.8;
      const line =
        t3 < 3.4
          ? "Across the moonlit valley, Santa's sleigh glides homeward under the Northern Lights..."
          : 'And slowly, the midnight sky warms into Christmas morning...';
      this.drawCinemaBars(ctx, 1, line);
    } else {
      const mt = this.time - 17.6;
      this.renderAct4ChristmasMorning(ctx, mt, reduced, lighting);

      // Warm golden sunrise transition bloom
      if (mt < 1.0) {
        const a = Math.max(0, 1 - mt / 1.0);
        ctx.fillStyle = `rgba(255, 242, 208, ${a * 0.9})`;
        ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
      }

      // Gently open cinema bars as the keepsake finale card appears
      const barAmt = this.showEpilogueCard ? Math.max(0, 1 - (this.time - 23.6) * 1.4) : 1;
      const line =
        mt < 2.2
          ? 'Golden morning sunlight pours through the frosted window...'
          : 'And a kind little boy wakes up to the best surprise of the whole year!';
      this.drawCinemaBars(ctx, barAmt, this.showEpilogueCard ? '' : line);
    }
  }

  private drawActFade(ctx: CanvasRenderingContext2D, t: number, start: number, end: number): void {
    const inA = Math.max(0, 1 - (t - start) / 0.65);
    const outA = Math.max(0, 1 - (end - t) / 0.65);
    const alpha = Math.max(inA, outA);
    if (alpha > 0.01) {
      ctx.fillStyle = `rgba(5, 9, 22, ${alpha})`;
      ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
    }
  }

  private drawCinemaBars(ctx: CanvasRenderingContext2D, amount: number, subtitle: string): void {
    if (amount > 0.01) {
      const barH = 15 * amount;
      ctx.fillStyle = 'rgba(5, 8, 18, 0.92)';
      ctx.fillRect(0, 0, NATIVE_W, barH);
      ctx.fillRect(0, NATIVE_H - barH - 6 * amount, NATIVE_W, barH + 6 * amount);
      ctx.fillStyle = 'rgba(230, 190, 106, 0.25)';
      ctx.fillRect(0, barH, NATIVE_W, 0.7);
      ctx.fillRect(0, NATIVE_H - barH - 6 * amount, NATIVE_W, 0.7);
    }
    if (subtitle) {
      drawPixelText(ctx, subtitle, NATIVE_W / 2, NATIVE_H - 10.5, '#fff5d9', 'center', 6.2);
    }
  }

  // =========================================================================
  // ACT 1: Moonlit Maple Lane — Smooth camera pan to the little boy's cottage
  // =========================================================================
  private renderAct1MapleLane(
    ctx: CanvasRenderingContext2D,
    t: number,
    reduced: boolean,
    lighting?: LightingEngine
  ): void {
    const atlas = getSpriteAtlas();
    const pan = easeOutCubic(Math.min(1, t / 3.4)) * 58;

    // Deep starry winter night sky
    const sky = ctx.createLinearGradient(0, 0, 0, NATIVE_H);
    sky.addColorStop(0, '#050b1f');
    sky.addColorStop(0.5, '#122754');
    sky.addColorStop(1, '#2a4a7d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);

    // Subtle distant aurora whisper high above the human town
    if (!reduced) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.22;
      for (let x = 0; x < NATIVE_W; x += 6) {
        const y = 26 + Math.sin(x * 0.016 + this.time * 0.7) * 8;
        const g = ctx.createLinearGradient(0, y, 0, y + 32);
        g.addColorStop(0, 'rgba(92,240,196,0)');
        g.addColorStop(0.5, 'rgba(92,240,196,0.45)');
        g.addColorStop(1, 'rgba(166,130,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, 6, 32);
      }
      ctx.restore();
    }

    // Luminous full winter moon + drifting soft night clouds
    const moonX = 96 - pan * 0.14;
    ctx.fillStyle = '#fffbe3';
    ctx.beginPath();
    ctx.arc(moonX, 50, 17, 0, Math.PI * 2);
    ctx.fill();
    if (!reduced) drawGlow(ctx, moonX, 50, 48, '#bfe4ff', 0.26);

    for (let i = 0; i < 55; i++) {
      ctx.globalAlpha = 0.35 + 0.55 * Math.sin(this.time * 2.2 + i * 1.3);
      ctx.fillStyle = i % 5 === 0 ? '#ffe8a8' : '#ffffff';
      ctx.fillRect((i * 41 + 13) % NATIVE_W, 16 + ((i * 19) % 108), 1.3, 1.3);
    }
    ctx.globalAlpha = 1;

    // Distant snowy rolling hill silhouette & cozy neighbor rooflines
    ctx.fillStyle = '#183059';
    ctx.beginPath();
    ctx.moveTo(0, 196);
    for (let x = 0; x <= NATIVE_W; x += 40) {
      ctx.lineTo(x, 178 + Math.sin((x + pan * 0.3) * 0.018) * 10);
    }
    ctx.lineTo(NATIVE_W, NATIVE_H);
    ctx.lineTo(0, NATIVE_H);
    ctx.fill();

    const floorY = 214;
    // Cozy neighboring house on the far left (panning gently out of center)
    const nX = 48 - pan * 0.85;
    ctx.fillStyle = '#334d75';
    ctx.fillRect(nX, floorY - 58, 76, 58);
    ctx.fillStyle = '#20304f';
    ctx.beginPath();
    ctx.moveTo(nX - 8, floorY - 58);
    ctx.lineTo(nX + 38, floorY - 82);
    ctx.lineTo(nX + 84, floorY - 58);
    ctx.fill();
    ctx.fillStyle = '#e8f5ff';
    ctx.fillRect(nX - 7, floorY - 59, 90, 3);
    ctx.fillStyle = '#ffdf85';
    ctx.fillRect(nX + 16, floorY - 40, 16, 14);
    ctx.fillRect(nX + 46, floorY - 40, 16, 14);

    // Snow-laden pine trees framing the lane
    drawPineTree(ctx, 152 - pan, floorY, 36, 56, this.time, true);
    drawPineTree(ctx, 434 - pan, floorY, 44, 68, this.time, true);
    drawPineTree(ctx, 488 - pan, floorY, 36, 54, this.time, false);

    // Vintage glowing streetlamp along Maple Lane
    drawLampPost(ctx, 186 - pan, floorY, this.time, reduced, lighting);

    // THE LITTLE BOY'S GRAND STORYBOOK CHRISTMAS COTTAGE!
    const hx = 228 - pan;
    const hw = 166;
    const hh = 92;
    // Brick chimney + curling chimney smoke
    ctx.fillStyle = '#692d2d';
    ctx.fillRect(hx + hw - 34, floorY - hh - 36, 18, 38);
    ctx.fillStyle = '#f2f9ff';
    ctx.fillRect(hx + hw - 36, floorY - hh - 38, 22, 3.5);
    for (let s = 0; s < 5; s++) {
      const st = (this.time * 0.55 + s * 0.2) % 1;
      ctx.globalAlpha = (1 - st) * 0.35;
      ctx.fillStyle = '#d6e9ff';
      ctx.beginPath();
      ctx.arc(hx + hw - 24 + Math.sin(st * 5 + s) * 6 + st * 14, floorY - hh - 40 - st * 30, 3 + st * 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Warm storybook clapboard walls
    const wallG = ctx.createLinearGradient(0, floorY - hh, 0, floorY);
    wallG.addColorStop(0, '#a84742');
    wallG.addColorStop(1, '#782d2b');
    ctx.fillStyle = wallG;
    ctx.fillRect(hx, floorY - hh, hw, hh);
    ctx.fillStyle = 'rgba(255, 220, 195, 0.1)';
    for (let ly = floorY - hh + 8; ly < floorY; ly += 8) {
      ctx.fillRect(hx, ly, hw, 1);
    }

    // Snow-laden pitched roof + glowing upstairs attic gable window!
    ctx.fillStyle = '#242e47';
    ctx.beginPath();
    ctx.moveTo(hx - 14, floorY - hh + 3);
    ctx.lineTo(hx + hw / 2, floorY - hh - 40);
    ctx.lineTo(hx + hw + 14, floorY - hh + 3);
    ctx.fill();
    ctx.fillStyle = '#f5faff';
    ctx.beginPath();
    ctx.moveTo(hx - 14, floorY - hh + 1);
    ctx.lineTo(hx + hw / 2, floorY - hh - 41);
    ctx.lineTo(hx + hw + 14, floorY - hh + 1);
    ctx.lineTo(hx + hw + 8, floorY - hh + 8);
    ctx.lineTo(hx + hw / 2, floorY - hh - 31);
    ctx.lineTo(hx - 8, floorY - hh + 8);
    ctx.fill();
    // Cozy sleeping boy's upstairs gable window (dim warm nightlight!)
    ctx.fillStyle = '#2a1a16';
    ctx.fillRect(hx + hw / 2 - 11, floorY - hh - 20, 22, 16);
    ctx.fillStyle = '#b58d5e';
    ctx.fillRect(hx + hw / 2 - 9.5, floorY - hh - 18.5, 19, 13);
    ctx.fillStyle = '#2a1a16';
    ctx.fillRect(hx + hw / 2 - 0.8, floorY - hh - 18.5, 1.6, 13);

    // Front Porch, Wreath Door & Warm Porch Lantern
    ctx.fillStyle = '#472214';
    ctx.fillRect(hx + 18, floorY - 40, 26, 40);
    ctx.fillStyle = '#6b3220';
    ctx.fillRect(hx + 20, floorY - 38, 22, 38);
    ctx.fillStyle = '#1f8050';
    ctx.beginPath();
    ctx.arc(hx + 31, floorY - 24, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b3220';
    ctx.beginPath();
    ctx.arc(hx + 31, floorY - 24, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff4255';
    ctx.fillRect(hx + 29, floorY - 30, 4, 2.2);

    // Grand Glowing Bay Window showing the twinkling Christmas Tree inside!
    const wx = hx + 62;
    const wy = floorY - 58;
    ctx.fillStyle = '#291812';
    ctx.fillRect(wx - 2.5, wy - 2.5, 86, 44);
    const wg = ctx.createLinearGradient(0, wy, 0, wy + 39);
    wg.addColorStop(0, '#fff7c8');
    wg.addColorStop(1, '#ffbc52');
    ctx.fillStyle = wg;
    ctx.fillRect(wx, wy, 81, 39);
    // Christmas tree inside window
    ctx.fillStyle = '#145c3e';
    ctx.beginPath();
    ctx.moveTo(wx + 48, wy + 5);
    ctx.lineTo(wx + 31, wy + 39);
    ctx.lineTo(wx + 65, wy + 39);
    ctx.fill();
    const tCols = ['#ff4d5c', '#fff099', '#7ce6ff'];
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = tCols[i % tCols.length];
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(this.time * 4 + i);
      ctx.fillRect(wx + 40 + (i % 3) * 7, wy + 13 + i * 3.8, 2.2, 2.2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff9c4';
    ctx.fillRect(wx + 46, wy + 3, 4, 4);
    ctx.fillStyle = '#3b2014';
    ctx.fillRect(wx + 40, wy, 2.2, 39);
    ctx.fillRect(wx, wy + 19, 81, 2.2);
    ctx.fillStyle = '#f5faff';
    ctx.fillRect(wx - 4, wy + 40, 89, 3);

    drawPixelStringLights(ctx, hx - 10, floorY - hh + 4, hx + hw + 10, floorY - hh + 4, this.time, 4);

    // Snow-blanketed garden & warm window light spilled across the snow!
    const groundG = ctx.createLinearGradient(0, floorY, 0, NATIVE_H);
    groundG.addColorStop(0, '#f0f7ff');
    groundG.addColorStop(0.5, '#c4ddf5');
    groundG.addColorStop(1, '#5d7ca6');
    ctx.fillStyle = groundG;
    ctx.fillRect(0, floorY, NATIVE_W, NATIVE_H - floorY);

    ctx.fillStyle = 'rgba(255, 218, 128, 0.28)';
    ctx.beginPath();
    ctx.moveTo(wx, floorY);
    ctx.lineTo(wx + 81, floorY);
    ctx.lineTo(wx + 96, floorY + 26);
    ctx.lineTo(wx - 14, floorY + 26);
    ctx.closePath();
    ctx.fill();

    // Cute white picket fence & snowy mailbox
    ctx.fillStyle = '#e2effc';
    for (let fx = hx - 32; fx < hx + 14; fx += 8) {
      ctx.fillRect(fx, floorY - 12, 3, 12);
    }
    ctx.fillRect(hx - 32, floorY - 9, 46, 2);

    // Our Elf tiptoes cheerfully up Maple Lane leaving tiny golden stardust behind!
    const elfStart = 128 - pan;
    const elfGoal = hx + 20;
    const walkFrac = Math.min(1, t / 3.9);
    const elfX = lerp(elfStart, elfGoal, walkFrac);
    const walking = walkFrac < 0.99;
    const spr = walking
      ? atlas.elfRight.walk[Math.floor(this.time * 8) % 6]
      : t > 4.4
        ? atlas.elfRight.celebrate
        : atlas.elfRight.idle[0];

    // Golden sparkle footprints behind Elf
    if (!reduced) {
      for (let i = 0; i < 6; i++) {
        const px = elfX - 8 - i * 11;
        if (px < elfStart) continue;
        ctx.globalAlpha = Math.max(0, 0.7 - i * 0.11);
        ctx.fillStyle = '#ffe585';
        ctx.fillRect(px, floorY - 2 - Math.sin(this.time * 4 + i) * 2, 2, 2);
      }
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = 'rgba(10, 18, 38, 0.34)';
    ctx.beginPath();
    ctx.ellipse(elfX + 10, floorY, 7, 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(spr, elfX, floorY - 24, 20, 24);

    if (lighting) {
      lighting.addLight({ x: wx + 40, y: wy + 19, radius: 132, color: '#ffd36b', intensity: 0.92, flicker: 1.5 });
      lighting.addLight({ x: hx + 31, y: floorY - 24, radius: 58, color: '#ffcf6b', intensity: 0.68 });
      lighting.addLight({ x: moonX, y: 50, radius: 82, color: '#bfe4ff', intensity: 0.38 });
    }
    if (!reduced) this.drawGentleSnow(ctx, 48);
  }

  // =========================================================================
  // ACT 2: Inside the Warm Candlelit Living Room — Placing Gifts & Cookie Nibble!
  // =========================================================================
  private renderAct2UnderTheTree(
    ctx: CanvasRenderingContext2D,
    t: number,
    reduced: boolean,
    lighting?: LightingEngine
  ): void {
    const atlas = getSpriteAtlas();
    const floorY = 212;
    const cookieBitten = t >= 4.45;
    this.drawLivingRoomBase(ctx, false, floorY, cookieBitten, reduced, lighting);

    // Presents appear one by one beneath the tree with golden shimmer bursts!
    const giftsVisible = t < 1.1 ? 0 : Math.min(8, Math.floor((t - 1.1) * 2.9) + 1);
    this.drawGiftsUnderTree(ctx, 240, floorY, giftsVisible);

    // Elf choreography: walk in -> place presents -> nibble a cookie -> celebrate -> tiptoe out!
    let elfX = 70;
    let spr = atlas.elfRight.idle[0];
    if (t < 1.15) {
      elfX = lerp(42, 174, t / 1.15);
      spr = atlas.elfRight.walk[Math.floor(this.time * 8.5) % 6];
    } else if (t < 3.85) {
      elfX = 174 + Math.sin(t * 2.5) * 4;
      spr = Math.floor(t * 2.6) % 2 === 0 ? atlas.elfRight.idle[0] : atlas.elfRight.celebrate;
    } else if (t < 4.45) {
      // Trot playfully over to the cookie & milk table beside the fireplace!
      elfX = lerp(174, 294, (t - 3.85) / 0.6);
      spr = atlas.elfRight.walk[Math.floor(this.time * 9) % 6];
    } else if (t < 5.2) {
      // Happy nibble & joyful celebrate!
      elfX = 294;
      spr = atlas.elfLeft.celebrate;
      if (!reduced) {
        drawPixelText(ctx, 'Yum! ★', elfX + 11, floorY - 35 - (t - 4.45) * 8, '#ffe585', 'center', 5.5);
      }
    } else {
      // Slip quietly out with a swirl of golden Christmas stardust
      elfX = lerp(294, 435, (t - 5.2) / 1.4);
      spr = atlas.elfRight.walk[Math.floor(this.time * 9) % 6];
    }

    ctx.fillStyle = 'rgba(18, 10, 8, 0.34)';
    ctx.beginPath();
    ctx.ellipse(elfX + 11.5, floorY, 7.5, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(spr, elfX, floorY - 28, 23, 28);

    // Magical golden gift-placing sparkle swirls!
    if (!reduced && t >= 1.1 && t <= 4.1) {
      for (let i = 0; i < 10; i++) {
        const ang = this.time * 3.4 + i * 0.65;
        const sx = 240 + Math.cos(ang) * (24 + (i % 3) * 10);
        const sy = floorY - 14 - ((this.time * 24 + i * 7) % 36);
        ctx.fillStyle = i % 2 === 0 ? '#ffe585' : '#ffffff';
        ctx.fillRect(sx, sy, 2, 2);
      }
    }
  }

  // =========================================================================
  // ACT 3: Panoramic Aurora Borealis Sky — Santa's Sleigh & Dawn Sunrise!
  // =========================================================================
  private renderAct3AuroraSleigh(
    ctx: CanvasRenderingContext2D,
    t: number,
    reduced: boolean,
    lighting?: LightingEngine
  ): void {
    const dawn = Math.min(1, Math.max(0, (t - 2.3) / 3.3));
    const sky = ctx.createLinearGradient(0, 0, 0, NATIVE_H);
    if (dawn < 0.5) {
      sky.addColorStop(0, '#050b21');
      sky.addColorStop(0.5, '#152e63');
      sky.addColorStop(1, '#3a5d96');
    } else {
      sky.addColorStop(0, '#1a2f66');
      sky.addColorStop(0.48, '#736da8');
      sky.addColorStop(0.82, '#e89d7d');
      sky.addColorStop(1, '#ffdf9e');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);

    // Twinkling stars gently fading as Christmas dawn warms
    const starAlpha = Math.max(0.1, 1 - dawn * 0.85);
    for (let i = 0; i < 64; i++) {
      ctx.globalAlpha = starAlpha * (0.4 + 0.6 * Math.sin(this.time * 2.5 + i));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect((i * 37) % NATIVE_W, 14 + ((i * 19) % 130), 1.3, 1.3);
    }
    ctx.globalAlpha = 1;

    // Vibrant animated Aurora Borealis ribbons across the wide sky!
    if (!reduced) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0.12, 0.78 - dawn * 0.62);
      for (let x = 0; x < NATIVE_W; x += 4) {
        const y = 32 + Math.sin(x * 0.014 + this.time * 0.9) * 14 + Math.cos(x * 0.025 - this.time * 0.5) * 6;
        const g = ctx.createLinearGradient(0, y, 0, y + 54);
        g.addColorStop(0, 'rgba(85,245,185,0)');
        g.addColorStop(0.45, 'rgba(85,245,185,0.48)');
        g.addColorStop(0.75, 'rgba(145,190,255,0.34)');
        g.addColorStop(1, 'rgba(186,124,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, 4, 54);
      }
      ctx.restore();
    }

    // Giant Luminous Full Moon
    ctx.fillStyle = '#fffbe3';
    ctx.beginPath();
    ctx.arc(240, 88, 28, 0, Math.PI * 2);
    ctx.fill();
    if (!reduced) drawGlow(ctx, 240, 88, 68, '#ffe9a8', 0.3);

    // Layered Alpine Peaks & Sleepy Twinkling Valley Village Far Below!
    ctx.fillStyle = '#1b315e';
    ctx.beginPath();
    ctx.moveTo(0, NATIVE_H);
    ctx.lineTo(68, 174);
    ctx.lineTo(156, 206);
    ctx.lineTo(268, 158);
    ctx.lineTo(366, 204);
    ctx.lineTo(442, 168);
    ctx.lineTo(NATIVE_W, 192);
    ctx.lineTo(NATIVE_W, NATIVE_H);
    ctx.fill();

    ctx.fillStyle = '#101f40';
    ctx.beginPath();
    ctx.moveTo(0, NATIVE_H);
    ctx.lineTo(95, 212);
    ctx.lineTo(220, 224);
    ctx.lineTo(355, 210);
    ctx.lineTo(NATIVE_W, 222);
    ctx.lineTo(NATIVE_W, NATIVE_H);
    ctx.fill();

    // Warm golden valley village window lights twinkling down below
    for (let i = 0; i < 18; i++) {
      const vx = 58 + i * 21 + ((i * 7) % 9);
      const vy = 224 + ((i * 5) % 14);
      ctx.fillStyle = i % 3 === 0 ? '#ffe585' : '#ffb85c';
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(this.time * 3 + i);
      ctx.fillRect(vx, vy, 2.5, 2.2);
    }
    ctx.globalAlpha = 1;

    // HERO PIXEL-ART SANTA'S SLEIGH & 3-REINDEER GALLOPING TEAM SOARING ACROSS THE MOON!
    const atlas = getSpriteAtlas();
    const frac = Math.min(1, t / 5.5);
    const sx = lerp(-125, 445, frac);
    const sy = 104 - Math.sin(frac * Math.PI) * 34;
    const pitch = -Math.cos(frac * Math.PI) * 0.11;

    const sleighW = 56;
    const sleighH = 34;
    const deerW = 34;
    const deerH = 26;

    // Shimmering Golden & Cyan Stardust Ribbon Wake streaming off the golden runners!
    for (let i = 0; i < 36; i++) {
      const px = sx - 6 - i * 6.5;
      const py = sy + sleighH * 0.72 + Math.sin(this.time * 5 + i * 0.5) * (3 + i * 0.14);
      ctx.globalAlpha = Math.max(0, 0.9 - i * 0.024);
      ctx.fillStyle = i % 3 === 0 ? '#ffe885' : i % 3 === 1 ? '#ffffff' : '#8ceaff';
      const sz = i % 4 === 0 ? 2.6 : 1.7;
      ctx.fillRect(px, py, sz, sz);
    }
    ctx.globalAlpha = 1;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(pitch);

    const d1X = sleighW + 8;
    const d2X = sleighW + 40;
    const d3X = sleighW + 72;
    const d1Y = 5 + Math.sin(this.time * 8.5) * 1.8;
    const d2Y = 3 + Math.sin(this.time * 8.5 + 1.4) * 1.8;
    const d3Y = 1 + Math.sin(this.time * 8.5 + 2.8) * 1.8;

    // Sweeping golden harness reins connecting Santa's hands through all 3 galloping reindeer!
    ctx.strokeStyle = 'rgba(255, 224, 125, 0.88)';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(sleighW * 0.72, sleighH * 0.43);
    ctx.quadraticCurveTo(sleighW + 4, sleighH * 0.54, d1X + deerW * 0.78, d1Y + deerH * 0.42);
    ctx.moveTo(d1X + deerW * 0.45, d1Y + deerH * 0.48);
    ctx.quadraticCurveTo(d1X + deerW + 2, d1Y + deerH * 0.54, d2X + deerW * 0.78, d2Y + deerH * 0.42);
    ctx.moveTo(d2X + deerW * 0.45, d2Y + deerH * 0.48);
    ctx.quadraticCurveTo(d2X + deerW + 2, d2Y + deerH * 0.54, d3X + deerW * 0.78, d3Y + deerH * 0.42);
    ctx.stroke();

    // Ornate pixel-art Santa's Sleigh with waving Santa, gifts & brass prow lantern!
    const sleighFrame = Math.floor(this.time * 1.8) % 2;
    ctx.drawImage(atlas.flyingSleigh[sleighFrame], 0, 0, sleighW, sleighH);

    // 3-Reindeer Flying Team (Prancer, Dasher & Rudolph leading!) with staggered 4-frame gallop cycles!
    const f1 = Math.floor(this.time * 9.5) % 4;
    const f2 = Math.floor(this.time * 9.5 + 1) % 4;
    const f3 = Math.floor(this.time * 9.5 + 2) % 4;
    ctx.drawImage(atlas.flyingReindeer[f1], d1X, d1Y, deerW, deerH);
    ctx.drawImage(atlas.flyingReindeer[f2], d2X, d2Y, deerW, deerH);
    ctx.drawImage(atlas.flyingRudolph[f3], d3X, d3Y, deerW, deerH);

    // Radiant Rudolph nose beacon & warm brass prow lantern glow!
    if (!reduced) {
      drawGlow(ctx, d3X + deerW * 0.89, d3Y + deerH * 0.35, 19, '#ff334b', 0.72);
      drawGlow(ctx, sleighW * 0.85, sleighH * 0.41, 18, '#ffe585', 0.55);
    }
    ctx.restore();

    if (lighting) {
      lighting.addLight({ x: sx + d3X + 30, y: sy + 10, radius: 56, color: '#ff4258', intensity: 0.75 });
      lighting.addLight({ x: sx + sleighW * 0.85, y: sy + 14, radius: 48, color: '#ffde7d', intensity: 0.55 });
      lighting.addLight({ x: 240, y: 88, radius: 112, color: '#ffe8a8', intensity: 0.5 });
    }
  }

  // =========================================================================
  // ACT 4 & 5: Sunlit Christmas Morning — The Little Boy Discovers the Magic!
  // =========================================================================
  private renderAct4ChristmasMorning(
    ctx: CanvasRenderingContext2D,
    mt: number,
    reduced: boolean,
    lighting?: LightingEngine
  ): void {
    const atlas = getSpriteAtlas();
    const floorY = 212;
    this.drawLivingRoomBase(ctx, true, floorY, true, reduced, lighting);
    this.drawGiftsUnderTree(ctx, 240, floorY, 8);

    // Shooting star winking across the sunlit frosty morning window!
    if (mt > 3.2 && mt < 5.2 && !reduced) {
      const sf = (mt - 3.2) / 2.0;
      const stx = lerp(64, 174, sf);
      const sty = lerp(52, 86, sf);
      ctx.strokeStyle = 'rgba(255, 250, 210, 0.85)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(stx, sty);
      ctx.lineTo(stx - 16, sty - 5);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(stx, sty, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Little boy in starry blue pajamas runs in, stops wide-eyed in wonder, then leaps for joy!
    let boyX = 46;
    let jumpHop = 0;
    let excited = false;
    if (mt < 2.2) {
      boyX = lerp(38, 152, easeOutCubic(mt / 2.2));
    } else if (mt < 3.1) {
      // Wide-eyed amazed pause!
      boyX = 152;
      excited = true;
      drawPixelText(ctx, 'Whoa!! ✨', boyX + 10, floorY - 31, '#ffe585', 'center', 5.8);
    } else {
      boyX = 162 + Math.sin((mt - 3.1) * 1.4) * 5;
      excited = Math.sin(mt * 5.8) > -0.2;
      jumpHop = Math.abs(Math.sin(mt * 5.8)) * 7;
    }

    const boySpr = atlas.boy[excited ? 1 : 0];
    ctx.fillStyle = 'rgba(20, 12, 8, 0.34)';
    ctx.beginPath();
    ctx.ellipse(boyX + 9.5, floorY, 7.5 - jumpHop * 0.25, 2.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(boySpr, boyX, floorY - 22 - jumpHop, 19, 22);

    // Floating golden stars & joyful rosy hearts rising around the little boy!
    if (mt > 2.8 && !reduced) {
      for (let i = 0; i < 8; i++) {
        const sy = floorY - 26 - ((mt * 20 + i * 11) % 42);
        const sx = boyX + 6 + Math.sin(mt * 3.2 + i * 1.3) * 16;
        ctx.fillStyle = i % 2 === 0 ? '#ffe078' : '#ff6b81';
        ctx.fillRect(sx, sy, 2.2, 2.2);
      }
    }

    // Diagonal Golden Christmas Morning Volumetric Sunbeams & Drifting Dust Motes!
    if (!reduced) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const beam = ctx.createLinearGradient(70, 50, 215, floorY);
      beam.addColorStop(0, 'rgba(255, 238, 175, 0.24)');
      beam.addColorStop(1, 'rgba(255, 238, 175, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(56, 42);
      ctx.lineTo(182, 42);
      ctx.lineTo(255, floorY);
      ctx.lineTo(116, floorY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      for (let i = 0; i < 16; i++) {
        const dx = 72 + ((i * 29 + this.time * 7) % 180);
        const dy = 56 + ((i * 23 + Math.sin(this.time + i) * 10) % 146);
        ctx.globalAlpha = 0.3 + 0.3 * Math.sin(this.time * 2.5 + i);
        ctx.fillStyle = '#fff2bd';
        ctx.fillRect(dx, dy, 1.5, 1.5);
      }
      ctx.globalAlpha = 1;
    }

    if (lighting) {
      lighting.addLight({ x: 118, y: 78, radius: 142, color: '#ffe8a8', intensity: 0.85 });
      lighting.addCone({
        x: 124,
        y: 114,
        widthTop: 94,
        widthBottom: 192,
        height: 130,
        angle: 0.25,
        color: '#ffeaa8',
        alpha: 0.22,
      });
    }
  }

  private drawLivingRoomBase(
    ctx: CanvasRenderingContext2D,
    isMorning: boolean,
    floorY: number,
    cookieBitten: boolean,
    reduced: boolean,
    lighting?: LightingEngine
  ): void {
    const atlas = getSpriteAtlas();
    const wall = ctx.createLinearGradient(0, 0, 0, floorY);
    if (isMorning) {
      wall.addColorStop(0, '#693c2e');
      wall.addColorStop(1, '#47251c');
    } else {
      wall.addColorStop(0, '#361d18');
      wall.addColorStop(1, '#221110');
    }
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);

    // Subtle decorative wallpaper stripes & warm wood wainscoting
    ctx.fillStyle = 'rgba(255, 224, 178, 0.04)';
    for (let x = 0; x < NATIVE_W; x += 14) {
      ctx.fillRect(x, 0, 6, floorY - 34);
    }
    ctx.fillStyle = isMorning ? '#4c2818' : '#2e1610';
    ctx.fillRect(0, floorY - 34, NATIVE_W, 34);
    ctx.fillStyle = '#7a4528';
    ctx.fillRect(0, floorY - 35.5, NATIVE_W, 2);

    // Big Frosted Living Room Bay Window
    const wx = 52;
    const wy = 40;
    const ww = 132;
    const wh = 78;
    const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
    if (isMorning) {
      sky.addColorStop(0, '#639ee3');
      sky.addColorStop(0.55, '#f5c48c');
      sky.addColorStop(1, '#fff2c4');
    } else {
      sky.addColorStop(0, '#071029');
      sky.addColorStop(1, '#204275');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(wx, wy, ww, wh);
    // Snowy pine silhouette outside window
    ctx.fillStyle = isMorning ? '#2b5e54' : '#0f2740';
    ctx.beginPath();
    ctx.moveTo(wx + 24, wy + wh);
    ctx.lineTo(wx + 38, wy + 44);
    ctx.lineTo(wx + 52, wy + wh);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 24; i++) {
      ctx.fillRect(wx + ((i * 23 + this.time * 10) % ww), wy + ((i * 17 + this.time * 16) % wh), 1.3, 1.3);
    }
    // Cozy velvet window curtains & mullions
    ctx.fillStyle = '#8c1e2e';
    ctx.fillRect(wx, wy, 10, wh);
    ctx.fillRect(wx + ww - 10, wy, 10, wh);
    ctx.strokeStyle = '#331810';
    ctx.lineWidth = 4;
    ctx.strokeRect(wx, wy, ww, wh);
    ctx.fillStyle = '#331810';
    ctx.fillRect(wx + ww / 2 - 1, wy, 2.5, wh);
    ctx.fillRect(wx, wy + wh / 2 - 1, ww, 2.5);

    // Cozy Stone Fireplace with Knitted Stockings, Holiday Wreath & Dancing Flames!
    const fx = 344;
    ctx.fillStyle = '#524b5e';
    ctx.fillRect(fx, 36, 92, floorY - 36);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let by = 44; by < floorY - 64; by += 12) {
      ctx.fillRect(fx + 6 + (by % 24 === 0 ? 0 : 12), by, 22, 8);
      ctx.fillRect(fx + 44 + (by % 24 === 0 ? 0 : 10), by, 22, 8);
    }
    // Wreath above mantel
    ctx.fillStyle = '#1b7a4c';
    ctx.beginPath();
    ctx.arc(fx + 46, floorY - 86, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#524b5e';
    ctx.beginPath();
    ctx.arc(fx + 46, floorY - 86, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.fillRect(fx + 42, floorY - 98, 8, 4);

    // Timber mantel + stockings
    ctx.fillStyle = '#5c311b';
    ctx.fillRect(fx - 8, floorY - 64, 108, 8);
    const stockCols = ['#d93a45', '#259e67', '#d93a45'];
    for (let s = 0; s < 3; s++) {
      const stx = fx + 15 + s * 28;
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(stx, floorY - 56, 10, 3);
      ctx.fillStyle = stockCols[s];
      ctx.fillRect(stx + 1, floorY - 53, 8, 12);
      ctx.fillRect(stx + 1, floorY - 43, 12, 4);
    }
    // Hearth opening & animated flickering fire!
    ctx.fillStyle = '#160b0d';
    ctx.beginPath();
    ctx.roundRect(fx + 20, floorY - 40, 52, 40, [8, 8, 0, 0]);
    ctx.fill();
    const fl = Math.sin(this.time * 11) * 2.2;
    ctx.fillStyle = '#ff6b26';
    ctx.fillRect(fx + 30, floorY - 23 + fl, 32, 19 - fl);
    ctx.fillStyle = '#ffe078';
    ctx.fillRect(fx + 37, floorY - 17 + fl, 18, 13 - fl);
    if (lighting) {
      lighting.addLight({ x: fx + 46, y: floorY - 20, radius: 105, color: '#ff9d42', intensity: 0.82, flicker: 3.4 });
    }

    // Wooden Floorboards & Woven Crimson-and-Gold Festive Rug
    ctx.fillStyle = '#5c331e';
    ctx.fillRect(0, floorY, NATIVE_W, NATIVE_H - floorY);
    ctx.fillStyle = 'rgba(20, 8, 4, 0.25)';
    ctx.fillRect(0, floorY + 8, NATIVE_W, 1);
    ctx.fillRect(0, floorY + 18, NATIVE_W, 1);
    ctx.fillStyle = '#9e2130';
    ctx.fillRect(96, floorY + 5, 286, 20);
    ctx.fillStyle = '#ffd966';
    ctx.fillRect(96, floorY + 5, 286, 1.6);
    ctx.fillRect(96, floorY + 23.4, 286, 1.6);

    // Little Side Table with Milk & Cookies left out for Santa & Elves!
    const tbx = 304;
    ctx.fillStyle = '#4d2715';
    ctx.fillRect(tbx, floorY - 20, 32, 3.5);
    ctx.fillRect(tbx + 4, floorY - 17, 3, 17);
    ctx.fillRect(tbx + 25, floorY - 17, 3, 17);
    // Glass of milk (half-drunk after Elf visits!)
    ctx.fillStyle = 'rgba(215, 240, 255, 0.72)';
    ctx.fillRect(tbx + 5, floorY - 28, 6, 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(tbx + 6, cookieBitten ? floorY - 24 : floorY - 27, 4, cookieBitten ? 4 : 7);
    // Plate + Cookies (one bitten if Elf already visited!)
    ctx.fillStyle = '#eef5ff';
    ctx.fillRect(tbx + 14, floorY - 22, 14, 2);
    ctx.fillStyle = '#c47b3b';
    ctx.beginPath();
    ctx.arc(tbx + 19, floorY - 23.5, 3, 0, Math.PI * 2);
    ctx.fill();
    if (cookieBitten) {
      // Cute cookie crumbs left behind!
      ctx.fillStyle = '#c47b3b';
      ctx.fillRect(tbx + 23, floorY - 23, 1.5, 1.5);
      ctx.fillRect(tbx + 25.5, floorY - 22.5, 1.2, 1.2);
    } else {
      ctx.beginPath();
      ctx.arc(tbx + 24, floorY - 23.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grand Layered Family Christmas Tree with Golden Tinsel & Twinkling Ornaments!
    const tx = 240;
    ctx.fillStyle = '#4a2815';
    ctx.fillRect(tx - 6.5, floorY - 16, 13, 16);
    for (let t = 0; t < 4; t++) {
      const ty = floorY - 14 - t * 24;
      const tw = 100 - t * 19;
      ctx.fillStyle = '#0e4230';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 35);
      ctx.lineTo(tx - tw / 2, ty);
      ctx.lineTo(tx + tw / 2, ty);
      ctx.fill();
      ctx.fillStyle = '#1f7854';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 35);
      ctx.lineTo(tx - tw / 2 + 4, ty - 2);
      ctx.lineTo(tx + tw / 2 - 5, ty - 2);
      ctx.fill();
      // Draped golden tinsel ribbon across each bough
      ctx.strokeStyle = 'rgba(255, 224, 125, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(tx - tw * 0.34, ty - 11);
      ctx.quadraticCurveTo(tx, ty - 4, tx + tw * 0.34, ty - 11);
      ctx.stroke();
    }
    const cols = ['#ff5964', '#ffd966', '#7ce6ff', '#55f2b4'];
    for (let i = 0; i < 18; i++) {
      const row = Math.floor(i / 4);
      const ox = tx - 27 + (i % 4) * 18 + (row % 2) * 4;
      const oy = floorY - 25 - row * 21;
      ctx.fillStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.65 + 0.35 * Math.sin(this.time * 4.2 + i);
      ctx.beginPath();
      ctx.arc(ox, oy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.drawImage(atlas.gifts.star, tx - 7.5, floorY - 130, 15, 15);
    if (lighting) {
      lighting.addLight({ x: tx, y: floorY - 68, radius: 108, color: '#ffe078', intensity: 0.78, flicker: 2.1 });
    }
    if (!reduced) {
      drawGlow(ctx, tx, floorY - 122, 26, '#ffe585', 0.36);
    }
    drawPixelStringLights(ctx, 10, 24, NATIVE_W - 10, 24, this.time, 8);
  }

  private drawGiftsUnderTree(ctx: CanvasRenderingContext2D, tx: number, floorY: number, count: number): void {
    const atlas = getSpriteAtlas();
    const giftPositions = [
      { x: tx - 40, y: floorY - 11, kind: 'large' },
      { x: tx - 21, y: floorY - 10, kind: 'small0' },
      { x: tx - 6, y: floorY - 12, kind: 'golden' },
      { x: tx + 14, y: floorY - 10, kind: 'small1' },
      { x: tx + 29, y: floorY - 11, kind: 'large' },
      { x: tx - 29, y: floorY - 19, kind: 'small2' },
      { x: tx + 7, y: floorY - 19, kind: 'small0' },
      { x: tx + 44, y: floorY - 10, kind: 'small1' },
    ];
    for (let i = 0; i < Math.min(count, giftPositions.length); i++) {
      const gp = giftPositions[i];
      if (gp.kind === 'large') ctx.drawImage(atlas.gifts.large, gp.x, gp.y - 3, 15, 14);
      else if (gp.kind === 'golden') ctx.drawImage(atlas.gifts.golden, gp.x, gp.y - 3, 15, 14);
      else if (gp.kind === 'small0') ctx.drawImage(atlas.gifts.small[0], gp.x, gp.y, 12, 11);
      else if (gp.kind === 'small1') ctx.drawImage(atlas.gifts.small[1], gp.x, gp.y, 12, 11);
      else ctx.drawImage(atlas.gifts.small[2], gp.x, gp.y, 12, 11);
    }
  }

  private drawGentleSnow(ctx: CanvasRenderingContext2D, count = 42): void {
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < count; i++) {
      const sx = (i * 29 + this.time * (10 + (i % 4) * 3) + Math.sin(this.time + i) * 5) % NATIVE_W;
      const sy = (i * 19 + this.time * (15 + (i % 3) * 4)) % NATIVE_H;
      ctx.globalAlpha = 0.4 + (i % 3) * 0.2;
      ctx.fillRect(sx, sy, i % 4 === 0 ? 1.8 : 1.1, i % 4 === 0 ? 1.8 : 1.1);
    }
    ctx.globalAlpha = 1;
  }

  public getSummaryHtml(save: SaveManager): string {
    const run = save.data.currentRun;
    const totalGifts = getTotalGameGiftCount();
    const totalStars = getTotalGameStarCount();
    return `
      <div class="ending-caption">
        <div class="ending-quote">
          "Somewhere, someone is having a magical Christmas. And you made it happen."
        </div>
        <div class="ending-merry">Merry Christmas!</div>
        <div style="display:flex; justify-content:center; gap:14px; flex-wrap:wrap; margin:12px 0; font-size:12.5px; color:var(--text-muted);">
          <span>🎁 Presents: <strong style="color:var(--accent-gold);">${run.committedGiftIds.length} / ${totalGifts}</strong></span>
          <span>⭐ Golden Stars: <strong style="color:var(--accent-gold);">${run.committedStarIds.length} / ${totalStars}</strong></span>
          <span>⏱ Time: <strong style="color:var(--accent-cyan);">${formatTime(run.elapsedSeconds)}</strong></span>
          <span>❄️ Tumbles: <strong>${run.deaths}</strong></span>
        </div>
        <div style="display:flex; justify-content:center; gap:10px; flex-wrap:wrap; margin-top:8px;">
          <button class="btn btn-gold" id="ending-return-town">🏠 Back to Santa's Town</button>
          <button class="btn btn-primary" id="ending-new-run">🛷 Deliver Again</button>
        </div>
      </div>
    `;
  }
}
