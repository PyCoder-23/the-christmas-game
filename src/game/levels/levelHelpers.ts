import { CollectibleDef, CollectibleKind, DecorationDef, HazardDef, PlatformDef } from '../../engine/types';

export function giftArc(
  prefix: string,
  startIdx: number,
  x0: number,
  y0: number,
  count: number,
  dx: number,
  arcH = 14,
  kind: CollectibleKind = 'small_gift'
): CollectibleDef[] {
  const out: CollectibleDef[] = [];
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    out.push({
      id: `${prefix}_g_${startIdx + i}`,
      x: Math.round(x0 + i * dx),
      y: Math.round(y0 - Math.sin(t * Math.PI) * arcH),
      kind,
    });
  }
  return out;
}

export function giftRow(
  prefix: string,
  startIdx: number,
  x0: number,
  y: number,
  count: number,
  dx: number,
  kind: CollectibleKind = 'small_gift'
): CollectibleDef[] {
  return giftArc(prefix, startIdx, x0, y, count, dx, 0, kind);
}

export function makeGift(
  prefix: string,
  idx: number,
  x: number,
  y: number,
  kind: CollectibleKind,
  secret = false
): CollectibleDef {
  return { id: `${prefix}_${kind}_${idx}`, x, y, kind, secret };
}

export function groundSeg(x: number, y: number, w: number, kind: PlatformDef['kind'] = 'snow'): PlatformDef {
  return { x, y, w, h: 270 - y + 10, kind, slippery: kind === 'ice' };
}

export function plat(
  x: number,
  y: number,
  w: number,
  h: number,
  kind: PlatformDef['kind'],
  opts?: Partial<PlatformDef>
): PlatformDef {
  return { x, y, w, h, kind, slippery: kind === 'ice', ...opts };
}

export function snowballPatrol(minX: number, maxX: number, groundY: number, speed = 52): HazardDef {
  return {
    x: minX,
    y: groundY - 12,
    w: 12,
    h: 12,
    kind: 'snowball',
    patrol: { minX, maxX, speed },
  };
}

export function wispPatrol(x: number, minY: number, maxY: number, speed = 36): HazardDef {
  return {
    x,
    y: minY,
    w: 12,
    h: 12,
    kind: 'frost_wisp',
    patrol: { minX: x, maxX: x, speed, vertical: true, minY, maxY },
  };
}

export function dec(x: number, y: number, kind: DecorationDef['kind'], variant = 0): DecorationDef {
  return { x, y, kind, variant };
}
