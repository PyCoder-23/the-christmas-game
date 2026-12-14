import { drawGlow, drawPixelStringLights } from '../../art/pixelCanvas';
import { getSpriteAtlas } from '../../art/sprites';
import { AudioManager } from '../../engine/audio/audioManager';
import { SaveManager } from '../../engine/save';

const PAPERS = [
  { id: 'red', label: 'Crimson', color: '#db3745', shade: '#961c2b', light: '#ff6978' },
  { id: 'green', label: 'Evergreen', color: '#249460', shade: '#145e3c', light: '#4cd190' },
  { id: 'blue', label: 'Starlight', color: '#3b8ad1', shade: '#1f538a', light: '#7ec4ff' },
  { id: 'gold', label: 'Gold', color: '#e8b63a', shade: '#a67414', light: '#fff099' },
];

const RIBBONS = [
  { id: 'gold', label: 'Gold', color: '#ffe078' },
  { id: 'red', label: 'Red', color: '#ff4d5c' },
  { id: 'white', label: 'Frost', color: '#f5faff' },
  { id: 'mint', label: 'Mint', color: '#55f2b4' },
];

const TOPPERS = [
  { id: 'bow', label: 'Ribbon Bow', icon: '🎀' },
  { id: 'star', label: 'Gold Star', icon: '⭐' },
  { id: 'bell', label: 'Jingle Bell', icon: '🔔' },
];

interface GiftOrder {
  paper: (typeof PAPERS)[number];
  ribbon: (typeof RIBBONS)[number];
  topper: (typeof TOPPERS)[number];
}

function randomOrder(): GiftOrder {
  return {
    paper: PAPERS[Math.floor(Math.random() * PAPERS.length)],
    ribbon: RIBBONS[Math.floor(Math.random() * RIBBONS.length)],
    topper: TOPPERS[Math.floor(Math.random() * TOPPERS.length)],
  };
}

export function mountGiftWrappingMinigame(
  container: HTMLElement,
  save: SaveManager,
  audio: AudioManager,
  onClose: () => void
): () => void {
  let timeLeft = 45;
  let score = 0;
  let streak = 0;
  let wrappedCount = 0;
  let finished = false;
  let time = 0;
  let animId = 0;
  let celebrateBounce = 0;

  let order = randomOrder();
  let step: 0 | 1 | 2 = 0;
  let chosenPaper: (typeof PAPERS)[number] | null = null;
  let chosenRibbon: (typeof RIBBONS)[number] | null = null;
  let feedbackText = 'Match the gift on the left! Pick the wrapping paper first.';
  let feedbackColor = '#d6eeff';
  const bursts: Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string }> = [];

  const bestBefore = save.data.lifetime.minigameScores.giftWrappingBest;

  container.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card wide warm">
        <div class="modal-header">
          <h2 class="modal-title">🎁 Pip's Gift Wrapping Bench</h2>
          <button class="btn-close" data-close>&times;</button>
        </div>
        <div class="modal-body">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px; flex-wrap:wrap;">
            <div class="hud-pill"><span class="hud-mono">⏱ <span id="gw-time">45s</span></span></div>
            <div class="hud-pill"><span class="hud-mono hud-gold">SCORE: <span id="gw-score">0</span></span></div>
            <div class="hud-pill"><span class="hud-mono hud-cyan">STREAK: x<span id="gw-streak">1</span></span></div>
            <div class="hud-pill"><span class="hud-mono">BEST: <span id="gw-best">${bestBefore}</span></span></div>
          </div>

          <div style="display:flex; flex-wrap:wrap; gap:14px; align-items:center;">
            <div class="minigame-canvas-wrap" style="flex:0 0 auto; margin:0 auto;">
              <canvas class="minigame-canvas" id="gw-canvas" width="360" height="200" style="width:min(360px, 100%);height:auto;"></canvas>
            </div>

            <div style="flex:1; min-width:220px;">
              <div id="gw-feedback" style="font-weight:800; font-size:13px; margin-bottom:10px; color:#d6eeff; min-height:20px;"></div>
              <div class="section-heading">1. Wrapping Paper</div>
              <div id="gw-papers" style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;"></div>

              <div class="section-heading">2. Satin Ribbon</div>
              <div id="gw-ribbons" style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;"></div>

              <div class="section-heading">3. Topper Charm</div>
              <div id="gw-toppers" style="display:flex; flex-wrap:wrap; gap:6px;"></div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn" id="gw-restart">↻ Play Again</button>
          <button class="btn btn-primary" data-close>Done</button>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#gw-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;

  const timeEl = container.querySelector('#gw-time')!;
  const scoreEl = container.querySelector('#gw-score')!;
  const streakEl = container.querySelector('#gw-streak')!;
  const bestEl = container.querySelector('#gw-best')!;
  const fbEl = container.querySelector('#gw-feedback') as HTMLElement;

  const drawPresentVisual = (
    cx: number,
    baseY: number,
    size: number,
    paper: (typeof PAPERS)[number] | null,
    ribbon: (typeof RIBBONS)[number] | null,
    topper: (typeof TOPPERS)[number] | null
  ) => {
    const bw = size;
    const bh = Math.round(size * 0.8);
    const x0 = cx - bw / 2;
    const y0 = baseY - bh;

    // Ground shadow on wooden workbench
    ctx.fillStyle = 'rgba(20, 8, 5, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, baseY + 1, bw * 0.56, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Box base
    const col = paper ? paper.color : '#8c6b52';
    const shade = paper ? paper.shade : '#5e4534';
    const light = paper ? paper.light : '#a88468';

    ctx.fillStyle = '#1b111c';
    ctx.beginPath();
    ctx.roundRect(x0 - 1.5, y0 - 1.5, bw + 3, bh + 3, 3);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.fillRect(x0, y0, bw, bh);
    ctx.fillStyle = shade;
    ctx.fillRect(x0 + bw * 0.76, y0, bw * 0.24, bh);
    // Lid bevel & glossy sheen
    ctx.fillStyle = light;
    ctx.fillRect(x0 - 1, y0, bw + 2, 5);
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x0 + 2, y0 + 2, 4, bh - 4);

    if (ribbon) {
      ctx.fillStyle = ribbon.color;
      ctx.fillRect(cx - 4, y0, 8, bh);
      ctx.fillRect(x0, y0 + bh * 0.44, bw, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(cx - 2, y0, 2, bh);
    }

    if (topper) {
      if (topper.id === 'bow') {
        ctx.fillStyle = ribbon ? ribbon.color : '#ff5964';
        ctx.beginPath();
        ctx.ellipse(cx - 7, y0 - 4, 7, 4.5, -0.35, 0, Math.PI * 2);
        ctx.ellipse(cx + 7, y0 - 4, 7, 4.5, 0.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(cx, y0 - 3, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (topper.id === 'star') {
        const atlas = getSpriteAtlas();
        ctx.drawImage(atlas.gifts.star, cx - 10, y0 - 15, 20, 20);
      } else {
        // Golden jingle bell topper
        ctx.fillStyle = '#ffe078';
        ctx.beginPath();
        ctx.arc(cx, y0 - 6, 6.5, Math.PI, 0);
        ctx.lineTo(cx + 8, y0 + 1);
        ctx.lineTo(cx - 8, y0 + 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e03b48';
        ctx.fillRect(cx - 4, y0 - 11, 8, 3);
      }
    }
  };

  const renderUI = () => {
    timeEl.textContent = `${Math.ceil(timeLeft)}s`;
    scoreEl.textContent = String(score);
    streakEl.textContent = String(Math.min(4, 1 + Math.floor(streak / 2)));
    bestEl.textContent = String(Math.max(bestBefore, score));
    fbEl.textContent = feedbackText;
    fbEl.style.color = feedbackColor;

    const papersEl = container.querySelector('#gw-papers')!;
    papersEl.innerHTML = '';
    for (const p of PAPERS) {
      const b = document.createElement('button');
      b.className = 'btn btn-sm';
      b.style.opacity = step === 0 && !finished ? '1' : '0.45';
      b.disabled = step !== 0 || finished;
      b.innerHTML = `<span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${p.color};margin-right:6px;"></span>${p.label}`;
      b.onclick = () => handlePickPaper(p);
      papersEl.appendChild(b);
    }

    const ribbonsEl = container.querySelector('#gw-ribbons')!;
    ribbonsEl.innerHTML = '';
    for (const r of RIBBONS) {
      const b = document.createElement('button');
      b.className = 'btn btn-sm';
      b.style.opacity = step === 1 && !finished ? '1' : '0.45';
      b.disabled = step !== 1 || finished;
      b.innerHTML = `<span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${r.color};margin-right:6px;"></span>${r.label}`;
      b.onclick = () => handlePickRibbon(r);
      ribbonsEl.appendChild(b);
    }

    const toppersEl = container.querySelector('#gw-toppers')!;
    toppersEl.innerHTML = '';
    for (const t of TOPPERS) {
      const b = document.createElement('button');
      b.className = 'btn btn-sm';
      b.style.opacity = step === 2 && !finished ? '1' : '0.45';
      b.disabled = step !== 2 || finished;
      b.textContent = `${t.icon} ${t.label}`;
      b.onclick = () => handlePickTopper(t);
      toppersEl.appendChild(b);
    }
  };

  const spawnWrapBurst = () => {
    for (let i = 0; i < 18; i++) {
      const a = (Math.PI * 2 * i) / 18;
      bursts.push({
        x: 245,
        y: 120,
        vx: Math.cos(a) * (35 + Math.random() * 55),
        vy: Math.sin(a) * (35 + Math.random() * 55) - 20,
        life: 0.7,
        color: i % 2 === 0 ? '#ffe078' : '#7ce6ff',
      });
    }
  };

  const handlePickPaper = (p: (typeof PAPERS)[number]) => {
    if (p.id === order.paper.id) {
      chosenPaper = p;
      step = 1;
      feedbackText = 'Nice paper! Now tie the matching ribbon.';
      feedbackColor = '#9be8b4';
      audio.playSfx('wrap');
    } else {
      streak = 0;
      feedbackText = `Oops! That order wants ${order.paper.label} paper.`;
      feedbackColor = '#ff8590';
      audio.playSfx('death');
    }
    renderUI();
  };

  const handlePickRibbon = (r: (typeof RIBBONS)[number]) => {
    if (r.id === order.ribbon.id) {
      chosenRibbon = r;
      step = 2;
      feedbackText = 'Looking good! Pop the right topper on top.';
      feedbackColor = '#9be8b4';
      audio.playSfx('wrap');
    } else {
      streak = 0;
      feedbackText = `Close! Try the ${order.ribbon.label} ribbon instead.`;
      feedbackColor = '#ff8590';
      audio.playSfx('death');
    }
    renderUI();
  };

  const handlePickTopper = (t: (typeof TOPPERS)[number]) => {
    if (t.id === order.topper.id) {
      streak += 1;
      wrappedCount += 1;
      const mult = Math.min(4, 1 + Math.floor((streak - 1) / 2));
      const pts = 25 * mult;
      score += pts;
      celebrateBounce = 0.5;
      spawnWrapBurst();
      feedbackText = `✨ Awesome! Gift #${wrappedCount} wrapped (+${pts} pts)!`;
      feedbackColor = '#ffe078';
      audio.playSfx('collect_large');
      order = randomOrder();
      step = 0;
      chosenPaper = null;
      chosenRibbon = null;
    } else {
      streak = 0;
      feedbackText = `Almost! That one needs the ${order.topper.icon} ${order.topper.label}.`;
      feedbackColor = '#ff8590';
      audio.playSfx('death');
    }
    renderUI();
  };

  const reset = () => {
    timeLeft = 45;
    score = 0;
    streak = 0;
    wrappedCount = 0;
    finished = false;
    order = randomOrder();
    step = 0;
    chosenPaper = null;
    chosenRibbon = null;
    feedbackText = 'Match the gift on the left! Pick the wrapping paper first.';
    feedbackColor = '#d6eeff';
    renderUI();
  };

  (container.querySelector('#gw-restart') as HTMLButtonElement).onclick = () => {
    audio.playSfx('ui_click');
    reset();
  };
  container.querySelectorAll('[data-close]').forEach((el) => {
    (el as HTMLElement).onclick = () => {
      if (score > 0) save.recordMinigame('wrapping', score);
      audio.playSfx('ui_click');
      onClose();
    };
  });

  renderUI();

  const atlas = getSpriteAtlas();
  const drawLoop = () => {
    time += 0.016;
    if (celebrateBounce > 0) celebrateBounce = Math.max(0, celebrateBounce - 0.016);

    // Warm cozy Elf Workshop cabin wall + hanging string lights
    const wall = ctx.createLinearGradient(0, 0, 0, 152);
    wall.addColorStop(0, '#291512');
    wall.addColorStop(1, '#4f281b');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, 360, 200);
    for (let y = 16; y < 146; y += 16) {
      ctx.fillStyle = 'rgba(18, 6, 4, 0.35)';
      ctx.fillRect(0, y, 360, 2);
    }
    drawPixelStringLights(ctx, 8, 18, 352, 18, time, 6);

    // Warm wooden workbench tabletop
    const bench = ctx.createLinearGradient(0, 144, 0, 200);
    bench.addColorStop(0, '#9e5d36');
    bench.addColorStop(0.25, '#784223');
    bench.addColorStop(1, '#3d1f11');
    ctx.fillStyle = bench;
    ctx.fillRect(0, 144, 360, 56);
    ctx.fillStyle = '#c47c4d';
    ctx.fillRect(0, 144, 360, 3);

    // Left Parchment Order Card Frame (visually shows exact target gift!)
    ctx.fillStyle = '#331a10';
    ctx.beginPath();
    ctx.roundRect(22, 36, 120, 122, 8);
    ctx.fill();
    ctx.fillStyle = '#f5e4be';
    ctx.beginPath();
    ctx.roundRect(26, 40, 112, 114, 6);
    ctx.fill();
    ctx.font = '800 10px Nunito, sans-serif';
    ctx.fillStyle = '#6e2824';
    ctx.textAlign = 'center';
    ctx.fillText('ORDER CARD', 82, 55);
    drawPresentVisual(82, 134, 52, order.paper, order.ribbon, order.topper);

    // Pip cheering beside your live workbench!
    const hop = celebrateBounce > 0 ? Math.abs(Math.sin(celebrateBounce * 18)) * 7 : 0;
    const pipFrame = Math.floor(time * (celebrateBounce > 0 ? 7 : 2.2)) % 2;
    ctx.drawImage(atlas.npcElves[0][pipFrame], 304, 100 - hop, 40, 48);

    // Warm hanging lamp glow over YOUR gift on the workbench
    drawGlow(ctx, 232, 108, 72, '#ffcf6b', 0.28);
    ctx.font = '800 10px Nunito, sans-serif';
    ctx.fillStyle = '#ffe078';
    ctx.fillText('YOUR GIFT', 232, 50);
    const bounceY = celebrateBounce > 0 ? Math.sin(celebrateBounce * 16) * 4 : 0;
    drawPresentVisual(232, 152 - bounceY, 64, chosenPaper, chosenRibbon, null);

    // Sparkle bursts
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i];
      b.life -= 0.016;
      b.x += b.vx * 0.016;
      b.y += b.vy * 0.016;
      b.vy += 80 * 0.016;
      if (b.life <= 0) {
        bursts.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = b.life / 0.7;
      ctx.fillStyle = b.color;
      ctx.fillRect(b.x - 1.5, b.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;

    animId = requestAnimationFrame(drawLoop);
  };
  animId = requestAnimationFrame(drawLoop);

  const timerId = window.setInterval(() => {
    if (finished) return;
    timeLeft = Math.max(0, timeLeft - 0.25);
    timeEl.textContent = `${Math.ceil(timeLeft)}s`;
    if (timeLeft <= 0) {
      finished = true;
      save.recordMinigame('wrapping', score);
      feedbackText = `🎄 Nice work! You wrapped ${wrappedCount} gifts for ${score} points!`;
      feedbackColor = '#ffe078';
      audio.playSfx('level_complete');
      renderUI();
    }
  }, 250);

  return () => {
    window.clearInterval(timerId);
    cancelAnimationFrame(animId);
  };
}
