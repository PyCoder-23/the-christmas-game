import { NATIVE_H, NATIVE_W } from '../engine/constants';
import { BiomeId, DecorationDef, PlatformDef, TreeDesign } from '../engine/types';
import { LightingEngine } from './lighting';
import { drawPixelStringLights } from './pixelCanvas';
import { getSpriteAtlas } from './sprites';

interface StarPoint {
  x: number;
  y: number;
  phase: number;
  size: number;
  color: string;
  bright: boolean;
}

const STARS: StarPoint[] = (() => {
  const arr: StarPoint[] = [];
  let seed = 2026;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const colors = ['#ffffff', '#d6f2ff', '#ffefc2', '#c2dcff', '#e4ccff'];
  for (let i = 0; i < 95; i++) {
    arr.push({
      x: rand() * NATIVE_W,
      y: rand() * 142,
      phase: rand() * Math.PI * 2,
      size: rand() > 0.88 ? 1.5 : 0.9,
      color: colors[Math.floor(rand() * colors.length)],
      bright: rand() > 0.84,
    });
  }
  return arr;
})();

export function renderBiomeBackground(
  ctx: CanvasRenderingContext2D,
  biome: BiomeId | 'santas_town',
  camX: number,
  time: number,
  reducedEffects: boolean,
  lighting?: LightingEngine
): void {
  // 1. Rich Atmospheric Color-Graded Sky (Anime / Modern Indie Palette)
  const sky = ctx.createLinearGradient(0, 0, 0, NATIVE_H);
  switch (biome) {
    case 'santas_town':
    case 'north_pole':
      sky.addColorStop(0, '#070e23');
      sky.addColorStop(0.32, '#102247');
      sky.addColorStop(0.68, '#1e3d6e');
      sky.addColorStop(1, '#36608f');
      break;
    case 'evergreen_forest':
      sky.addColorStop(0, '#061421');
      sky.addColorStop(0.35, '#0d293d');
      sky.addColorStop(0.72, '#194559');
      sky.addColorStop(1, '#2b6673');
      break;
    case 'gingerbread_kingdom':
      // Bright, warm, appetizing berry-twilight & creamy caramel-sunset sky!
      sky.addColorStop(0, '#361a5c');
      sky.addColorStop(0.32, '#733875');
      sky.addColorStop(0.68, '#d47c9e');
      sky.addColorStop(1, '#ffcaa8');
      break;
    case 'frozen_lake':
      sky.addColorStop(0, '#040b21');
      sky.addColorStop(0.35, '#0d2552');
      sky.addColorStop(0.7, '#225287');
      sky.addColorStop(1, '#4c8bc2');
      break;
    case 'snowfall_summit':
      sky.addColorStop(0, '#0b152c');
      sky.addColorStop(0.4, '#1e345c');
      sky.addColorStop(0.75, '#466894');
      sky.addColorStop(1, '#7ea2c9');
      break;
    case 'christmas_village':
      sky.addColorStop(0, '#0a112b');
      sky.addColorStop(0.38, '#1a2954');
      sky.addColorStop(0.74, '#364675');
      sky.addColorStop(1, '#635c85');
      break;
    case 'northern_lights':
      sky.addColorStop(0, '#040717');
      sky.addColorStop(0.35, '#0a163d');
      sky.addColorStop(0.72, '#1a2b69');
      sky.addColorStop(1, '#2f4587');
      break;
    case 'christmas_express':
      sky.addColorStop(0, '#070d22');
      sky.addColorStop(0.36, '#152752');
      sky.addColorStop(0.72, '#2a4678');
      sky.addColorStop(1, '#4a6b9e');
      break;
    case 'real_world':
      sky.addColorStop(0, '#0b1229');
      sky.addColorStop(0.4, '#1b2847');
      sky.addColorStop(0.76, '#39496e');
      sky.addColorStop(1, '#666380');
      break;
    case 'final_delivery':
      sky.addColorStop(0, '#080e24');
      sky.addColorStop(0.36, '#16264d');
      sky.addColorStop(0.72, '#314675');
      sky.addColorStop(1, '#696285');
      break;
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, NATIVE_W, NATIVE_H);

  // 2. High-Detail Twinkling Starfield with Diamond Cross-Glints
  for (let i = 0; i < STARS.length; i++) {
    const s = STARS[i];
    const twinkle = 0.4 + 0.6 * Math.sin(time * 2.1 + s.phase);
    const sx = ((s.x - camX * 0.03) % NATIVE_W + NATIVE_W) % NATIVE_W;
    ctx.globalAlpha = twinkle;
    ctx.fillStyle = s.color;
    ctx.fillRect(sx, s.y, s.size, s.size);
    if (s.bright && !reducedEffects) {
      ctx.globalAlpha = twinkle * 0.45;
      ctx.fillRect(sx - 1.5, s.y + 0.25, 4, 0.5);
      ctx.fillRect(sx + 0.25, s.y - 1.5, 0.5, 4);
    }
  }
  ctx.globalAlpha = 1;

  // Shooting star softly streaking across deep sky
  if (!reducedEffects) {
    const cycle = time % 16;
    if (cycle < 1.2) {
      const p = cycle / 1.2;
      const sx = 410 - p * 190;
      const sy = 18 + p * 54;
      const grad = ctx.createLinearGradient(sx, sy, sx + 26, sy - 8);
      grad.addColorStop(0, 'rgba(255, 252, 224, 0.92)');
      grad.addColorStop(1, 'rgba(135, 220, 255, 0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + 26, sy - 8);
      ctx.stroke();
    }
  }

  // 3. Silky Undulating Curtain Aurora Borealis (Studio-grade layered ribbons!)
  const hasAurora =
    biome === 'santas_town' ||
    biome === 'north_pole' ||
    biome === 'frozen_lake' ||
    biome === 'snowfall_summit' ||
    biome === 'northern_lights' ||
    biome === 'final_delivery';
  if (hasAurora && !reducedEffects) {
    const intensity = biome === 'northern_lights' ? 0.72 : biome === 'santas_town' ? 0.52 : 0.34;
    renderSilkyAurora(ctx, time, camX, intensity);
  }

  // 4. Luminous Anime Crescent/Full Moon with Soft Atmospheric Halo
  const moonX = biome === 'northern_lights' ? 404 : 368;
  const moonY = biome === 'frozen_lake' ? 42 : 38;
  if (lighting) {
    lighting.addLight({
      x: moonX,
      y: moonY,
      radius: 85,
      color: '#bfe4ff',
      intensity: biome === 'frozen_lake' ? 0.45 : 0.3,
    });
  }
  ctx.save();
  const moonHalo = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 56);
  moonHalo.addColorStop(0, 'rgba(255, 250, 225, 0.4)');
  moonHalo.addColorStop(0.45, 'rgba(155, 215, 255, 0.16)');
  moonHalo.addColorStop(1, 'rgba(120, 180, 255, 0)');
  ctx.fillStyle = moonHalo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fff9e0';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 13.5, 0, Math.PI * 2);
  ctx.fill();
  // Soft crater shading
  ctx.fillStyle = 'rgba(205, 198, 175, 0.45)';
  ctx.beginPath();
  ctx.arc(moonX - 4, moonY - 3, 3.2, 0, Math.PI * 2);
  ctx.arc(moonX + 4, moonY + 3, 2.4, 0, Math.PI * 2);
  ctx.arc(moonX - 1, moonY + 6, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Distant Santa's sleigh silhouette gliding gently across moonlit sky
  if (biome === 'santas_town' || biome === 'northern_lights' || biome === 'real_world') {
    const sleighCycle = (time * 8) % 740;
    const slX = NATIVE_W + 40 - sleighCycle;
    const slY = 44 + Math.sin(time * 1.8) * 3;
    if (slX > -40 && slX < NATIVE_W + 40) {
      ctx.fillStyle = 'rgba(10, 16, 36, 0.78)';
      ctx.fillRect(slX, slY, 8, 3);
      ctx.fillRect(slX - 10, slY - 1, 4.5, 2);
      ctx.fillRect(slX - 18, slY, 4.5, 2);
      ctx.fillStyle = '#ff4d5a';
      ctx.fillRect(slX - 19, slY, 1.4, 1.4);
    }
  }

  // 5. Soft Moonlit Drifting Winter Clouds
  const scrollX = biome === 'christmas_express' ? camX + time * 135 : camX;
  drawSoftWinterClouds(ctx, scrollX * 0.06 + time * 3.5, biome);

  // 6. Layered Atmospheric-Perspective Biome Midgrounds!
  if (biome === 'gingerbread_kingdom') {
    drawRollingFrostHills(ctx, scrollX * 0.12, 166, '#7a3d7a', '#ffb8d6', 92, 26);
    // Warm creamy milk-chocolate waterfalls cascading down frosted candy hills!
    for (let i = 0; i < 3; i++) {
      const fx = (((i * 195 + 65 - scrollX * 0.18) % (NATIVE_W + 90)) + NATIVE_W + 90) % (NATIVE_W + 90) - 45;
      const wg = ctx.createLinearGradient(0, 152, 0, NATIVE_H);
      wg.addColorStop(0, '#b86435');
      wg.addColorStop(0.6, '#87401d');
      wg.addColorStop(1, '#57230d');
      ctx.fillStyle = wg;
      ctx.fillRect(fx, 156, 22, NATIVE_H - 156);
      ctx.fillStyle = 'rgba(255, 236, 212, 0.5)';
      for (let k = 0; k < 6; k++) {
        const wy = 158 + ((time * 28 + k * 20) % 108);
        ctx.fillRect(fx + 4 + (k % 3) * 5.5, wy, 2.5, 9);
      }
    }
    drawCandyLandMidground(ctx, scrollX * 0.24, 196);
    drawRollingFrostHills(ctx, scrollX * 0.34, 214, '#a85378', '#fff0f6', 64, 14);
  } else if (biome === 'frozen_lake') {
    drawAlpinePeaks(ctx, scrollX * 0.1, 158, '#173463', '#2d5c94', '#b8e4ff', 124, 62);
    drawAlpinePeaks(ctx, scrollX * 0.22, 184, '#132d57', '#26538a', '#9ad4fa', 86, 40);
    // Moonlit Mirror Lake with shimmering reflections
    const lakeY = 218;
    const lakeGrad = ctx.createLinearGradient(0, lakeY, 0, NATIVE_H);
    lakeGrad.addColorStop(0, '#1f4f85');
    lakeGrad.addColorStop(0.5, '#133561');
    lakeGrad.addColorStop(1, '#0b1e3d');
    ctx.fillStyle = lakeGrad;
    ctx.fillRect(0, lakeY, NATIVE_W, NATIVE_H - lakeY);
    for (let y = lakeY + 2; y < NATIVE_H; y += 3) {
      const w = 26 + Math.sin(time * 2.4 + y * 0.35) * 9;
      ctx.fillStyle = 'rgba(220, 245, 255, 0.28)';
      ctx.fillRect(moonX - w / 2, y, w, 1);
      ctx.fillStyle = 'rgba(100, 240, 200, 0.14)';
      ctx.fillRect(140 + Math.sin(time + y * 0.2) * 16, y, 74, 1);
    }
  } else if (biome === 'northern_lights') {
    // Glowing Celestial Star Constellations woven across the aurora sky!
    ctx.save();
    ctx.strokeStyle = 'rgba(170, 232, 255, 0.26)';
    ctx.lineWidth = 0.8;
    const constShift = (scrollX * 0.05) % 240;
    for (let rep = -1; rep <= 2; rep++) {
      const bx = rep * 240 - constShift;
      const pts = [
        [bx + 36, 62],
        [bx + 72, 46],
        [bx + 114, 58],
        [bx + 148, 38],
        [bx + 186, 66],
      ];
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      for (const [px, py] of pts) {
        ctx.fillStyle = '#fff9d6';
        ctx.beginPath();
        ctx.arc(px, py, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    drawRollingFrostHills(ctx, scrollX * 0.08, 206, '#152357', '#5575d1', 96, 22);
    drawRollingFrostHills(ctx, scrollX * 0.18, 226, '#1c3270', '#63f2c9', 72, 16);
    drawRollingFrostHills(ctx, scrollX * 0.3, 244, '#11224f', '#a685ff', 54, 11);
  } else if (biome === 'christmas_village' || biome === 'real_world' || biome === 'final_delivery') {
    drawAlpinePeaks(ctx, scrollX * 0.09, 170, '#19264a', '#2c4170', '#a8c6e8', 132, 48);
    if (biome === 'real_world' || biome === 'final_delivery') {
      // Soft glowing human city skyline twinkling warmly on the distant winter horizon!
      const cityScroll = scrollX * 0.14;
      for (let i = -1; i < 18; i++) {
        const bx = i * 32 - (cityScroll % 32);
        const bh = 22 + (Math.abs(i * 19) % 26);
        ctx.fillStyle = 'rgba(20, 30, 58, 0.78)';
        ctx.fillRect(bx, 204 - bh, 22, bh);
        ctx.fillStyle = 'rgba(255, 224, 140, 0.55)';
        for (let wy = 204 - bh + 4; wy < 198; wy += 6) {
          ctx.fillRect(bx + 4, wy, 3, 2.5);
          ctx.fillRect(bx + 13, wy, 3, 2.5);
        }
      }
    }
    drawAtmosphericMistBand(ctx, 164, 38, 'rgba(150, 185, 230, 0.13)');
    drawDistantTownSilhouette(ctx, scrollX * 0.22, 208, biome === 'christmas_village', time);
  } else {
    const isForest = biome === 'evergreen_forest';
    const isSummit = biome === 'snowfall_summit';
    const isExpress = biome === 'christmas_express';
    drawAlpinePeaks(
      ctx,
      scrollX * 0.09,
      166,
      isForest ? '#102b40' : '#152952',
      isSummit ? '#2c4d80' : '#213f73',
      isSummit ? '#e3f4ff' : '#a8d2f5',
      128,
      72
    );
    drawAtmosphericMistBand(ctx, 152, 42, isForest ? 'rgba(110, 190, 205, 0.14)' : 'rgba(155, 200, 245, 0.14)');
    drawAlpinePeaks(
      ctx,
      scrollX * 0.19,
      192,
      isForest ? '#0c2738' : '#11264a',
      isForest ? '#184757' : '#1f3e6e',
      '#b6dcf7',
      88,
      44
    );
    drawLayeredDistantForest(ctx, scrollX * 0.33, 218, isForest ? '#0b2f30' : '#0f2842', '#1b475c');
    if (isExpress) {
      // Dramatic rushing stone viaduct arches below the polar railway!
      const archSpan = 64;
      const off = (time * 220) % archSpan;
      ctx.fillStyle = '#141e36';
      for (let ax = -archSpan; ax < NATIVE_W + archSpan; ax += archSpan) {
        ctx.fillRect(ax - off, 250, 14, 24);
      }
    }
  }
}

/**
 * Renders subtle HD-2D foreground bokeh pines & snowy silhouettes scrolling FASTER than the camera!
 */
export function renderForegroundDepth(
  ctx: CanvasRenderingContext2D,
  biome: BiomeId | 'santas_town',
  camX: number,
  time: number,
  reducedEffects: boolean
): void {
  if (reducedEffects || biome === 'northern_lights' || biome === 'christmas_express') return;
  const fgScroll = camX * 1.24;
  const span = 210;
  const startIdx = Math.floor(fgScroll / span) - 1;
  const count = Math.ceil(NATIVE_W / span) + 3;

  ctx.save();
  ctx.globalAlpha = 0.32;
  for (let i = startIdx; i < startIdx + count; i++) {
    const x = i * span - fgScroll;
    const sway = Math.sin(time * 1.3 + i) * 1.5;
    // Soft darkened foreground pine silhouette tips at bottom corners
    ctx.fillStyle = biome === 'gingerbread_kingdom' ? '#2b1038' : '#071124';
    ctx.beginPath();
    ctx.moveTo(x + sway, 240);
    ctx.lineTo(x - 24, NATIVE_H + 6);
    ctx.lineTo(x + 24, NATIVE_H + 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function renderSilkyAurora(
  ctx: CanvasRenderingContext2D,
  time: number,
  camX: number,
  intensity: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let ribbon = 0; ribbon < 3; ribbon++) {
    const baseY = 28 + ribbon * 20;
    const freq = 0.011 + ribbon * 0.004;
    const speed = 0.45 + ribbon * 0.18;
    for (let x = 0; x < NATIVE_W; x += 3) {
      const wave =
        Math.sin((x + camX * 0.06) * freq + time * speed + ribbon * 1.9) * 15 +
        Math.cos(x * 0.025 - time * 0.35 + ribbon) * 6;
      const y = baseY + wave;
      const h = 34 + Math.sin(x * 0.02 + time * 0.8 + ribbon) * 12;
      const shimmer = 0.72 + 0.28 * Math.sin(x * 0.07 - time * 1.6 + ribbon * 2);
      const grad = ctx.createLinearGradient(0, y, 0, y + h);
      if (ribbon === 0) {
        grad.addColorStop(0, 'rgba(85, 248, 185, 0)');
        grad.addColorStop(0.38, `rgba(72, 245, 182, ${intensity * 0.45 * shimmer})`);
        grad.addColorStop(0.7, `rgba(92, 198, 255, ${intensity * 0.32 * shimmer})`);
        grad.addColorStop(1, 'rgba(165, 118, 255, 0)');
      } else if (ribbon === 1) {
        grad.addColorStop(0, 'rgba(130, 215, 255, 0)');
        grad.addColorStop(0.45, `rgba(176, 128, 255, ${intensity * 0.36 * shimmer})`);
        grad.addColorStop(0.8, `rgba(85, 242, 180, ${intensity * 0.22 * shimmer})`);
        grad.addColorStop(1, 'rgba(85, 242, 180, 0)');
      } else {
        grad.addColorStop(0, 'rgba(255, 165, 220, 0)');
        grad.addColorStop(0.5, `rgba(110, 240, 220, ${intensity * 0.24 * shimmer})`);
        grad.addColorStop(1, 'rgba(110, 240, 220, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, 3, h);
    }
  }
  ctx.restore();
}

function drawSoftWinterClouds(ctx: CanvasRenderingContext2D, offsetX: number, biome: string): void {
  ctx.save();
  ctx.globalAlpha = biome === 'gingerbread_kingdom' ? 0.22 : 0.14;
  ctx.fillStyle = biome === 'gingerbread_kingdom' ? '#ffd6eb' : '#b8dcff';
  for (let i = 0; i < 6; i++) {
    const cx = (((i * 98 - offsetX) % (NATIVE_W + 90)) + NATIVE_W + 90) % (NATIVE_W + 90) - 45;
    const cy = 54 + (i % 3) * 20;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 34, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 16, cy + 2, 20, 5.5, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 18, cy + 2, 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawAtmosphericMistBand(ctx: CanvasRenderingContext2D, y: number, h: number, color: string): void {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.5, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, y, NATIVE_W, h);
}

function drawAlpinePeaks(
  ctx: CanvasRenderingContext2D,
  offsetX: number,
  baseY: number,
  shadowFace: string,
  litFace: string,
  snowRim: string,
  span: number,
  peakH: number
): void {
  const startIdx = Math.floor(offsetX / span) - 1;
  const count = Math.ceil(NATIVE_W / span) + 3;
  for (let i = startIdx; i < startIdx + count; i++) {
    const h = peakH * (0.62 + 0.38 * Math.abs(Math.sin(i * 1.87 + 0.9)));
    const x0 = i * span - offsetX;
    const xm = x0 + span * 0.48;
    const x1 = x0 + span * 1.18;
    const peakY = baseY - h;

    // Shadowed left mountain slope
    ctx.fillStyle = shadowFace;
    ctx.beginPath();
    ctx.moveTo(x0, NATIVE_H);
    ctx.lineTo(xm, peakY);
    ctx.lineTo(xm + span * 0.06, NATIVE_H);
    ctx.closePath();
    ctx.fill();

    // Moonlit right mountain slope (gives sculpted 3D anime mountain volume!)
    ctx.fillStyle = litFace;
    ctx.beginPath();
    ctx.moveTo(xm, peakY);
    ctx.lineTo(x1, NATIVE_H);
    ctx.lineTo(xm - span * 0.02, NATIVE_H);
    ctx.closePath();
    ctx.fill();

    // Sculpted snowy peak cap catching crisp moonlight
    ctx.fillStyle = snowRim;
    ctx.globalAlpha = 0.52;
    ctx.beginPath();
    ctx.moveTo(xm, peakY);
    ctx.lineTo(xm + span * 0.22, peakY + h * 0.36);
    ctx.lineTo(xm + span * 0.1, peakY + h * 0.28);
    ctx.lineTo(xm + span * 0.02, peakY + h * 0.38);
    ctx.lineTo(xm - span * 0.12, peakY + h * 0.26);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawRollingFrostHills(
  ctx: CanvasRenderingContext2D,
  offsetX: number,
  baseY: number,
  bodyColor: string,
  rimColor: string,
  span: number,
  amp: number
): void {
  const g = ctx.createLinearGradient(0, baseY - amp, 0, NATIVE_H);
  g.addColorStop(0, bodyColor);
  g.addColorStop(1, '#26143d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, NATIVE_H);
  for (let x = 0; x <= NATIVE_W; x += 4) {
    const wx = x + offsetX;
    const y = baseY - Math.sin(wx / span) * amp - Math.cos(wx / (span * 0.53)) * (amp * 0.35);
    ctx.lineTo(x, y);
  }
  ctx.lineTo(NATIVE_W, NATIVE_H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = rimColor;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let x = 0; x <= NATIVE_W; x += 4) {
    const wx = x + offsetX;
    const y = baseY - Math.sin(wx / span) * amp - Math.cos(wx / (span * 0.53)) * (amp * 0.35);
    if (x === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawCandyLandMidground(ctx: CanvasRenderingContext2D, offsetX: number, baseY: number): void {
  const span = 78;
  const startIdx = Math.floor(offsetX / span) - 1;
  const count = Math.ceil(NATIVE_W / span) + 3;
  for (let i = startIdx; i < startIdx + count; i++) {
    const x = i * span - offsetX;
    if (Math.abs(i) % 2 === 0) {
      // Swirled pastel peppermint lollipop spire
      ctx.fillStyle = '#e0c6eb';
      ctx.fillRect(x + 14, baseY - 26, 2.5, 34);
      ctx.fillStyle = i % 4 === 0 ? '#ff709a' : '#64e3d6';
      ctx.beginPath();
      ctx.arc(x + 15, baseY - 30, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff5fa';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x + 15, baseY - 30, 5.5, 0.3, Math.PI * 1.7);
      ctx.stroke();
    } else {
      // Distant frosted gingerbread castle tower
      ctx.fillStyle = '#5e2c4e';
      ctx.fillRect(x + 6, baseY - 26, 20, 30);
      ctx.fillStyle = '#ffeef6';
      ctx.beginPath();
      ctx.moveTo(x + 2, baseY - 26);
      ctx.lineTo(x + 16, baseY - 42);
      ctx.lineTo(x + 30, baseY - 26);
      ctx.fill();
      ctx.fillStyle = '#ffe078';
      ctx.fillRect(x + 13, baseY - 18, 6, 7);
    }
  }
}

function drawLayeredDistantForest(
  ctx: CanvasRenderingContext2D,
  offsetX: number,
  baseY: number,
  darkColor: string,
  tipColor: string
): void {
  ctx.fillStyle = darkColor;
  ctx.fillRect(0, baseY, NATIVE_W, NATIVE_H - baseY);
  const span = 14;
  const startIdx = Math.floor(offsetX / span) - 1;
  const count = Math.ceil(NATIVE_W / span) + 3;
  for (let i = startIdx; i < startIdx + count; i++) {
    const x = i * span - offsetX;
    const h = 14 + (Math.abs(i * 19) % 18);
    ctx.fillStyle = darkColor;
    ctx.beginPath();
    ctx.moveTo(x, baseY + 3);
    ctx.lineTo(x + 7, baseY - h);
    ctx.lineTo(x + 14, baseY + 3);
    ctx.fill();

    ctx.fillStyle = tipColor;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.moveTo(x + 7, baseY - h);
    ctx.lineTo(x + 11, baseY - h * 0.55);
    ctx.lineTo(x + 7, baseY - h * 0.45);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
}

function drawDistantTownSilhouette(
  ctx: CanvasRenderingContext2D,
  offsetX: number,
  baseY: number,
  magical: boolean,
  time: number
): void {
  ctx.fillStyle = '#131d38';
  ctx.fillRect(0, baseY, NATIVE_W, NATIVE_H - baseY);
  const span = 38;
  const startIdx = Math.floor(offsetX / span) - 1;
  const count = Math.ceil(NATIVE_W / span) + 3;
  for (let i = startIdx; i < startIdx + count; i++) {
    const x = i * span - offsetX;
    const h = 18 + (Math.abs(i * 17) % 18);
    const w = 22 + (Math.abs(i * 7) % 11);
    ctx.fillStyle = magical ? '#202b54' : '#1b2442';
    ctx.fillRect(x, baseY - h, w, h + 4);
    ctx.fillStyle = '#b4d0ed';
    ctx.beginPath();
    ctx.moveTo(x - 2, baseY - h);
    ctx.lineTo(x + w / 2, baseY - h - 10);
    ctx.lineTo(x + w + 2, baseY - h);
    ctx.fill();
    // Warm flickering tiny cottage windows
    const glow = 0.78 + 0.22 * Math.sin(time * 2 + i * 2.1);
    ctx.globalAlpha = glow;
    ctx.fillStyle = '#ffd973';
    ctx.fillRect(x + 5, baseY - h + 6, 4, 5);
    if (w > 25) ctx.fillRect(x + 14, baseY - h + 6, 4, 5);
    ctx.globalAlpha = 1;
  }
}

// =========================================================================
// SCULPTED MODERN HD-2D PLATFORMS & TERRAIN (No blocky flat rectangles!)
// =========================================================================
export function renderPlatform(
  ctx: CanvasRenderingContext2D,
  p: PlatformDef,
  camX: number,
  camY: number,
  time: number,
  lighting?: LightingEngine
): void {
  const x = p.x - camX;
  const y = p.y - camY;
  const w = p.w;
  const h = p.h;
  if (x + w < -20 || x > NATIVE_W + 20 || y + h < -20 || y > NATIVE_H + 20) return;

  switch (p.kind) {
    case 'snow':
    case 'rock': {
      // Sculpted layered winter cliff / alpine earth with deep shadows & textured stones
      const bodyGrad = ctx.createLinearGradient(0, y, 0, y + Math.min(48, h));
      if (p.kind === 'rock') {
        bodyGrad.addColorStop(0, '#3a4f75');
        bodyGrad.addColorStop(0.5, '#253554');
        bodyGrad.addColorStop(1, '#141e36');
      } else {
        bodyGrad.addColorStop(0, '#593e3a');
        bodyGrad.addColorStop(0.45, '#3b2829');
        bodyGrad.addColorStop(1, '#1f1621');
      }
      ctx.fillStyle = bodyGrad;
      ctx.fillRect(x, y + 4, w, h - 4);

      // Ambient occlusion shadow under overhanging snow lip
      ctx.fillStyle = 'rgba(8, 12, 26, 0.42)';
      ctx.fillRect(x, y + 6, w, 3.5);

      // Textured cliff strata & alpine boulders
      ctx.fillStyle = p.kind === 'rock' ? 'rgba(130, 168, 215, 0.2)' : 'rgba(145, 108, 92, 0.22)';
      for (let bx = x + 4; bx < x + w - 8; bx += 16) {
        const bw = 7 + (Math.abs(Math.floor(bx)) % 6);
        ctx.fillRect(bx, y + 11 + (Math.abs(Math.floor(bx)) % 3), bw, Math.min(5, Math.max(2, h - 14)));
      }

      // Rich sculpted snow blanket with soft curved drifts & icy blue shadow underside!
      ctx.fillStyle = '#9ec4e8';
      ctx.fillRect(x - 0.5, y + 3, w + 1, 4);
      ctx.fillStyle = '#e8f5ff';
      ctx.fillRect(x - 0.5, y, w + 1, 4.5);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 1, y, w - 2, 1.5);

      // Organic snow scallops overhanging the lip + occasional tiny icicles!
      for (let sx = x + 3; sx < x + w - 4; sx += 9) {
        const drop = 2 + (Math.abs(Math.floor(sx * 3)) % 3);
        ctx.fillStyle = '#d6ecff';
        ctx.beginPath();
        ctx.arc(sx, y + 4.5, 3, 0, Math.PI);
        ctx.fill();
        if (h < 18 && Math.abs(Math.floor(sx)) % 3 === 0) {
          // Tiny crystalline icicles hanging under floating snow ledges
          ctx.fillStyle = 'rgba(180, 232, 255, 0.72)';
          ctx.beginPath();
          ctx.moveTo(sx - 1.5, y + h);
          ctx.lineTo(sx, y + h + drop + 2);
          ctx.lineTo(sx + 1.5, y + h);
          ctx.fill();
        }
      }
      break;
    }

    case 'wood':
    case 'bridge':
    case 'porch': {
      // Handcrafted timber beams with wood grain, snow frosting, and warm underside shadow
      ctx.fillStyle = '#2e160c';
      ctx.fillRect(x, y, w, h);
      const wg = ctx.createLinearGradient(0, y, 0, y + h);
      wg.addColorStop(0, '#ba7647');
      wg.addColorStop(0.55, '#8a4f2c');
      wg.addColorStop(1, '#59301a');
      ctx.fillStyle = wg;
      ctx.fillRect(x + 0.8, y + 0.8, w - 1.6, Math.max(2, h - 1.6));

      // Wood plank joints & iron rivets
      ctx.fillStyle = 'rgba(36, 16, 8, 0.55)';
      for (let px = x + 12; px < x + w - 4; px += 12) {
        ctx.fillRect(px, y + 1, 0.8, h - 2);
        ctx.fillStyle = 'rgba(255, 224, 175, 0.35)';
        ctx.fillRect(px - 2.5, y + 2.5, 1.2, 1.2);
        ctx.fillStyle = 'rgba(36, 16, 8, 0.55)';
      }

      // Soft snow dusting on top edge
      ctx.fillStyle = '#f2f9ff';
      ctx.fillRect(x, y - 0.5, w, 2);
      ctx.fillStyle = '#bddaf5';
      ctx.fillRect(x, y + 1.5, w, 0.8);

      if (p.kind === 'bridge') {
        // Festive bridge railing posts with tiny warm fairy lights
        ctx.fillStyle = '#5c311b';
        ctx.fillRect(x + 2, y - 7, 2.2, 7);
        ctx.fillRect(x + w - 4.2, y - 7, 2.2, 7);
        drawPixelStringLights(ctx, x + 3, y - 6, x + w - 3, y - 6, time, 2);
      }
      break;
    }

    case 'branch': {
      // Lush layered snow-covered giant pine bough!
      ctx.fillStyle = '#0d3629';
      ctx.fillRect(x + 3, y + 3, w - 6, h - 2);
      // Pine needle clusters along bottom
      for (let nx = x + 4; nx < x + w - 2; nx += 7) {
        ctx.fillStyle = '#185c43';
        ctx.beginPath();
        ctx.arc(nx, y + 4.5, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#288560';
        ctx.beginPath();
        ctx.arc(nx - 1, y + 3.5, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Sculpted pillow of crisp snow on top of the pine branch
      ctx.fillStyle = '#cde6fa';
      ctx.fillRect(x + 2, y + 1.5, w - 4, 2.5);
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(x + 2, y - 0.5, w - 4, 2.5);
      break;
    }

    case 'gingerbread': {
      // Bright warm caramel-spiced gingerbread biscuit with luscious royal icing & colorful gumdrops!
      const gg = ctx.createLinearGradient(0, y, 0, y + Math.min(44, h));
      gg.addColorStop(0, '#d98448');
      gg.addColorStop(0.5, '#b05d2c');
      gg.addColorStop(1, '#753819');
      ctx.fillStyle = gg;
      ctx.fillRect(x, y + 2, w, h - 2);
      ctx.fillStyle = 'rgba(255, 232, 196, 0.22)';
      for (let wx = x + 6; wx < x + w - 4; wx += 10) {
        ctx.fillRect(wx, y + 6, 1, Math.min(28, h - 8));
      }
      ctx.fillStyle = '#ffe0ee';
      ctx.fillRect(x, y + 2, w, 3);
      ctx.fillStyle = '#fff9fc';
      ctx.fillRect(x, y - 0.5, w, 3.5);
      for (let gx = x + 4; gx < x + w - 4; gx += 8) {
        ctx.fillStyle = '#fff9fc';
        ctx.beginPath();
        ctx.arc(gx, y + 3.8, 2.6, 0, Math.PI);
        ctx.fill();
      }
      const gums = ['#ff4d6d', '#4be096', '#ffe066', '#66d9ff'];
      for (let gx = x + 8; gx < x + w - 6; gx += 16) {
        ctx.fillStyle = gums[Math.abs(Math.floor(gx)) % gums.length];
        ctx.beginPath();
        ctx.arc(gx, y + 8.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx - 1, y + 7.2, 1, 1);
      }
      break;
    }

    case 'candycane': {
      // Glossy diagonal peppermint candy cane bridge!
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.clip();
      ctx.fillStyle = '#fff8fb';
      ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#e6394c';
      for (let cx = -10; cx < w + 10; cx += 9) {
        ctx.beginPath();
        ctx.moveTo(x + cx, y);
        ctx.lineTo(x + cx + 4.5, y);
        ctx.lineTo(x + cx + 1.5, y + h);
        ctx.lineTo(x + cx - 3, y + h);
        ctx.closePath();
        ctx.fill();
      }
      // Glossy sugar highlight along top
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.fillRect(x, y + 1, w, 2);
      ctx.restore();
      ctx.strokeStyle = '#381529';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.stroke();
      break;
    }

    case 'marshmallow': {
      // Pillowy 3D bouncy pastel marshmallow with rosy bounce glow!
      const mg = ctx.createLinearGradient(0, y, 0, y + h);
      mg.addColorStop(0, '#ffffff');
      mg.addColorStop(0.65, '#ffe8f2');
      mg.addColorStop(1, '#d9b2cc');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 4);
      ctx.fill();
      ctx.strokeStyle = '#6e4568';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      // Cute animated pink bounce arrows
      const bob = Math.sin(time * 5) * 0.8;
      const mx = x + w / 2;
      ctx.fillStyle = '#ff5c93';
      ctx.beginPath();
      ctx.moveTo(mx, y + 2 + bob);
      ctx.lineTo(mx - 4, y + 6 + bob);
      ctx.lineTo(mx + 4, y + 6 + bob);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'ice': {
      // Translucent multi-layered glacial crystal ice with diagonal sheen & hanging icicles!
      const ig = ctx.createLinearGradient(0, y, 0, y + Math.min(36, h));
      ig.addColorStop(0, '#dcf8ff');
      ig.addColorStop(0.25, '#80d4fa');
      ig.addColorStop(0.7, '#347ec2');
      ig.addColorStop(1, '#1a457a');
      ctx.fillStyle = ig;
      ctx.fillRect(x, y, w, h);

      // Specular crystalline diagonal streaks
      ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
      for (let ix = x + 6; ix < x + w - 8; ix += 18) {
        ctx.beginPath();
        ctx.moveTo(ix, y + 1);
        ctx.lineTo(ix + 5, y + 1);
        ctx.lineTo(ix - 2, y + Math.min(10, h - 1));
        ctx.lineTo(ix - 5, y + Math.min(10, h - 1));
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x, y, w, 1.5);
      // Frosted speed-chute directional shimmer arrows!
      if (p.conveyorVx) {
        const dir = Math.sign(p.conveyorVx);
        const shift = ((time * 36 * dir) % 16 + 16) % 16;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
        for (let cx = x + shift; cx < x + w - 6; cx += 16) {
          ctx.beginPath();
          ctx.moveTo(cx, y + 3);
          ctx.lineTo(cx + dir * 4, y + 5.5);
          ctx.lineTo(cx, y + 8);
          ctx.closePath();
          ctx.fill();
        }
      }
      // Fragile frost-ice crystalline crack indicator!
      if (p.fragile) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x + w * 0.3, y + 1);
        ctx.lineTo(x + w * 0.42, y + h * 0.55);
        ctx.lineTo(x + w * 0.36, y + h - 1);
        ctx.moveTo(x + w * 0.7, y + 1);
        ctx.lineTo(x + w * 0.62, y + h * 0.6);
        ctx.stroke();
      }
      // Hanging crystal icicles if floating ice floe
      if (h < 18) {
        for (let ix = x + 5; ix < x + w - 5; ix += 11) {
          const drop = 3 + (Math.abs(Math.floor(ix)) % 4);
          ctx.fillStyle = 'rgba(165, 234, 255, 0.8)';
          ctx.beginPath();
          ctx.moveTo(ix - 2, y + h);
          ctx.lineTo(ix, y + h + drop);
          ctx.lineTo(ix + 2, y + h);
          ctx.fill();
        }
      }
      break;
    }

    case 'roof': {
      // Shingled alpine holiday roof with thick snow drift & warm eaves!
      ctx.fillStyle = '#4f1b28';
      ctx.fillRect(x, y + 2, w, h - 2);
      ctx.fillStyle = '#822839';
      for (let rx = x + 1; rx < x + w - 3; rx += 7) {
        ctx.fillRect(rx, y + 3.5, 5.5, Math.max(2, h - 5));
      }
      ctx.fillStyle = '#cce4fa';
      ctx.fillRect(x - 1, y + 1.5, w + 2, 2.5);
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(x - 1, y - 0.5, w + 2, 2.5);
      break;
    }

    case 'aurora': {
      // Luminous ethereal starlight aurora platform casting real dynamic glow!
      const pulse = 0.82 + 0.18 * Math.sin(time * 2.8 + p.x * 0.03);
      const ag = ctx.createLinearGradient(x, y, x + w, y);
      ag.addColorStop(0, '#4be8b8');
      ag.addColorStop(0.5, '#7ce4ff');
      ag.addColorStop(1, '#c48aff');
      ctx.save();
      ctx.globalAlpha = pulse;
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 3);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + 2, y + 0.5, w - 4, 1.5);
      ctx.restore();
      if (lighting) {
        lighting.addLight({
          x: x + w / 2,
          y: y + h / 2,
          radius: Math.max(30, w * 0.55),
          color: '#6df5d4',
          intensity: 0.32 * pulse,
        });
      }
      break;
    }

    case 'train': {
      // Festive Christmas Express Carriage — alternating crimson & holly-green lacquer,
      // pine garlands, twinkling fairy lights, wreaths, cozy glowing windows & Santa's Steam Locomotive!
      const isLocomotive = p.x > 2050;
      const isCaboose = p.x < 40;
      const isGreenCar = !isLocomotive && !isCaboose && Math.floor(p.x / 260) % 2 === 1;

      ctx.fillStyle = '#18101c';
      ctx.fillRect(x, y + 2, w, h - 2);
      const tg = ctx.createLinearGradient(0, y + 4, 0, y + h);
      if (isGreenCar) {
        tg.addColorStop(0, '#1e7a50');
        tg.addColorStop(0.6, '#135437');
        tg.addColorStop(1, '#0c3322');
      } else {
        tg.addColorStop(0, '#cc293a');
        tg.addColorStop(0.6, '#911928');
        tg.addColorStop(1, '#540e1a');
      }
      ctx.fillStyle = tg;
      ctx.fillRect(x + 1, y + 4, w - 2, h - 6);

      // Candy-cane striped peppermint corner pillars on both ends of every carriage!
      for (const px of [x + 1, x + w - 5]) {
        for (let sy = y + 5; sy < y + h - 4; sy += 4) {
          ctx.fillStyle = Math.floor((sy - y) / 4) % 2 === 0 ? '#ffffff' : '#e6394c';
          ctx.fillRect(px, sy, 4, Math.min(4, y + h - 4 - sy));
        }
      }

      // Gleaming antique-gold filigree trim & lower festive skirting
      ctx.fillStyle = '#ffd966';
      ctx.fillRect(x + 1, y + 4.5, w - 2, 1.8);
      ctx.fillRect(x + 1, y + h - 5, w - 2, 1.8);
      // Tiny golden snowflake emblem stars along lower panel
      ctx.fillStyle = 'rgba(255, 224, 125, 0.72)';
      for (let ex = x + 16; ex < x + w - 16; ex += 28) {
        ctx.fillRect(ex, y + h - 9, 2, 2);
        ctx.fillRect(ex - 1, y + h - 8, 4, 0.8);
      }

      // Rounded snowy carriage roof with draped evergreen pine garland & twinkling Christmas lights!
      ctx.fillStyle = '#252e45';
      ctx.fillRect(x - 2, y + 1, w + 4, 3.5);
      ctx.fillStyle = '#f2f9ff';
      ctx.fillRect(x - 1, y - 0.5, w + 2, 2.2);

      // Draped scalloped evergreen garland along carriage eave
      ctx.strokeStyle = '#186b45';
      ctx.lineWidth = 2.4;
      for (let gx = x + 6; gx < x + w - 14; gx += 20) {
        const gw = Math.min(20, x + w - 6 - gx);
        ctx.beginPath();
        ctx.moveTo(gx, y + 5.2);
        ctx.quadraticCurveTo(gx + gw / 2, y + 9.4, gx + gw, y + 5.2);
        ctx.stroke();
      }
      drawPixelStringLights(ctx, x + 5, y + 5.5, x + w - 5, y + 5.5, time, 2.8);

      // Warm illuminated Victorian carriage windows with mini Christmas trees & wreaths between panes!
      if (h >= 24) {
        const winEnd = isLocomotive ? x + w - 76 : x + w - 18;
        let winIdx = 0;
        for (let wx = x + 13; wx < winEnd; wx += 26) {
          // Brass-framed arched carriage window
          ctx.fillStyle = '#2e1612';
          ctx.beginPath();
          ctx.roundRect(wx - 1.5, y + 9.5, 16, 13, [4, 4, 1, 1]);
          ctx.fill();
          ctx.strokeStyle = '#e8ba4d';
          ctx.lineWidth = 0.8;
          ctx.stroke();

          const wg = ctx.createLinearGradient(0, y + 10.5, 0, y + 21.5);
          wg.addColorStop(0, '#fff7c8');
          wg.addColorStop(1, '#ffb84d');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.roundRect(wx, y + 10.5, 13, 11, [3, 3, 0, 0]);
          ctx.fill();

          // Cozy mini Christmas tree silhouette inside alternating passenger windows!
          if (winIdx % 2 === 0) {
            ctx.fillStyle = '#196644';
            ctx.beginPath();
            ctx.moveTo(wx + 6.5, y + 12.5);
            ctx.lineTo(wx + 3, y + 21);
            ctx.lineTo(wx + 10, y + 21);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#ffe878';
            ctx.fillRect(wx + 5.8, y + 11.5, 1.5, 1.5);
          }

          // Festive velvet curtains inside window corners
          ctx.fillStyle = isGreenCar ? '#b82534' : '#166341';
          ctx.fillRect(wx, y + 10.5, 2.4, 5.5);
          ctx.fillRect(wx + 10.6, y + 10.5, 2.4, 5.5);

          // Tiny holly wreath with red bow hung on pillar between windows!
          if (wx + 24 < winEnd) {
            const wrx = wx + 19.5;
            const wry = y + 16;
            ctx.fillStyle = '#1b7a4f';
            ctx.beginPath();
            ctx.arc(wrx, wry, 3.2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = isGreenCar ? '#135437' : '#911928';
            ctx.beginPath();
            ctx.arc(wrx, wry, 1.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ff4d5c';
            ctx.fillRect(wrx - 1.2, wry - 3.8, 2.4, 1.6);
          }

          if (lighting) {
            lighting.addLight({
              x: wx + 6.5,
              y: y + 16,
              radius: 28,
              color: '#ffcf6b',
              intensity: 0.42,
            });
          }
          winIdx++;
        }
      }

      // Cozy Holiday Caboose Rear Balcony & Glowing Lantern!
      if (isCaboose) {
        ctx.strokeStyle = '#ffd966';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(x - 6, y + 10, 7, h - 14);
        ctx.fillStyle = '#ffe585';
        ctx.fillRect(x - 8, y + 12, 4, 6);
        if (lighting) {
          lighting.addLight({ x: x - 6, y: y + 15, radius: 34, color: '#ffcf6b', intensity: 0.58 });
        }
      }

      // GRAND CHRISTMAS STEAM LOCOMOTIVE ENGINE on the front carriage!
      if (isLocomotive) {
        // Gleaming Crimson & Evergreen Boiler Nose + Brass Bands
        ctx.fillStyle = '#24141c';
        ctx.fillRect(x + w - 72, y + 3, 72, h - 7);
        const bg = ctx.createLinearGradient(0, y + 4, 0, y + h - 4);
        bg.addColorStop(0, '#c92638');
        bg.addColorStop(0.55, '#8c1726');
        bg.addColorStop(1, '#144732');
        ctx.fillStyle = bg;
        ctx.fillRect(x + w - 70, y + 5, 68, h - 10);
        // Brass boiler rings
        ctx.fillStyle = '#ffd966';
        ctx.fillRect(x + w - 58, y + 5, 2.5, h - 10);
        ctx.fillRect(x + w - 36, y + 5, 2.5, h - 10);
        ctx.fillRect(x + w - 14, y + 5, 2.5, h - 10);

        // Flared iron & gold smokestack with holly band
        ctx.fillStyle = '#1f2638';
        ctx.fillRect(x + w - 34, y - 16, 12, 18);
        ctx.fillStyle = '#e8ba4d';
        ctx.fillRect(x + w - 37, y - 19, 18, 3.5);
        ctx.fillStyle = '#d93240';
        ctx.fillRect(x + w - 34, y - 13, 12, 2.2);

        // Gleaming brass steam dome + Christmas golden bell!
        ctx.fillStyle = '#e8ba4d';
        ctx.beginPath();
        ctx.arc(x + w - 56, y + 2, 8.5, Math.PI, 0);
        ctx.fill();
        ctx.fillStyle = '#fff1a6';
        ctx.beginPath();
        ctx.arc(x + w - 42, y - 2, 3.2, Math.PI, 0);
        ctx.fill();

        // Animated billowing snow-white steam plume sprinkled with golden holiday stardust!
        for (let s = 0; s < 6; s++) {
          const st = (time * 2.1 + s * 0.2) % 1;
          ctx.globalAlpha = (1 - st) * 0.5;
          ctx.fillStyle = '#e8f6ff';
          ctx.beginPath();
          ctx.arc(x + w - 28 - st * 68, y - 21 - st * 20, 4 + st * 9.5, 0, Math.PI * 2);
          ctx.fill();
          if (s % 2 === 0) {
            ctx.fillStyle = '#ffe585';
            ctx.fillRect(x + w - 28 - st * 62, y - 20 - st * 18 + Math.sin(time * 6 + s) * 3, 1.8, 1.8);
          }
        }
        ctx.globalAlpha = 1;

        // BIG FESTIVE CHRISTMAS WREATH & RED BOW mounted right on the front boiler nose!
        const nwx = x + w - 6;
        const nwy = y + 28;
        ctx.fillStyle = '#19784c';
        ctx.beginPath();
        ctx.arc(nwx, nwy, 7.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#8c1726';
        ctx.beginPath();
        ctx.arc(nwx, nwy, 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ff4255';
        ctx.fillRect(nwx - 3.5, nwy - 8, 7, 3);
        ctx.fillStyle = '#ffe078';
        ctx.fillRect(nwx - 5, nwy + 1, 1.6, 1.6);
        ctx.fillRect(nwx + 3.5, nwy - 2, 1.6, 1.6);
        ctx.fillRect(nwx, nwy + 4.5, 1.6, 1.6);

        // Radiant golden headlamp & PEPPERMINT CANDY-STRIPED COWCATCHER!
        ctx.fillStyle = '#ffd966';
        ctx.fillRect(x + w - 4, y + 10, 5, 9);
        ctx.fillStyle = '#fff9d6';
        ctx.fillRect(x + w - 2, y + 11.5, 4, 6);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x + w, y + h - 16);
        ctx.lineTo(x + w + 16, y + h);
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
        ctx.clip();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x + w, y + h - 16, 16, 16);
        ctx.fillStyle = '#d93240';
        for (let ci = 0; ci < 16; ci += 5) {
          ctx.fillRect(x + w + ci, y + h - 16, 2.5, 16);
        }
        ctx.restore();
        ctx.strokeStyle = '#ffd966';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x + w, y + h - 16);
        ctx.lineTo(x + w + 16, y + h);
        ctx.lineTo(x + w, y + h);
        ctx.closePath();
        ctx.stroke();

        if (lighting) {
          lighting.addLight({ x: x + w - 1, y: y + 14.5, radius: 74, color: '#ffe894', intensity: 0.85 });
          lighting.addCone({
            x: x + w + 2,
            y: y + 14.5,
            widthTop: 8,
            widthBottom: 50,
            height: 108,
            angle: -Math.PI / 2,
            color: '#ffe899',
            alpha: 0.28,
          });
        }
      }
      break;
    }

    case 'street': {
      // Quiet snowy suburban sidewalk & dark frosty tarmac
      ctx.fillStyle = '#242b3d';
      ctx.fillRect(x, y + 4, w, h - 4);
      ctx.fillStyle = '#3c4761';
      ctx.fillRect(x, y + 4, w, 3);
      ctx.fillStyle = '#cce4fa';
      ctx.fillRect(x, y + 2, w, 2.5);
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(x, y - 0.5, w, 3);
      break;
    }

    case 'hedge': {
      ctx.fillStyle = '#0f3829';
      ctx.fillRect(x, y + 2, w, h - 2);
      for (let hx = x + 4; hx < x + w - 2; hx += 7) {
        ctx.fillStyle = '#1f6e4e';
        ctx.beginPath();
        ctx.arc(hx, y + 5, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(x, y - 0.5, w, 2.5);
      ctx.fillStyle = '#ff4d5a';
      for (let bx = x + 6; bx < x + w - 4; bx += 12) {
        ctx.fillRect(bx, y + 4.5, 1.8, 1.8);
      }
      break;
    }
  }
}

// =========================================================================
// HANDCRAFTED ARCHITECTURE, TREES & PROPS WITH DYNAMIC LIGHTING
// =========================================================================
export function renderDecoration(
  ctx: CanvasRenderingContext2D,
  d: DecorationDef,
  camX: number,
  camY: number,
  time: number,
  reducedEffects: boolean,
  lighting?: LightingEngine
): void {
  const x = d.x - camX;
  const y = d.y - camY;
  if (x < -150 || x > NATIVE_W + 150 || y < -150 || y > NATIVE_H + 100) return;

  const atlas = getSpriteAtlas();

  switch (d.kind) {
    case 'pine_tree':
      drawPineTree(ctx, x, y, 30, 42, time, true);
      break;
    case 'giant_pine':
      drawPineTree(ctx, x, y, 52, 78, time, true);
      break;
    case 'lamp':
      drawLampPost(ctx, x, y, time, reducedEffects, lighting);
      break;
    case 'snowman':
      ctx.drawImage(atlas.snowman, x - 9, y - 20, 18, 20);
      break;
    case 'candy_tree':
      drawCandyTree(ctx, x, y);
      break;
    case 'ginger_house':
      drawGingerbreadHouse(ctx, x, y, time, lighting);
      break;
    case 'ice_crystal':
      drawIceCrystal(ctx, x, y, time, lighting);
      break;
    case 'frozen_waterfall':
      drawFrozenWaterfall(ctx, x, y, time);
      break;
    case 'village_house':
      drawVillageHouse(ctx, x, y, d.variant ?? 0, time, reducedEffects, lighting);
      break;
    case 'market_stall':
      drawMarketStall(ctx, x, y, time, lighting);
      break;
    case 'star_arch':
      drawStarArch(ctx, x, y, time, lighting);
      break;
    case 'suburban_house':
      drawSuburbanHouse(ctx, x, y, d.variant ?? 0, time, false, lighting);
      break;
    case 'boy_house':
      drawSuburbanHouse(ctx, x, y, 2, time, true, lighting);
      break;
    case 'snowy_car':
      drawSnowyCar(ctx, x, y, d.variant ?? 0);
      break;
    case 'mailbox':
      ctx.fillStyle = '#472c20';
      ctx.fillRect(x, y - 13, 2.2, 13);
      ctx.fillStyle = '#c93440';
      ctx.beginPath();
      ctx.roundRect(x - 4.5, y - 17, 11, 5.5, 2);
      ctx.fill();
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(x - 4.5, y - 18, 11, 2);
      break;
    case 'fence':
      ctx.fillStyle = '#5e3824';
      ctx.fillRect(x, y - 10, 34, 2);
      ctx.fillRect(x, y - 5, 34, 2);
      for (let fx = 0; fx <= 30; fx += 7.5) {
        ctx.fillStyle = '#875438';
        ctx.fillRect(x + fx, y - 13.5, 3, 13.5);
        ctx.fillStyle = '#f5faff';
        ctx.fillRect(x + fx, y - 14.5, 3, 2);
      }
      break;
    case 'wreath_post':
      ctx.fillStyle = '#542e1c';
      ctx.fillRect(x - 1, y - 26, 3, 26);
      ctx.fillStyle = '#1f7a4d';
      ctx.beginPath();
      ctx.arc(x + 0.5, y - 19, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#142440';
      ctx.beginPath();
      ctx.arc(x + 0.5, y - 19, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e63946';
      ctx.fillRect(x - 1, y - 24, 3, 2);
      break;
    case 'signpost':
      ctx.fillStyle = '#542f1c';
      ctx.fillRect(x - 1, y - 20, 3, 20);
      ctx.fillStyle = '#995c36';
      ctx.beginPath();
      ctx.roundRect(x - 11, y - 24, 24, 9, 1.5);
      ctx.fill();
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(x - 11, y - 25, 24, 2);
      break;
    case 'forest_critter':
      if ((d.variant ?? 0) % 2 === 0) {
        ctx.drawImage(atlas.fox, x - 8, y - 10, 16, 10);
      } else {
        ctx.drawImage(atlas.owl, x - 5.5, y - 10 + Math.sin(time * 2 + d.x) * 0.5, 11, 10);
      }
      break;
    case 'villager_npc': {
      const elfPair = atlas.npcElves[(d.variant ?? 0) % atlas.npcElves.length];
      const frame = Math.floor(time * 2.5 + d.x) % 2;
      ctx.drawImage(elfPair[frame], x - 9, y - 22, 18, 22);
      break;
    }
    case 'train_wheel': {
      // Festive crimson-spoked & antique-gold rimmed holiday locomotive wheels + rail sparkles!
      const spin = time * 15;
      ctx.fillStyle = '#261420';
      ctx.beginPath();
      ctx.arc(x, y, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#a81f30';
      ctx.beginPath();
      ctx.arc(x, y, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffd966';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y, 5.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#fff0a8';
      ctx.lineWidth = 1.1;
      for (let s = 0; s < 3; s++) {
        const a = spin + (s * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(x - Math.cos(a) * 5.2, y - Math.sin(a) * 5.2);
        ctx.lineTo(x + Math.cos(a) * 5.2, y + Math.sin(a) * 5.2);
        ctx.stroke();
      }
      ctx.fillStyle = '#ffe585';
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      // Subtle golden friction sparkle where wheel meets frosty rail!
      if (Math.sin(time * 18 + x) > 0.45) {
        ctx.fillStyle = '#fff3b0';
        ctx.fillRect(x - 6 - ((time * 30 + x) % 6), y + 5.5, 2, 1.2);
      }
      break;
    }
  }
}

export function drawPineTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  w: number,
  h: number,
  time: number,
  decorated: boolean
): void {
  // Subtle wind sway at treetop
  const sway = Math.sin(time * 1.4 + cx * 0.04) * 1.2;

  // Textured bark trunk with grounding shadow
  ctx.fillStyle = 'rgba(8, 14, 30, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY, w * 0.38, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const tw0 = Math.max(4, w * 0.17);
  ctx.fillStyle = '#3b2013';
  ctx.fillRect(cx - tw0 / 2, baseY - h * 0.24, tw0, h * 0.24);
  ctx.fillStyle = '#5c341f';
  ctx.fillRect(cx - tw0 / 2 + 1, baseY - h * 0.24, tw0 * 0.45, h * 0.24);

  // 4 layered scalloped evergreen tiers with rich moonlit snow drifts
  const tiers = 4;
  for (let t = 0; t < tiers; t++) {
    const frac = t / (tiers - 1);
    const ty = baseY - h * 0.16 - t * (h * 0.21);
    const tw = w * (1 - t * 0.19);
    const th = h * 0.32;
    const tipX = cx + sway * (0.25 + frac * 0.75);

    // Deep pine shadow bough
    ctx.fillStyle = '#0c3329';
    ctx.beginPath();
    ctx.moveTo(tipX, ty - th);
    ctx.lineTo(cx - tw / 2, ty);
    ctx.lineTo(cx + tw / 2, ty);
    ctx.closePath();
    ctx.fill();

    // Rich emerald sunlit/moonlit right half
    ctx.fillStyle = '#1b634a';
    ctx.beginPath();
    ctx.moveTo(tipX, ty - th);
    ctx.lineTo(cx - tw * 0.1, ty - 1);
    ctx.lineTo(cx + tw / 2 - 1.5, ty - 1);
    ctx.closePath();
    ctx.fill();

    // Soft sculpted snow drift resting along upper boughs
    ctx.fillStyle = '#c5e2fa';
    ctx.beginPath();
    ctx.moveTo(tipX, ty - th);
    ctx.lineTo(cx - tw * 0.34, ty - th * 0.38);
    ctx.lineTo(cx, ty - th * 0.48);
    ctx.lineTo(cx + tw * 0.36, ty - th * 0.34);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#f5faff';
    ctx.beginPath();
    ctx.moveTo(tipX, ty - th);
    ctx.lineTo(cx - tw * 0.24, ty - th * 0.52);
    ctx.lineTo(cx + tw * 0.28, ty - th * 0.48);
    ctx.closePath();
    ctx.fill();
  }

  if (decorated) {
    const colors = ['#ff6b6b', '#ffe078', '#7ce6ff'];
    for (let i = 0; i < 5; i++) {
      const ox = cx + (i % 2 === 0 ? -1 : 1) * (w * 0.13 + i * 1.4);
      const oy = baseY - h * (0.28 + i * 0.13);
      ctx.globalAlpha = 0.72 + 0.28 * Math.sin(time * 3.8 + i * 1.7 + cx);
      ctx.fillStyle = colors[i % colors.length];
      ctx.beginPath();
      ctx.arc(ox, oy, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export function drawVillageChristmasTree(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  time: number,
  design: TreeDesign,
  _reducedEffects: boolean,
  lighting?: LightingEngine
): void {
  const w = 74;
  const h = 98;

  // Grounding snow shadow & festive wrapped presents piled beneath the giant tree!
  ctx.fillStyle = 'rgba(8, 14, 30, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 1, 36, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4f2a16';
  ctx.fillRect(cx - 5.5, baseY - 15, 11, 15);

  // 5 lush layered bough tiers
  for (let t = 0; t < 5; t++) {
    const ty = baseY - 12 - t * 17;
    const tw = w * (1 - t * 0.165);
    const th = 27;

    ctx.fillStyle = '#0c3629';
    ctx.beginPath();
    ctx.moveTo(cx, ty - th);
    ctx.lineTo(cx - tw / 2, ty);
    ctx.lineTo(cx + tw / 2, ty);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e6e4d';
    ctx.beginPath();
    ctx.moveTo(cx, ty - th);
    ctx.lineTo(cx - tw * 0.15, ty - 1.5);
    ctx.lineTo(cx + tw / 2 - 2, ty - 1.5);
    ctx.closePath();
    ctx.fill();

    // Subtle snow frosting on tips
    ctx.fillStyle = '#e3f4ff';
    ctx.fillRect(cx - tw * 0.42, ty - 3, 6, 2);
    ctx.fillRect(cx + tw * 0.28, ty - 3, 6, 2);
  }

  // Draped festive garlands
  if (design.garlandColor !== 'none') {
    const gCol =
      design.garlandColor === 'gold'
        ? '#ffe078'
        : design.garlandColor === 'red'
          ? '#eb4956'
          : '#e0f2ff';
    for (let t = 0; t < 4; t++) {
      const ty = baseY - 20 - t * 16;
      const half = 25 - t * 4.8;
      ctx.strokeStyle = gCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - half, ty);
      ctx.quadraticCurveTo(cx, ty + 6.5, cx + half, ty - 1.5);
      ctx.stroke();
    }
  }

  // Twinkling fairy lights + real ambient tree illumination on the snowy square!
  if (design.lightsStyle !== 'none') {
    const palettes: Record<string, string[]> = {
      warm: ['#ffe078', '#ffbe55', '#fff4bf'],
      rainbow: ['#ff5c6c', '#ffe078', '#55f2b4', '#7ce6ff', '#c98aff'],
      aurora: ['#55f2b4', '#7ce6ff', '#be82ff'],
    };
    const cols = palettes[design.lightsStyle] ?? palettes.warm;
    for (let i = 0; i < 18; i++) {
      const row = Math.floor(i / 4);
      const frac = ((i % 4) + 0.5) / 4 - 0.5;
      const lx = cx + frac * (50 - row * 9);
      const ly = baseY - 19 - row * 16 + Math.sin(i * 1.4) * 2.5;
      const tw = 0.62 + 0.38 * Math.sin(time * 4 + i * 1.2);
      ctx.globalAlpha = tw * 0.35;
      ctx.fillStyle = cols[i % cols.length];
      ctx.beginPath();
      ctx.arc(lx, ly, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = tw;
      ctx.fillRect(lx - 0.8, ly - 0.8, 1.6, 1.6);
    }
    ctx.globalAlpha = 1;

    if (lighting) {
      const treeGlowCol = design.lightsStyle === 'aurora' ? '#7af5d8' : '#ffd873';
      lighting.addLight({
        x: cx,
        y: baseY - 46,
        radius: 92,
        color: treeGlowCol,
        intensity: 0.65,
        flicker: 2.2,
      });
    }
  }

  // Player-placed ornaments with glossy catchlights
  for (const orn of design.ornaments) {
    const ox = cx - w / 2 + orn.x * w;
    const oy = baseY - h + orn.y * h;
    switch (orn.kind) {
      case 'bauble_red':
        ctx.fillStyle = '#e83848';
        ctx.beginPath();
        ctx.arc(ox, oy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ox - 1, oy - 1, 0.9, 0.9);
        break;
      case 'bauble_gold':
        ctx.fillStyle = '#ffe070';
        ctx.beginPath();
        ctx.arc(ox, oy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ox - 1, oy - 1, 0.9, 0.9);
        break;
      case 'bauble_cyan':
        ctx.fillStyle = '#6fe3ff';
        ctx.beginPath();
        ctx.arc(ox, oy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ox - 1, oy - 1, 0.9, 0.9);
        break;
      case 'bauble_purple':
        ctx.fillStyle = '#c27dff';
        ctx.beginPath();
        ctx.arc(ox, oy, 2.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      case 'candy':
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ox - 0.8, oy - 2.5, 1.8, 5);
        ctx.fillStyle = '#e63946';
        ctx.fillRect(ox - 0.8, oy - 1.5, 1.8, 1.1);
        ctx.fillRect(ox - 0.8, oy + 0.8, 1.8, 1.1);
        break;
      case 'bell':
        ctx.fillStyle = '#ffd966';
        ctx.beginPath();
        ctx.arc(ox, oy, 2, Math.PI, 0);
        ctx.lineTo(ox + 2.5, oy + 2);
        ctx.lineTo(ox - 2.5, oy + 2);
        ctx.closePath();
        ctx.fill();
        break;
      case 'bow':
        ctx.fillStyle = '#ff4d6d';
        ctx.fillRect(ox - 2.6, oy - 1.2, 5.2, 2.4);
        ctx.fillStyle = '#ffd966';
        ctx.fillRect(ox - 0.6, oy - 1.2, 1.2, 2.4);
        break;
    }
  }

  // Radiant Golden Star Topper
  if (design.hasStar) {
    const sy = baseY - h + 3;
    const atlas = getSpriteAtlas();
    ctx.drawImage(atlas.gifts.star, cx - 7, sy - 7, 14, 14);
    if (lighting) {
      lighting.addLight({ x: cx, y: sy, radius: 42, color: '#ffe680', intensity: 0.72, flicker: 3.1 });
    }
  }

  // Little colorful presents nestled at base of tree
  const atlas = getSpriteAtlas();
  ctx.drawImage(atlas.gifts.small[0], cx - 22, baseY - 10, 11, 10);
  ctx.drawImage(atlas.gifts.large, cx - 10, baseY - 12, 13, 12);
  ctx.drawImage(atlas.gifts.small[2], cx + 8, baseY - 10, 11, 10);
}

export function drawLampPost(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  time: number,
  _reducedEffects: boolean,
  lighting?: LightingEngine
): void {
  // Wrought-iron Victorian Christmas lamppost
  ctx.fillStyle = '#1b2438';
  ctx.fillRect(x - 1.2, baseY - 36, 2.4, 36);
  ctx.fillRect(x - 3.5, baseY - 3.5, 7, 3.5);
  // Decorative curved iron bracket & lantern housing
  ctx.fillRect(x - 4.5, baseY - 38, 9, 2);
  ctx.fillStyle = '#2d3a54';
  ctx.beginPath();
  ctx.moveTo(x - 4.5, baseY - 38);
  ctx.lineTo(x, baseY - 42);
  ctx.lineTo(x + 4.5, baseY - 38);
  ctx.fill();
  // Snow puff on lamp cap
  ctx.fillStyle = '#f5faff';
  ctx.fillRect(x - 3.5, baseY - 40, 7, 1.5);

  // Warm lantern flame core
  const flicker = 0.92 + 0.08 * Math.sin(time * 6.5 + x);
  ctx.fillStyle = '#ffe899';
  ctx.fillRect(x - 2.6, baseY - 36, 5.2, 6);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 1.2, baseY - 34.5, 2.4, 3);
  // Festive holly wreath + crimson ribbon around post
  ctx.fillStyle = '#258a58';
  ctx.fillRect(x - 2.5, baseY - 28, 5, 3);
  ctx.fillStyle = '#e03b48';
  ctx.fillRect(x - 1.5, baseY - 27, 3, 2);

  if (lighting) {
    lighting.addLight({
      x,
      y: baseY - 33,
      radius: 56,
      color: '#ffd275',
      intensity: 0.7 * flicker,
      flicker: x * 0.1,
    });
    lighting.addCone({
      x,
      y: baseY - 30,
      widthTop: 6,
      widthBottom: 34,
      height: 36,
      color: '#ffdb8a',
      alpha: 0.14 * flicker,
    });
  }
}

function drawCandyTree(ctx: CanvasRenderingContext2D, x: number, baseY: number): void {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 2, baseY - 32, 4.5, 32);
  ctx.fillStyle = '#e6394c';
  for (let y = baseY - 30; y < baseY; y += 6) {
    ctx.fillRect(x - 2, y, 4.5, 2.2);
  }
  ctx.fillStyle = '#ff6699';
  ctx.beginPath();
  ctx.arc(x, baseY - 36, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fff5fa';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(x, baseY - 36, 7.2, 0.2, Math.PI * 1.65);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x - 4, baseY - 40, 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawGingerbreadHouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  time: number,
  lighting?: LightingEngine
): void {
  const w = 56;
  const h = 38;
  ctx.fillStyle = '#9e5229';
  ctx.fillRect(x, baseY - h, w, h);
  ctx.fillStyle = '#733719';
  ctx.fillRect(x, baseY - h, 5, h);
  // Icing corner trim
  ctx.fillStyle = '#fff5f8';
  ctx.fillRect(x, baseY - h, 2.5, h);
  ctx.fillRect(x + w - 2.5, baseY - h, 2.5, h);
  // Frosted gingerbread gable roof
  ctx.fillStyle = '#fff5f8';
  ctx.beginPath();
  ctx.moveTo(x - 6, baseY - h + 2);
  ctx.lineTo(x + w / 2, baseY - h - 20);
  ctx.lineTo(x + w + 6, baseY - h + 2);
  ctx.closePath();
  ctx.fill();
  // Door & glowing butterscotch window
  ctx.fillStyle = '#5c2414';
  ctx.beginPath();
  ctx.roundRect(x + 9, baseY - 20, 12, 20, [5, 5, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#ffe178';
  ctx.fillRect(x + 30, baseY - 24, 15, 13);
  ctx.strokeStyle = '#fff5f8';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x + 30, baseY - 24, 15, 13);
  if (lighting) {
    lighting.addLight({ x: x + 37, y: baseY - 17, radius: 36, color: '#ffcf6b', intensity: 0.55 });
  }
  drawPixelStringLights(ctx, x - 4, baseY - h + 2, x + w + 4, baseY - h + 2, time, 3);
}

function drawIceCrystal(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  time: number,
  lighting?: LightingEngine
): void {
  const shimmer = 0.82 + 0.18 * Math.sin(time * 2.8 + x);
  ctx.save();
  ctx.globalAlpha = shimmer;
  const g = ctx.createLinearGradient(x, baseY - 26, x, baseY);
  g.addColorStop(0, '#e8fcff');
  g.addColorStop(0.45, '#70d6ff');
  g.addColorStop(1, '#266eb5');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(x, baseY - 26);
  ctx.lineTo(x - 7, baseY - 9);
  ctx.lineTo(x - 4, baseY);
  ctx.lineTo(x + 5, baseY);
  ctx.lineTo(x + 7.5, baseY - 10);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  ctx.moveTo(x, baseY - 26);
  ctx.lineTo(x - 2, baseY - 8);
  ctx.lineTo(x + 1, baseY - 6);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  if (lighting) {
    lighting.addLight({ x, y: baseY - 12, radius: 28, color: '#80e5ff', intensity: 0.36 * shimmer });
  }
}

function drawFrozenWaterfall(ctx: CanvasRenderingContext2D, x: number, baseY: number, time: number): void {
  const g = ctx.createLinearGradient(x, baseY - 94, x + 28, baseY);
  g.addColorStop(0, '#a6ecff');
  g.addColorStop(0.5, '#4da8e0');
  g.addColorStop(1, '#256099');
  ctx.fillStyle = g;
  ctx.fillRect(x, baseY - 94, 28, 94);
  ctx.fillStyle = 'rgba(235, 252, 255, 0.55)';
  for (let i = 0; i < 8; i++) {
    const sy = baseY - 92 + ((time * 22 + i * 13) % 90);
    ctx.fillRect(x + 4 + (i % 4) * 5.5, sy, 2, 10);
  }
}

export function drawVillageHouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  variant: number,
  time: number,
  _reducedEffects: boolean,
  lighting?: LightingEngine
): void {
  const w = 68;
  const h = 44;
  const wallThemes = [
    { wall: '#78462d', shade: '#522c1a', roof: '#4f1e29' },
    { wall: '#4d3d61', shade: '#332542', roof: '#2d3b59' },
    { wall: '#2e5952', shade: '#1c3b36', roof: '#592330' },
    { wall: '#733842', shade: '#4d222b', roof: '#283d4f' },
  ];
  const th = wallThemes[variant % wallThemes.length];

  // Grounding snow shadow
  ctx.fillStyle = 'rgba(8, 14, 30, 0.32)';
  ctx.fillRect(x - 3, baseY - 1, w + 6, 3);

  // Stone chimney with snow rim
  ctx.fillStyle = '#4e4252';
  ctx.fillRect(x + w - 17, baseY - h - 20, 10, 22);
  ctx.fillStyle = '#6b5c70';
  ctx.fillRect(x + w - 16, baseY - h - 18, 4, 16);
  ctx.fillStyle = '#f2f9ff';
  ctx.fillRect(x + w - 18, baseY - h - 21.5, 12, 2.5);

  // Stone foundation base + textured timber walls
  ctx.fillStyle = th.wall;
  ctx.fillRect(x, baseY - h, w, h);
  ctx.fillStyle = th.shade;
  ctx.fillRect(x, baseY - h, 6, h); // side ambient shade
  ctx.fillStyle = '#4f4a5c';
  ctx.fillRect(x, baseY - 6, w, 6); // stone footing

  // Half-timber architectural beams
  ctx.fillStyle = '#2e1810';
  ctx.fillRect(x, baseY - h, 3, h);
  ctx.fillRect(x + w - 3, baseY - h, 3, h);
  ctx.fillRect(x, baseY - h, w, 2.5);
  ctx.fillRect(x + 28, baseY - h, 2.5, h);

  // Steep alpine snow-packed roof with deep overhanging eaves
  ctx.fillStyle = th.roof;
  ctx.beginPath();
  ctx.moveTo(x - 7, baseY - h + 3);
  ctx.lineTo(x + w / 2, baseY - h - 24);
  ctx.lineTo(x + w + 7, baseY - h + 3);
  ctx.closePath();
  ctx.fill();

  // Sculpted thick snow blanket on roof
  ctx.fillStyle = '#c2ddf7';
  ctx.beginPath();
  ctx.moveTo(x - 7, baseY - h + 1);
  ctx.lineTo(x + w / 2, baseY - h - 25);
  ctx.lineTo(x + w + 7, baseY - h + 1);
  ctx.lineTo(x + w + 4, baseY - h + 5.5);
  ctx.lineTo(x + w / 2, baseY - h - 17);
  ctx.lineTo(x - 4, baseY - h + 5.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f5faff';
  ctx.beginPath();
  ctx.moveTo(x - 7, baseY - h + 1);
  ctx.lineTo(x + w / 2, baseY - h - 25);
  ctx.lineTo(x + w + 7, baseY - h + 1);
  ctx.lineTo(x + w + 5, baseY - h + 3);
  ctx.lineTo(x + w / 2, baseY - h - 20.5);
  ctx.lineTo(x - 5, baseY - h + 3);
  ctx.closePath();
  ctx.fill();

  // Arched cottage door + evergreen wreath
  ctx.fillStyle = '#3d1e12';
  ctx.beginPath();
  ctx.roundRect(x + 9, baseY - 23, 14, 23, [6, 6, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#63331e';
  ctx.beginPath();
  ctx.roundRect(x + 10.5, baseY - 21.5, 11, 21.5, [5, 5, 0, 0]);
  ctx.fill();
  ctx.fillStyle = '#238554';
  ctx.beginPath();
  ctx.arc(x + 16, baseY - 15, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#63331e';
  ctx.beginPath();
  ctx.arc(x + 16, baseY - 15, 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ff4d5a';
  ctx.fillRect(x + 15, baseY - 19, 2, 1.8);

  // Warm multi-pane cottage window with cozy interior glow & curtains!
  const wx = x + 36;
  const wy = baseY - 28;
  ctx.fillStyle = '#2b160e';
  ctx.fillRect(wx - 1.5, wy - 1.5, 23, 17);
  const wg = ctx.createLinearGradient(0, wy, 0, wy + 14);
  wg.addColorStop(0, '#fff2b2');
  wg.addColorStop(1, '#ffba52');
  ctx.fillStyle = wg;
  ctx.fillRect(wx, wy, 20, 14);
  // Tiny warm curtains inside window
  ctx.fillStyle = '#9c2432';
  ctx.fillRect(wx, wy, 3, 7);
  ctx.fillRect(wx + 17, wy, 3, 7);
  // Panes & snowy sill
  ctx.fillStyle = '#2b160e';
  ctx.fillRect(wx + 9.2, wy, 1.6, 14);
  ctx.fillRect(wx, wy + 6.5, 20, 1.5);
  ctx.fillStyle = '#f2f9ff';
  ctx.fillRect(wx - 2, wy + 14, 24, 2.2);

  // Little attic round window glowing warmly
  ctx.fillStyle = '#ffe07d';
  ctx.beginPath();
  ctx.arc(x + w / 2, baseY - h - 8, 3.6, 0, Math.PI * 2);
  ctx.fill();

  if (lighting) {
    lighting.addLight({
      x: wx + 10,
      y: wy + 7,
      radius: 48,
      color: '#ffcf6b',
      intensity: 0.62,
      flicker: variant + 1,
    });
  }

  drawPixelStringLights(ctx, x - 5, baseY - h + 3, x + w + 5, baseY - h + 3, time, 3);
}

function drawMarketStall(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  time: number,
  lighting?: LightingEngine
): void {
  ctx.fillStyle = '#4f2b16';
  ctx.fillRect(x + 2, baseY - 28, 3, 28);
  ctx.fillRect(x + 43, baseY - 28, 3, 28);
  ctx.fillStyle = '#7d4425';
  ctx.fillRect(x, baseY - 13, 48, 13);
  ctx.fillStyle = '#a35d36';
  ctx.fillRect(x, baseY - 13, 48, 2.5);
  // Scalloped red & cream holiday awning
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#cf303d' : '#fff8eb';
    ctx.fillRect(x - 2 + i * 6.5, baseY - 32, 6.5, 7);
    ctx.beginPath();
    ctx.arc(x + 1.2 + i * 6.5, baseY - 25, 3.2, 0, Math.PI);
    ctx.fill();
  }
  // Steaming cocoa & festive treats
  ctx.fillStyle = '#ffd966';
  ctx.fillRect(x + 8, baseY - 16, 4.5, 3.5);
  ctx.fillStyle = '#ff5964';
  ctx.fillRect(x + 18, baseY - 17, 7, 4.5);
  ctx.fillStyle = '#55f2b4';
  ctx.fillRect(x + 31, baseY - 17, 7, 4.5);
  drawPixelStringLights(ctx, x - 1, baseY - 24, x + 48, baseY - 24, time, 2);
  if (lighting) {
    lighting.addLight({ x: x + 24, y: baseY - 22, radius: 36, color: '#ffcf6b', intensity: 0.45 });
  }
}

function drawStarArch(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  time: number,
  lighting?: LightingEngine
): void {
  const pulse = 0.72 + 0.28 * Math.sin(time * 3.5 + x);
  ctx.save();
  ctx.strokeStyle = '#7ce8ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, baseY, 24, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = '#ffe278';
  ctx.globalAlpha = pulse;
  ctx.beginPath();
  ctx.arc(x, baseY - 25, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (lighting) {
    lighting.addLight({ x, y: baseY - 24, radius: 34, color: '#80e8ff', intensity: 0.48 * pulse });
  }
}

function drawSuburbanHouse(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  variant: number,
  time: number,
  isBoyHouse: boolean,
  lighting?: LightingEngine
): void {
  const w = isBoyHouse ? 124 : 86;
  const h = isBoyHouse ? 66 : 50;
  const wallCol = isBoyHouse ? '#99423e' : variant % 2 === 0 ? '#4d607d' : '#735449';

  // Chimney
  ctx.fillStyle = '#632b2b';
  ctx.fillRect(x + w - 24, baseY - h - 26, 13, 28);
  ctx.fillStyle = '#f2f9ff';
  ctx.fillRect(x + w - 25, baseY - h - 27.5, 15, 3);

  // Siding wall with gentle shadow gradient
  ctx.fillStyle = wallCol;
  ctx.fillRect(x, baseY - h, w, h);
  ctx.fillStyle = 'rgba(10, 14, 28, 0.16)';
  for (let sy = baseY - h + 6; sy < baseY; sy += 6) {
    ctx.fillRect(x, sy, w, 1);
  }
  // White colonial corner trim
  ctx.fillStyle = '#dce8f5';
  ctx.fillRect(x, baseY - h, 2.5, h);
  ctx.fillRect(x + w - 2.5, baseY - h, 2.5, h);

  // Snow-blanketed suburban roof
  ctx.fillStyle = '#28324a';
  ctx.beginPath();
  ctx.moveTo(x - 9, baseY - h + 2);
  ctx.lineTo(x + w / 2, baseY - h - 28);
  ctx.lineTo(x + w + 9, baseY - h + 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2f9ff';
  ctx.beginPath();
  ctx.moveTo(x - 9, baseY - h + 1);
  ctx.lineTo(x + w / 2, baseY - h - 29);
  ctx.lineTo(x + w + 9, baseY - h + 1);
  ctx.lineTo(x + w + 5, baseY - h + 5);
  ctx.lineTo(x + w / 2, baseY - h - 21);
  ctx.lineTo(x - 5, baseY - h + 5);
  ctx.closePath();
  ctx.fill();

  // Warm front door + holiday wreath
  ctx.fillStyle = '#3d1e12';
  ctx.fillRect(x + 12, baseY - 27, 16, 27);
  ctx.fillStyle = '#6e3422';
  ctx.fillRect(x + 13.5, baseY - 25.5, 13, 25.5);
  ctx.fillStyle = '#248554';
  ctx.beginPath();
  ctx.arc(x + 20, baseY - 17, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6e3422';
  ctx.beginPath();
  ctx.arc(x + 20, baseY - 17, 1.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e63946';
  ctx.fillRect(x + 19, baseY - 21, 2, 1.8);

  if (isBoyHouse) {
    // Grand glowing living room picture window showing the decorated Christmas tree inside!
    const wx = x + 46;
    const wy = baseY - 40;
    const ww = 60;
    const wh = 28;
    ctx.fillStyle = '#291812';
    ctx.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);
    const wg = ctx.createLinearGradient(0, wy, 0, wy + wh);
    wg.addColorStop(0, '#fff5c2');
    wg.addColorStop(1, '#ffb84d');
    ctx.fillStyle = wg;
    ctx.fillRect(wx, wy, ww, wh);

    // Decorated Christmas tree glowing right inside the living room window!
    const tx = wx + 38;
    ctx.fillStyle = '#15593d';
    ctx.beginPath();
    ctx.moveTo(tx, wy + 4);
    ctx.lineTo(tx - 12, wy + wh);
    ctx.lineTo(tx + 12, wy + wh);
    ctx.closePath();
    ctx.fill();
    const cols = ['#ff5964', '#fff299', '#7ce6ff'];
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = cols[i % cols.length];
      ctx.globalAlpha = 0.7 + 0.3 * Math.sin(time * 4 + i);
      ctx.fillRect(tx - 5 + (i % 3) * 4.5, wy + 10 + i * 2.8, 2, 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff9c4';
    ctx.fillRect(tx - 1.5, wy + 2, 3, 3);

    // Panes & snowy sill
    ctx.fillStyle = '#3d2216';
    ctx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
    ctx.fillRect(wx, wy + wh / 2 - 1, ww, 2);
    ctx.fillStyle = '#f5faff';
    ctx.fillRect(wx - 3, wy + wh + 1, ww + 6, 2.5);

    // Upstairs cozy bedroom window
    ctx.fillStyle = '#291812';
    ctx.fillRect(x + 22, baseY - h + 8, 24, 15);
    ctx.fillStyle = '#ffe89c';
    ctx.fillRect(x + 23.5, baseY - h + 9.5, 21, 12);

    if (lighting) {
      lighting.addLight({ x: wx + ww / 2, y: wy + wh / 2, radius: 95, color: '#ffd36b', intensity: 0.85, flicker: 1.5 });
      lighting.addLight({ x: x + 20, y: baseY - 22, radius: 46, color: '#ffcf6b', intensity: 0.6 });
      lighting.addCone({
        x: wx + ww / 2,
        y: wy + wh,
        widthTop: ww * 0.8,
        widthBottom: ww * 1.4,
        height: 28,
        color: '#ffdb80',
        alpha: 0.18,
      });
    }
  } else {
    ctx.fillStyle = '#291a16';
    ctx.fillRect(x + 40, baseY - 32, 32, 17);
    const wg = ctx.createLinearGradient(0, baseY - 31, 0, baseY - 16);
    wg.addColorStop(0, '#fff3b8');
    wg.addColorStop(1, '#ffb852');
    ctx.fillStyle = wg;
    ctx.fillRect(x + 41, baseY - 31, 30, 15);
    ctx.fillStyle = '#291a16';
    ctx.fillRect(x + 55, baseY - 31, 2, 15);
    if (lighting) {
      lighting.addLight({ x: x + 56, y: baseY - 23, radius: 52, color: '#ffcf6b', intensity: 0.58 });
    }
  }

  drawPixelStringLights(ctx, x - 7, baseY - h + 2, x + w + 7, baseY - h + 2, time, 3);
}

function drawSnowyCar(ctx: CanvasRenderingContext2D, x: number, baseY: number, variant: number): void {
  const col = variant % 2 === 0 ? '#9e2e3b' : '#325685';
  ctx.fillStyle = 'rgba(8, 14, 30, 0.35)';
  ctx.fillRect(x + 2, baseY - 2, 34, 3);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.roundRect(x, baseY - 12.5, 38, 9.5, 2.5);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(x + 7, baseY - 20, 22, 9, [4, 4, 0, 0]);
  ctx.fill();
  // Frosted blue windows
  ctx.fillStyle = '#a8dbf5';
  ctx.fillRect(x + 9.5, baseY - 18, 7.5, 5.5);
  ctx.fillRect(x + 19, baseY - 18, 7.5, 5.5);
  // Thick snow pillow on roof & hood
  ctx.fillStyle = '#f5faff';
  ctx.fillRect(x + 6, baseY - 21.5, 24, 2.5);
  ctx.fillRect(x, baseY - 14, 8, 2.2);
  ctx.fillRect(x + 29, baseY - 14, 9, 2.2);
  // Tires & hubcaps
  ctx.fillStyle = '#181d2b';
  ctx.beginPath();
  ctx.arc(x + 8, baseY - 3.5, 3.6, 0, Math.PI * 2);
  ctx.arc(x + 30, baseY - 3.5, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9db2cc';
  ctx.beginPath();
  ctx.arc(x + 8, baseY - 3.5, 1.5, 0, Math.PI * 2);
  ctx.arc(x + 30, baseY - 3.5, 1.5, 0, Math.PI * 2);
  ctx.fill();
}
