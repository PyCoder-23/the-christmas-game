import { PlatformDef, Rect } from '../engine/types';

export interface ActivePlatform {
  def: PlatformDef;
  x: number;
  y: number;
  w: number;
  h: number;
  dx: number;
  dy: number;
  // Fragile crumbling frost-platform state
  state: 'solid' | 'shaking' | 'broken';
  stateTimer: number;
}

export function createActivePlatforms(defs: PlatformDef[]): ActivePlatform[] {
  return defs.map((def) => ({
    def,
    x: def.x,
    y: def.y,
    w: def.w,
    h: def.h,
    dx: 0,
    dy: 0,
    state: 'solid',
    stateTimer: 0,
  }));
}

export function resetActivePlatforms(platforms: ActivePlatform[]): void {
  for (const p of platforms) {
    p.state = 'solid';
    p.stateTimer = 0;
  }
}

export function updateActivePlatforms(platforms: ActivePlatform[], time: number, dt = 0.016): void {
  for (let i = 0; i < platforms.length; i++) {
    const p = platforms[i];

    // Fragile platform crumble & magical re-freeze cycle
    if (p.def.fragile) {
      if (p.state === 'shaking') {
        p.stateTimer -= dt;
        if (p.stateTimer <= 0) {
          p.state = 'broken';
          p.stateTimer = 2.8; // reforms after 2.8s!
        }
      } else if (p.state === 'broken') {
        p.stateTimer -= dt;
        if (p.stateTimer <= 0) {
          p.state = 'solid';
          p.stateTimer = 0;
        }
      }
    }

    if (!p.def.moving) {
      p.dx = 0;
      p.dy = 0;
      continue;
    }
    const m = p.def.moving;
    const phase = m.phase ?? 0;
    const t = Math.sin(time * m.speed + phase);
    const nx = p.def.x + m.dx * t;
    const ny = p.def.y + m.dy * t;
    p.dx = nx - p.x;
    p.dy = ny - p.y;
    p.x = nx;
    p.y = ny;
  }
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
