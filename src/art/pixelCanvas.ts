export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

export function bakePixelGrid(
  rows: string[],
  palette: Record<string, string>,
  scale = 1
): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0]?.length ?? 1;
  const c = makeCanvas(w * scale, h * scale);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const col = palette[ch];
      if (!col) continue;
      ctx.fillStyle = col;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  return c;
}

export function flipCanvasX(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = makeCanvas(src.width, src.height);
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

export function drawGlow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  colorInner: string,
  alpha = 0.3
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, 0.5, x, y, radius);
  g.addColorStop(0, colorInner);
  g.addColorStop(0.45, colorInner);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPixelStringLights(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  time: number,
  sag = 5,
  colors = ['#ff6b6b', '#ffe07d', '#68f2bd', '#8be4ff']
): void {
  const dist = Math.hypot(x2 - x1, y2 - y1);
  const bulbs = Math.max(4, Math.floor(dist / 9));

  // Delicate curved dark wire
  ctx.save();
  ctx.strokeStyle = 'rgba(20, 28, 46, 0.85)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.quadraticCurveTo((x1 + x2) / 2, (y1 + y2) / 2 + sag * 1.45, x2, y2);
  ctx.stroke();

  // Warm fairy-light bulbs with soft halo
  for (let i = 1; i < bulbs; i++) {
    const t = i / bulbs;
    const inv = 1 - t;
    const px = inv * inv * x1 + 2 * inv * t * ((x1 + x2) / 2) + t * t * x2;
    const py = inv * inv * y1 + 2 * inv * t * ((y1 + y2) / 2 + sag * 1.45) + t * t * y2;
    const col = colors[i % colors.length];
    const twinkle = 0.68 + 0.32 * Math.sin(time * 3.4 + i * 1.5);

    ctx.globalAlpha = twinkle * 0.35;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(px, py + 1, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = twinkle;
    ctx.fillStyle = col;
    ctx.fillRect(px - 0.8, py + 0.2, 1.6, 1.8);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(px - 0.3, py + 0.4, 0.7, 0.7);
  }
  ctx.restore();
}

export function drawPixelText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color = '#fdf6e3',
  align: CanvasTextAlign = 'center',
  size = 6.5
): void {
  ctx.save();
  ctx.font = `700 ${size}px 'Nunito', system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(7, 11, 24, 0.88)';
  ctx.fillText(text, x + 0.6, y + 0.7);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
  ctx.restore();
}
