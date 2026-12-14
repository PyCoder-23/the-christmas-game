import { drawPineTree, drawVillageChristmasTree } from '../../art/backgrounds';
import { drawGlow, drawPixelStringLights } from '../../art/pixelCanvas';
import { getSpriteAtlas } from '../../art/sprites';
import { AudioManager } from '../../engine/audio/audioManager';
import { SaveManager } from '../../engine/save';
import { TreeDesign, TreeOrnament } from '../../engine/types';

const ORNAMENT_TOOLS: Array<{ kind: TreeOrnament['kind']; label: string; color: string }> = [
  { kind: 'bauble_red', label: 'Red Bauble', color: '#e83b4a' },
  { kind: 'bauble_gold', label: 'Gold Bauble', color: '#ffd966' },
  { kind: 'bauble_cyan', label: 'Ice Bauble', color: '#6fe3ff' },
  { kind: 'bauble_purple', label: 'Aurora Orb', color: '#be7bff' },
  { kind: 'candy', label: 'Candy Cane', color: '#ff6b81' },
  { kind: 'bell', label: 'Gold Bell', color: '#f2c14e' },
  { kind: 'bow', label: 'Festive Bow', color: '#ff4d6d' },
];

export function mountTreeDecoratingMinigame(
  container: HTMLElement,
  save: SaveManager,
  audio: AudioManager,
  onClose: () => void
): () => void {
  const design: TreeDesign = {
    ornaments: save.data.treeDesign.ornaments.map((o) => ({ ...o })),
    lightsStyle: save.data.treeDesign.lightsStyle,
    hasStar: save.data.treeDesign.hasStar,
    garlandColor: save.data.treeDesign.garlandColor,
  };

  let selectedTool: TreeOrnament['kind'] = 'bauble_red';
  let animId = 0;
  let time = 0;
  const sparkles: Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string }> = [];

  container.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card wide">
        <div class="modal-header">
          <h2 class="modal-title">🎄 Decorate the Village Tree</h2>
          <button class="btn-close" data-close>&times;</button>
        </div>
        <div class="modal-body" style="display:flex; flex-wrap:wrap; gap:16px; align-items:flex-start;">
          <div class="minigame-canvas-wrap" style="flex:0 0 auto; margin:0 auto;">
            <canvas class="minigame-canvas" id="tree-mini-canvas" width="320" height="260" style="width:min(320px, 100%);height:auto;cursor:crosshair;"></canvas>
          </div>
          <div style="flex:1; min-width:220px;">
            <p style="margin:0 0 10px; font-size:13px; color:var(--text-cream); line-height:1.45;">
              Tap or click right on the pine branches to hang ornaments! Everything you add lights up the real tree out in Santa's Town.
            </p>
            <div class="section-heading">Pick an Ornament</div>
            <div id="orn-buttons" style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;"></div>

            <div class="section-heading">Fairy Lights</div>
            <div id="light-buttons" style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;"></div>

            <div class="section-heading">Garland &amp; Topper</div>
            <div id="garland-buttons" style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:12px;"></div>

            <div style="display:flex; flex-wrap:wrap; gap:7px;">
              <button class="btn btn-sm" id="btn-toggle-star"></button>
              <button class="btn btn-sm" id="btn-undo-orn">↩ Undo</button>
              <button class="btn btn-sm" id="btn-clear-orn">Clear All</button>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <span style="margin-right:auto; font-size:12px; color:var(--text-muted);" id="orn-count"></span>
          <button class="btn" data-close>Cancel</button>
          <button class="btn btn-green" id="btn-save-tree">✨ Save Tree</button>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#tree-mini-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const ornWrap = container.querySelector('#orn-buttons')!;
  const lightWrap = container.querySelector('#light-buttons')!;
  const garlandWrap = container.querySelector('#garland-buttons')!;
  const countEl = container.querySelector('#orn-count')!;
  const starBtn = container.querySelector('#btn-toggle-star') as HTMLButtonElement;

  const renderControls = () => {
    ornWrap.innerHTML = '';
    for (const t of ORNAMENT_TOOLS) {
      const b = document.createElement('button');
      b.className = `btn btn-sm ${selectedTool === t.kind ? 'btn-gold' : ''}`;
      b.innerHTML = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${t.color};margin-right:5px;"></span>${t.label}`;
      b.onclick = () => {
        selectedTool = t.kind;
        audio.playSfx('ui_click');
        renderControls();
      };
      ornWrap.appendChild(b);
    }

    lightWrap.innerHTML = '';
    const lights: Array<{ id: TreeDesign['lightsStyle']; label: string }> = [
      { id: 'warm', label: 'Warm Gold' },
      { id: 'rainbow', label: 'Rainbow' },
      { id: 'aurora', label: 'Aurora' },
      { id: 'none', label: 'Off' },
    ];
    for (const l of lights) {
      const b = document.createElement('button');
      b.className = `btn btn-sm ${design.lightsStyle === l.id ? 'btn-gold' : ''}`;
      b.textContent = l.label;
      b.onclick = () => {
        design.lightsStyle = l.id;
        audio.playSfx('ornament', 2);
        renderControls();
      };
      lightWrap.appendChild(b);
    }

    garlandWrap.innerHTML = '';
    const garlands: Array<{ id: TreeDesign['garlandColor']; label: string }> = [
      { id: 'gold', label: 'Gold Tinsel' },
      { id: 'red', label: 'Crimson' },
      { id: 'silver', label: 'Frost Silver' },
      { id: 'none', label: 'None' },
    ];
    for (const g of garlands) {
      const b = document.createElement('button');
      b.className = `btn btn-sm ${design.garlandColor === g.id ? 'btn-gold' : ''}`;
      b.textContent = g.label;
      b.onclick = () => {
        design.garlandColor = g.id;
        audio.playSfx('ornament', 4);
        renderControls();
      };
      garlandWrap.appendChild(b);
    }

    starBtn.textContent = design.hasStar ? '⭐ Star On Top' : '⭐ Put Star On Top';
    countEl.textContent = `Ornaments: ${design.ornaments.length} / 32`;
  };

  renderControls();

  canvas.addEventListener('pointerdown', (e) => {
    const rect = canvas.getBoundingClientRect();
    // Logical 160x130 coordinate space (canvas is 320x260 = 2x crisp!)
    const px = ((e.clientX - rect.left) / rect.width) * 160;
    const py = ((e.clientY - rect.top) / rect.height) * 130;

    // Tree occupies cx=80, baseY=116, w=74, h=98
    const tx = (px - (80 - 37)) / 74;
    const ty = (py - (116 - 98)) / 98;
    if (ty < 0.12 || ty > 0.88) return;
    const halfWidth = 0.08 + ty * 0.45;
    if (Math.abs(tx - 0.5) > halfWidth) return;

    if (design.ornaments.length >= 32) design.ornaments.shift();
    design.ornaments.push({ x: tx, y: ty, kind: selectedTool });
    audio.playSfx('ornament', design.ornaments.length);
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10;
      sparkles.push({
        x: px,
        y: py,
        vx: Math.cos(a) * (16 + Math.random() * 18),
        vy: Math.sin(a) * (16 + Math.random() * 18),
        life: 0.65,
        color: i % 2 === 0 ? '#ffe078' : '#ffffff',
      });
    }
    renderControls();
  });

  starBtn.onclick = () => {
    design.hasStar = !design.hasStar;
    audio.playSfx(design.hasStar ? 'collect_star' : 'ui_click');
    renderControls();
  };
  (container.querySelector('#btn-undo-orn') as HTMLButtonElement).onclick = () => {
    design.ornaments.pop();
    audio.playSfx('ui_click');
    renderControls();
  };
  (container.querySelector('#btn-clear-orn') as HTMLButtonElement).onclick = () => {
    design.ornaments = [];
    audio.playSfx('ui_click');
    renderControls();
  };
  (container.querySelector('#btn-save-tree') as HTMLButtonElement).onclick = () => {
    save.data.treeDesign = design;
    save.recordMinigame('tree');
    audio.playSfx('level_complete');
    onClose();
  };
  container.querySelectorAll('[data-close]').forEach((el) => {
    (el as HTMLElement).onclick = () => {
      audio.playSfx('ui_click');
      onClose();
    };
  });

  const atlas = getSpriteAtlas();
  const loop = () => {
    time += 0.016;
    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);

    // Starry midnight aurora sky
    const sky = ctx.createLinearGradient(0, 0, 0, 130);
    sky.addColorStop(0, '#060d24');
    sky.addColorStop(0.55, '#132a57');
    sky.addColorStop(1, '#2a4d82');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 160, 130);

    // Undulating aurora ribbons overhead
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let x = 0; x < 160; x += 4) {
      const y = 12 + Math.sin(x * 0.04 + time * 1.1) * 5;
      const ag = ctx.createLinearGradient(0, y, 0, y + 26);
      ag.addColorStop(0, 'rgba(85, 245, 185, 0)');
      ag.addColorStop(0.5, 'rgba(85, 245, 185, 0.24)');
      ag.addColorStop(1, 'rgba(176, 124, 255, 0)');
      ctx.fillStyle = ag;
      ctx.fillRect(x, y, 4, 26);
    }
    ctx.restore();

    // Distant snowy mountains & side pines
    ctx.fillStyle = '#142a52';
    ctx.beginPath();
    ctx.moveTo(0, 116);
    ctx.lineTo(34, 62);
    ctx.lineTo(80, 116);
    ctx.lineTo(126, 56);
    ctx.lineTo(160, 116);
    ctx.fill();
    drawPineTree(ctx, 18, 116, 22, 34, time, false);
    drawPineTree(ctx, 144, 116, 22, 34, time, false);

    // Overhead festive string lights framing the square
    drawPixelStringLights(ctx, 4, 24, 156, 24, time, 6);

    // Sculpted snowy village square floor
    const fg = ctx.createLinearGradient(0, 114, 0, 130);
    fg.addColorStop(0, '#f5faff');
    fg.addColorStop(1, '#a9cceb');
    ctx.fillStyle = fg;
    ctx.fillRect(0, 114, 160, 16);

    // Warm golden ambient light radiating from the tree onto the snow!
    if (design.lightsStyle !== 'none') {
      drawGlow(ctx, 80, 74, 58, design.lightsStyle === 'aurora' ? '#6df5d4' : '#ffd873', 0.28);
    }

    // Giant Village Christmas Tree
    drawVillageChristmasTree(ctx, 80, 116, time, design, save.data.settings.reducedEffects);

    // Holly cheering happily beside the tree!
    const hollyFrame = Math.floor(time * 2.5) % 2;
    ctx.drawImage(atlas.npcElves[1][hollyFrame], 124, 94, 18, 22);

    // Soft falling snow
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 26; i++) {
      const sx = (i * 29 + time * 10 + Math.sin(time + i) * 3) % 160;
      const sy = (i * 19 + time * 17) % 118;
      ctx.globalAlpha = 0.55 + (i % 3) * 0.15;
      ctx.fillRect(sx, sy, i % 4 === 0 ? 1.5 : 1, i % 4 === 0 ? 1.5 : 1);
    }
    ctx.globalAlpha = 1;

    // Sparkle bursts
    for (let i = sparkles.length - 1; i >= 0; i--) {
      const s = sparkles[i];
      s.life -= 0.016;
      s.x += s.vx * 0.016;
      s.y += s.vy * 0.016;
      if (s.life <= 0) {
        sparkles.splice(i, 1);
        continue;
      }
      ctx.globalAlpha = s.life / 0.65;
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 1, s.y - 1, 2, 2);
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
