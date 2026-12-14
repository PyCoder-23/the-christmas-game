import { AudioManager } from '../../engine/audio/audioManager';
import { SaveManager } from '../../engine/save';
import { LEVELS } from '../levels';

const MAP_POINTS: Array<{ x: number; y: number; icon: string; color: string }> = [
  { x: 96, y: 86, icon: '❄️', color: '#8be9ff' }, // 1 North Pole
  { x: 216, y: 132, icon: '🌲', color: '#3fa36f' }, // 2 Evergreen Forest
  { x: 348, y: 90, icon: '🍭', color: '#ff7096' }, // 3 Gingerbread Kingdom
  { x: 472, y: 154, icon: '🧊', color: '#7ce6ff' }, // 4 Frozen Lake
  { x: 596, y: 84, icon: '🏔️', color: '#d4ecff' }, // 5 Snowfall Summit
  { x: 712, y: 156, icon: '🏘️', color: '#ffd966' }, // 6 Christmas Village
  { x: 646, y: 266, icon: '🌌', color: '#55f2b4' }, // 7 Northern Lights
  { x: 476, y: 286, icon: '🚂', color: '#e63946' }, // 8 Christmas Express
  { x: 292, y: 296, icon: '🌃', color: '#ffb86c' }, // 9 Real World
  { x: 128, y: 274, icon: '🏠', color: '#ffd966' }, // 10 Final Delivery
];

export function mountWorldMapModal(
  container: HTMLElement,
  save: SaveManager,
  audio: AudioManager,
  onClose: () => void,
  onStartFromStage?: (stageIndex: number) => void
): () => void {
  const activeIdx = save.data.currentRun.active ? save.data.currentRun.stageIndex : 0;
  let selectedIdx = activeIdx;
  let animId = 0;
  let time = 0;

  container.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card wide">
        <div class="modal-header">
          <h2 class="modal-title">🗺️ The Christmas Game — Illustrated World Map</h2>
          <button class="btn-close" data-close>&times;</button>
        </div>
        <div class="modal-body">
          <div class="minigame-canvas-wrap" style="margin-bottom:12px;">
            <canvas class="minigame-canvas" id="world-map-canvas" width="800" height="368" style="width:100%;max-width:800px;cursor:pointer;"></canvas>
          </div>
          <div id="map-detail-card" class="stat-card" style="display:flex; justify-content:space-between; align-items:center; gap:14px; flex-wrap:wrap;"></div>
        </div>
        <div class="modal-footer">
          <span style="margin-right:auto; font-size:12px; color:var(--text-muted);">
            Tap or click any lit spot to check your gifts &amp; hidden stars!
          </span>
          <button class="btn btn-primary" data-close>Close Map</button>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#world-map-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const detailEl = container.querySelector('#map-detail-card')!;

  const renderDetails = () => {
    const lvl = LEVELS[selectedIdx];
    const rec = save.data.lifetime.stages[lvl.biome];
    const unlocked = rec.unlocked || selectedIdx === 0;
    const isCurrent = save.data.currentRun.active && save.data.currentRun.stageIndex === selectedIdx;

    if (!unlocked) {
      detailEl.innerHTML = `
        <div>
          <div class="stat-label">Stage ${lvl.stageNumber} &bull; Hidden in the Snow</div>
          <div style="font-size:16px; font-weight:800; color:var(--text-muted); margin-top:2px;">??? (Reach this spot on your delivery!)</div>
          <div style="font-size:12px; color:var(--text-muted); margin-top:4px;">Keep heading onward from Santa's Town to light up this place on your map.</div>
        </div>
      `;
      return;
    }

    detailEl.innerHTML = `
      <div style="flex:1; min-width:240px;">
        <div class="stat-label">Stage ${lvl.stageNumber} / 10 ${rec.completed ? '• ✓ ILLUMINATED & CLEARED' : isCurrent ? '• 🛷 CURRENT POSITION' : '• ILLUMINATED'}</div>
        <div style="font-size:16px; font-weight:800; color:var(--accent-gold); margin-top:2px;">${MAP_POINTS[selectedIdx].icon} ${lvl.name}</div>
        <div style="font-size:12px; color:var(--text-muted); margin-top:2px;">${lvl.description}</div>
      </div>
      <div style="display:flex; gap:14px; align-items:center; flex-wrap:wrap;">
        <div style="text-align:center;">
          <div class="stat-label">Best Gifts</div>
          <div class="hud-mono hud-gold">${rec.bestGifts} / ${rec.totalGifts}</div>
        </div>
        <div style="text-align:center;">
          <div class="stat-label">Golden Star</div>
          <div class="hud-mono ${rec.starFound ? 'hud-gold' : ''}">${rec.starFound ? '★ FOUND' : '☆ HIDDEN'}</div>
        </div>
        <div style="text-align:center;">
          <div class="stat-label">Snowflakes</div>
          <div class="hud-mono hud-cyan">${rec.bestSnowflakes} / ${rec.totalSnowflakes}</div>
        </div>
        ${
          onStartFromStage
            ? `<button class="btn btn-sm btn-green" id="map-travel-btn">🛷 Travel Here</button>`
            : ''
        }
      </div>
    `;

    const travelBtn = detailEl.querySelector('#map-travel-btn') as HTMLButtonElement | null;
    if (travelBtn && onStartFromStage) {
      travelBtn.onclick = () => {
        audio.playSfx('door');
        onClose();
        onStartFromStage(selectedIdx);
      };
    }
  };

  renderDetails();

  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const my = ((e.clientY - rect.top) / rect.height) * canvas.height;
    let best = -1;
    let bestDist = 42;
    MAP_POINTS.forEach((pt, i) => {
      const d = Math.hypot(mx - pt.x, my - pt.y);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    });
    if (best !== -1) {
      selectedIdx = best;
      audio.playSfx('ui_click');
      renderDetails();
    }
  });

  container.querySelectorAll('[data-close]').forEach((el) => {
    (el as HTMLElement).onclick = () => {
      audio.playSfx('ui_click');
      onClose();
    };
  });

  const drawMap = () => {
    time += 0.02;
    const W = 800;
    const H = 368;

    // Painted midnight-celestial winter chart background
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#07112b');
    bg.addColorStop(0.5, '#122652');
    bg.addColorStop(1, '#1b3563');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Soft aurora ribbons across northern map edge
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let x = 0; x < W; x += 12) {
      const wy = 24 + Math.sin(x * 0.012 + time) * 10;
      const ag = ctx.createLinearGradient(0, wy, 0, wy + 52);
      ag.addColorStop(0, 'rgba(85, 245, 185, 0)');
      ag.addColorStop(0.5, 'rgba(85, 245, 185, 0.14)');
      ag.addColorStop(1, 'rgba(176, 124, 255, 0)');
      ctx.fillStyle = ag;
      ctx.fillRect(x, wy, 12, 52);
    }
    ctx.restore();

    // Illustrated snowy Northern Continent & Southern Human World islands
    const drawContinent = (cx: number, cy: number, rx: number, ry: number, col1: string, col2: string) => {
      const g = ctx.createRadialGradient(cx, cy - 20, 20, cx, cy, rx);
      g.addColorStop(0, col1);
      g.addColorStop(1, col2);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(210, 238, 255, 0.25)';
      ctx.lineWidth = 2;
      ctx.stroke();
    };
    drawContinent(400, 124, 348, 86, '#264a7d', '#162f59');
    drawContinent(410, 290, 336, 62, '#213f6e', '#13264a');

    // Miniature hand-drawn alpine mountain peaks & evergreen clusters on the map
    const drawMiniPeak = (x: number, y: number, s: number) => {
      ctx.fillStyle = 'rgba(13, 28, 56, 0.55)';
      ctx.beginPath();
      ctx.moveTo(x - s, y);
      ctx.lineTo(x, y - s * 1.15);
      ctx.lineTo(x + s, y);
      ctx.fill();
      ctx.fillStyle = 'rgba(224, 244, 255, 0.45)';
      ctx.beginPath();
      ctx.moveTo(x, y - s * 1.15);
      ctx.lineTo(x - s * 0.42, y - s * 0.65);
      ctx.lineTo(x + s * 0.45, y - s * 0.6);
      ctx.fill();
    };
    drawMiniPeak(560, 108, 22);
    drawMiniPeak(628, 114, 18);
    drawMiniPeak(156, 108, 16);
    drawMiniPeak(288, 134, 14);

    // Ornate antique-gold double map frame + Compass Rose
    ctx.strokeStyle = 'rgba(230, 190, 106, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(10, 10, W - 20, H - 20);
    ctx.strokeStyle = 'rgba(230, 190, 106, 0.22)';
    ctx.strokeRect(15, 15, W - 30, H - 30);

    // Delicate compass rose in top-right corner
    const rx = 746;
    const ry = 52;
    ctx.strokeStyle = 'rgba(255, 224, 125, 0.45)';
    ctx.beginPath();
    ctx.arc(rx, ry, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 224, 125, 0.72)';
    ctx.beginPath();
    ctx.moveTo(rx, ry - 22);
    ctx.lineTo(rx + 4, ry);
    ctx.lineTo(rx, ry + 22);
    ctx.lineTo(rx - 4, ry);
    ctx.closePath();
    ctx.fill();

    // Winding glowing golden sleigh trail connecting all 10 biomes!
    for (let i = 0; i < MAP_POINTS.length - 1; i++) {
      const a = MAP_POINTS[i];
      const b = MAP_POINTS[i + 1];
      const recA = save.data.lifetime.stages[LEVELS[i].biome];
      const lit = recA.completed;

      ctx.strokeStyle = lit ? '#ffe078' : 'rgba(170, 200, 240, 0.28)';
      ctx.lineWidth = lit ? 3.2 : 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      const midX = (a.x + b.x) / 2;
      const midY = (a.y + b.y) / 2 - (i === 5 ? 0 : 14);
      ctx.moveTo(a.x, a.y);
      ctx.quadraticCurveTo(midX, midY, b.x, b.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw each biome destination node with soft warm glow halo!
    MAP_POINTS.forEach((pt, i) => {
      const lvl = LEVELS[i];
      const rec = save.data.lifetime.stages[lvl.biome];
      const unlocked = rec.unlocked || i === 0;
      const isSelected = i === selectedIdx;
      const isCurrent = save.data.currentRun.active && save.data.currentRun.stageIndex === i;

      if (unlocked) {
        const pulse = 1 + Math.sin(time * 3 + i) * 0.14;
        const grad = ctx.createRadialGradient(pt.x, pt.y, 4, pt.x, pt.y, (isSelected ? 34 : 26) * pulse);
        grad.addColorStop(0, rec.completed ? 'rgba(255, 224, 125, 0.65)' : 'rgba(130, 225, 255, 0.55)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, (isSelected ? 34 : 26) * pulse, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = unlocked ? (rec.completed ? '#249460' : '#284a85') : '#131d36';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, isSelected ? 17 : 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isSelected ? '#ffffff' : unlocked ? '#ffe078' : '#4a5c7d';
      ctx.lineWidth = isSelected ? 3 : 1.8;
      ctx.stroke();

      ctx.font = '800 13px Nunito, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = unlocked ? '#fffbe8' : '#6c7e9e';
      ctx.fillText(String(i + 1), pt.x, pt.y + 0.5);

      if (rec.starFound) {
        ctx.font = '13px sans-serif';
        ctx.fillText('⭐', pt.x + 15, pt.y - 14);
      }

      if (isCurrent) {
        const bob = Math.sin(time * 5) * 3.5;
        ctx.font = '15px sans-serif';
        ctx.fillText('🛷', pt.x, pt.y - 26 + bob);
      }

      if (unlocked) {
        ctx.font = '700 11px Nunito, sans-serif';
        ctx.fillStyle = isSelected ? '#ffe078' : '#d6e9ff';
        const shortName = lvl.name.replace('The ', '').replace('Christmas Eve — ', '');
        ctx.fillText(shortName, pt.x, pt.y + 27);
      }
    });

    animId = requestAnimationFrame(drawMap);
  };
  animId = requestAnimationFrame(drawMap);

  return () => {
    cancelAnimationFrame(animId);
  };
}
