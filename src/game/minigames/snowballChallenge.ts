import { drawLampPost, drawPineTree } from '../../art/backgrounds';
import { drawGlow } from '../../art/pixelCanvas';
import { getSpriteAtlas } from '../../art/sprites';
import { AudioManager } from '../../engine/audio/audioManager';
import { SaveManager } from '../../engine/save';

interface Target {
  x: number;
  y: number;
  vx: number;
  w: number;
  h: number;
  kind: 'snowman' | 'bell' | 'star';
  points: number;
  life: number;
}

interface ThrownBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface Splat {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  text?: string;
}

export function mountSnowballChallengeMinigame(
  container: HTMLElement,
  save: SaveManager,
  audio: AudioManager,
  onClose: () => void
): () => void {
  // 2x HD-2D crisp logical space (320x175 rendered on 640x350!)
  const W = 320;
  const H = 175;
  let score = 0;
  let timeLeft = 40;
  let combo = 0;
  let finished = false;
  let animId = 0;
  let lastTs = performance.now();
  let spawnTimer = 0.35;
  let aimX = W * 0.65;
  let aimY = H * 0.4;
  let throwRecoil = 0;

  const targets: Target[] = [];
  const balls: ThrownBall[] = [];
  const splats: Splat[] = [];
  const bestBefore = save.data.lifetime.minigameScores.snowballBest;

  container.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card wide">
        <div class="modal-header">
          <h2 class="modal-title">⛄ Chip's Snowball Challenge</h2>
          <button class="btn-close" data-close>&times;</button>
        </div>
        <div class="modal-body">
          <div style="display:flex; justify-content:space-between; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
            <div class="hud-pill"><span class="hud-mono">⏱ <span id="sb-time">40s</span></span></div>
            <div class="hud-pill"><span class="hud-mono hud-gold">SCORE: <span id="sb-score">0</span></span></div>
            <div class="hud-pill"><span class="hud-mono hud-cyan">STREAK: <span id="sb-combo">0</span></span></div>
            <div class="hud-pill"><span class="hud-mono">BEST: <span id="sb-best">${bestBefore}</span></span></div>
          </div>

          <div class="minigame-canvas-wrap">
            <canvas class="minigame-canvas" id="sb-canvas" width="640" height="350" style="width:100%;max-width:640px;height:auto;cursor:crosshair;touch-action:none;"></canvas>
          </div>
          <p id="sb-hint" style="text-align:center; font-size:12.5px; color:var(--text-muted); margin:8px 0 0;">
            Tap or click anywhere to toss a snowball! Snowmen +10 &bull; Jingle Bells +20 &bull; Golden Stars +35
          </p>
        </div>
        <div class="modal-footer">
          <button class="btn" id="sb-restart">↻ Play Again</button>
          <button class="btn btn-primary" data-close>Back to Town</button>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#sb-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;

  const timeEl = container.querySelector('#sb-time')!;
  const scoreEl = container.querySelector('#sb-score')!;
  const comboEl = container.querySelector('#sb-combo')!;
  const bestEl = container.querySelector('#sb-best')!;
  const hintEl = container.querySelector('#sb-hint')!;

  const spawnTarget = () => {
    const r = Math.random();
    const fromRight = Math.random() > 0.32;
    if (r < 0.48) {
      targets.push({
        x: fromRight ? W + 12 : 95,
        y: [74, 108, 134][Math.floor(Math.random() * 3)],
        vx: (fromRight ? -1 : 1) * (34 + Math.random() * 24),
        w: 18,
        h: 20,
        kind: 'snowman',
        points: 10,
        life: 9,
      });
    } else if (r < 0.82) {
      targets.push({
        x: fromRight ? W + 12 : 102,
        y: 44 + Math.random() * 64,
        vx: (fromRight ? -1 : 1) * (48 + Math.random() * 26),
        w: 15,
        h: 15,
        kind: 'bell',
        points: 20,
        life: 7.5,
      });
    } else {
      targets.push({
        x: fromRight ? W + 12 : 108,
        y: 34 + Math.random() * 48,
        vx: (fromRight ? -1 : 1) * (66 + Math.random() * 24),
        w: 16,
        h: 16,
        kind: 'star',
        points: 35,
        life: 6.5,
      });
    }
  };

  const throwBall = () => {
    if (finished || balls.length >= 4) return;
    const ox = 36;
    const oy = 136;
    const dx = Math.max(18, aimX - ox);
    const dy = aimY - oy;
    const dist = Math.hypot(dx, dy);
    const speed = Math.min(285, Math.max(155, dist * 1.65));
    balls.push({
      x: ox,
      y: oy,
      vx: (dx / dist) * speed,
      vy: (dy / dist) * speed - 36,
    });
    throwRecoil = 0.22;
    audio.playSfx('snowball_throw');
  };

  const updatePointer = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    aimX = ((e.clientX - rect.left) / rect.width) * W;
    aimY = ((e.clientY - rect.top) / rect.height) * H;
  };

  canvas.addEventListener('pointermove', updatePointer);
  canvas.addEventListener('pointerdown', (e) => {
    updatePointer(e);
    throwBall();
  });

  const reset = () => {
    score = 0;
    timeLeft = 40;
    combo = 0;
    finished = false;
    targets.length = 0;
    balls.length = 0;
    splats.length = 0;
    hintEl.textContent = 'Tap or click anywhere to toss a snowball! Snowmen +10 • Jingle Bells +20 • Golden Stars +35';
    scoreEl.textContent = '0';
    comboEl.textContent = '0';
    timeEl.textContent = '40s';
  };

  (container.querySelector('#sb-restart') as HTMLButtonElement).onclick = () => {
    audio.playSfx('ui_click');
    reset();
  };
  container.querySelectorAll('[data-close]').forEach((el) => {
    (el as HTMLElement).onclick = () => {
      if (score > 0) save.recordMinigame('snowball', score);
      audio.playSfx('ui_click');
      onClose();
    };
  });

  const atlas = getSpriteAtlas();
  let tAccum = 0;

  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    tAccum += dt;
    if (throwRecoil > 0) throwRecoil = Math.max(0, throwRecoil - dt);

    if (!finished) {
      timeLeft = Math.max(0, timeLeft - dt);
      timeEl.textContent = `${Math.ceil(timeLeft)}s`;
      if (timeLeft <= 0) {
        finished = true;
        save.recordMinigame('snowball', score);
        bestEl.textContent = String(Math.max(bestBefore, score));
        hintEl.textContent = `❄️ Round over! You scored ${score} points!`;
        audio.playSfx('level_complete');
      }

      spawnTimer -= dt;
      if (spawnTimer <= 0 && targets.length < 5) {
        spawnTarget();
        spawnTimer = 0.8 + Math.random() * 0.45;
      }
    }

    for (let i = targets.length - 1; i >= 0; i--) {
      const t = targets[i];
      t.x += t.vx * dt;
      t.life -= dt;
      if (t.x < 78 || t.x > W + 28 || t.life <= 0) {
        targets.splice(i, 1);
      }
    }

    for (let i = balls.length - 1; i >= 0; i--) {
      const b = balls[i];
      b.vy += 240 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      let hit = false;
      for (let j = targets.length - 1; j >= 0; j--) {
        const t = targets[j];
        if (b.x + 5 > t.x && b.x - 5 < t.x + t.w && b.y + 5 > t.y && b.y - 5 < t.y + t.h) {
          combo += 1;
          const pts = t.points + Math.min(20, (combo - 1) * 5);
          score += pts;
          scoreEl.textContent = String(score);
          comboEl.textContent = String(combo);
          bestEl.textContent = String(Math.max(bestBefore, score));
          splats.push({ x: t.x + t.w / 2, y: t.y + t.h / 2, vx: 0, vy: -18, life: 0.8, text: `+${pts}` });
          for (let p = 0; p < 8; p++) {
            const a = (Math.PI * 2 * p) / 8;
            splats.push({
              x: t.x + t.w / 2,
              y: t.y + t.h / 2,
              vx: Math.cos(a) * 45,
              vy: Math.sin(a) * 45,
              life: 0.45,
            });
          }
          targets.splice(j, 1);
          audio.playSfx('snowball_hit', combo);
          hit = true;
          break;
        }
      }

      if (hit || b.y > H + 10 || b.x > W + 16) {
        if (!hit && b.y > H - 20) {
          combo = 0;
          comboEl.textContent = '0';
          splats.push({ x: b.x, y: H - 20, vx: 0, vy: -8, life: 0.4 });
        }
        balls.splice(i, 1);
      }
    }

    for (let i = splats.length - 1; i >= 0; i--) {
      splats[i].life -= dt;
      splats[i].x += splats[i].vx * dt;
      splats[i].y += splats[i].vy * dt;
      if (splats[i].life <= 0) splats.splice(i, 1);
    }

    // Render crisp 2x HD-2D moonlit snowball range
    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);

    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#070f26');
    sky.addColorStop(0.55, '#152f61');
    sky.addColorStop(1, '#31598f');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Shimmering aurora ribbon
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let x = 0; x < W; x += 6) {
      const y = 16 + Math.sin(x * 0.02 + tAccum) * 6;
      const g = ctx.createLinearGradient(0, y, 0, y + 26);
      g.addColorStop(0, 'rgba(85,245,185,0)');
      g.addColorStop(0.5, 'rgba(85,245,185,0.22)');
      g.addColorStop(1, 'rgba(176,124,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y, 6, 26);
    }
    ctx.restore();

    // Moon & distant peaks
    ctx.fillStyle = '#fff9de';
    ctx.beginPath();
    ctx.arc(270, 28, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#142a52';
    ctx.beginPath();
    ctx.moveTo(0, 155);
    ctx.lineTo(70, 88);
    ctx.lineTo(155, 155);
    ctx.lineTo(240, 78);
    ctx.lineTo(320, 155);
    ctx.fill();

    // Pine trees & glowing village lantern
    drawPineTree(ctx, 100, 154, 26, 38, tAccum, false);
    drawPineTree(ctx, 206, 154, 32, 46, tAccum, true);
    drawPineTree(ctx, 294, 154, 28, 40, tAccum, false);
    drawLampPost(ctx, 64, 154, tAccum, false);
    drawGlow(ctx, 64, 122, 32, '#ffd878', 0.28);

    // Sculpted snowy range floor + cozy low snow-fort wall on left
    const floor = ctx.createLinearGradient(0, 152, 0, H);
    floor.addColorStop(0, '#f5faff');
    floor.addColorStop(1, '#9ac0e3');
    ctx.fillStyle = floor;
    ctx.fillRect(0, 152, W, 23);

    // Elf thrower behind a cute snowy fort wall
    const elfSpr = throwRecoil > 0 ? atlas.elfRight.celebrate : atlas.elfRight.idle[0];
    ctx.drawImage(elfSpr, 18, 130, 20, 24);
    ctx.fillStyle = '#dceeff';
    ctx.beginPath();
    ctx.roundRect(40, 140, 14, 14, 3);
    ctx.fill();

    // Aiming dotted golden snow-arc
    if (!finished) {
      const ox = 36;
      const oy = 136;
      const dx = Math.max(18, aimX - ox);
      const dy = aimY - oy;
      const dist = Math.hypot(dx, dy);
      const speed = Math.min(285, Math.max(155, dist * 1.65));
      const vx = (dx / dist) * speed;
      const vy = (dy / dist) * speed - 36;
      for (let step = 1; step <= 8; step++) {
        const tt = step * 0.055;
        const px = ox + vx * tt;
        const py = oy + vy * tt + 0.5 * 240 * tt * tt;
        ctx.fillStyle = `rgba(255, 224, 125, ${0.75 - step * 0.07})`;
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Targets
    for (const t of targets) {
      if (t.kind === 'snowman') {
        ctx.drawImage(atlas.snowman, t.x, t.y, 18, 20);
      } else if (t.kind === 'bell') {
        const swing = Math.sin(tAccum * 7 + t.x) * 0.16;
        ctx.save();
        ctx.translate(t.x + 7.5, t.y + 7.5);
        ctx.rotate(swing);
        ctx.fillStyle = '#ffe078';
        ctx.beginPath();
        ctx.arc(0, -1, 5.5, Math.PI, 0);
        ctx.lineTo(7, 5);
        ctx.lineTo(-7, 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e03b48';
        ctx.fillRect(-3.5, -7, 7, 2.5);
        ctx.restore();
      } else {
        drawGlow(ctx, t.x + 8, t.y + 8, 16, '#ffe278', 0.35);
        ctx.drawImage(atlas.gifts.star, t.x, t.y, 16, 16);
      }
    }

    // Flying snowballs
    for (const b of balls) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#b7d9f7';
      ctx.beginPath();
      ctx.arc(b.x + 0.8, b.y + 1, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snow-bursts & score popups
    for (const s of splats) {
      ctx.globalAlpha = Math.min(1, s.life * 1.4);
      if (s.text) {
        ctx.font = '800 9px Nunito, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#091126';
        ctx.fillText(s.text, s.x + 0.8, s.y + 0.8);
        ctx.fillStyle = '#ffe078';
        ctx.fillText(s.text, s.x, s.y);
      } else {
        ctx.fillStyle = '#f5faff';
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();

    animId = requestAnimationFrame(loop);
  };
  animId = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(animId);
  };
}
