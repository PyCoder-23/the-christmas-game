import { LevelDef } from '../../engine/types';
import { dec, giftArc, giftRow, groundSeg, makeGift, plat } from './levelHelpers';

export const level03Gingerbread: LevelDef = {
  index: 2,
  stageNumber: 3,
  biome: 'gingerbread_kingdom',
  name: 'Gingerbread Kingdom',
  subtitle: 'Warm hot-chocolate rivers, candy bridges & marshmallow canyons',
  description: 'A bright, sweet holiday wonderland! Bounce off giant marshmallows, ride warm cocoa updrafts, and soar over chocolate waterfalls.',
  track: 'gingerbread_kingdom',
  width: 2680,
  height: 270,
  spawn: { x: 34, y: 196 },
  midCheckpoint: { x: 1388, y: 196 },
  goalX: 2580,
  goalY: 218,
  checkpointStart: 2,
  checkpointEnd: 3,
  snowDensity: 0.6,
  platforms: [
    // ACT 1: Gingerbread Village Square & First Marshmallow Bounce!
    groundSeg(0, 220, 235, 'gingerbread'),
    plat(190, 208, 32, 12, 'marshmallow', { bouncy: 292 }),
    plat(248, 156, 76, 9, 'candycane'),
    groundSeg(308, 220, 140, 'gingerbread'),

    // ACT 2: Steaming Hot-Chocolate River Crossing (Peppermint Rafts + Warm Cocoa Updraft!)
    plat(484, 204, 52, 9, 'candycane', { moving: { dx: 28, dy: 0, speed: 1.7 } }),
    plat(596, 184, 52, 9, 'candycane', { moving: { dx: 0, dy: 24, speed: 1.6, phase: 1.0 } }),
    groundSeg(682, 212, 220, 'gingerbread'),

    // ACT 3: Twin Marshmallow Canyon & Sugarplum Spire (Hidden Golden Star!)
    plat(856, 200, 32, 12, 'marshmallow', { bouncy: 300 }),
    plat(920, 148, 68, 9, 'candycane'),
    plat(1014, 118, 66, 9, 'candycane'), // 30px step up to Sugarplum Spire!
    groundSeg(944, 222, 200, 'gingerbread'),
    plat(1100, 210, 32, 12, 'marshmallow', { bouncy: 284 }),

    // ACT 4: Wide Cocoa Falls Crossing -> Mid-Realm Gingerbread Plaza!
    plat(1176, 174, 54, 9, 'candycane', { moving: { dx: 34, dy: 0, speed: 1.75 } }),
    plat(1290, 192, 54, 9, 'candycane', { moving: { dx: 28, dy: 0, speed: 1.55, phase: 2.1 } }),
    groundSeg(1372, 216, 215, 'gingerbread'),

    // ACT 5: Extended Chocolate River Gorge — Wafer Islands, Cocoa Steam Updraft & Marshmallow Vault!
    plat(1624, 202, 56, 9, 'gingerbread'),
    plat(1716, 182, 56, 9, 'candycane'),
    plat(1808, 202, 34, 12, 'marshmallow', { bouncy: 295 }),
    plat(1876, 148, 72, 9, 'candycane'),
    groundSeg(1916, 218, 165, 'gingerbread'),

    // ACT 6: Peppermint Sky-Gondolas & Starlight Boost Ring over Grand Chocolate Cascade!
    plat(2118, 198, 52, 9, 'candycane', { moving: { dx: 0, dy: 24, speed: 1.6 } }),
    plat(2212, 180, 56, 9, 'candycane', { moving: { dx: 34, dy: 0, speed: 1.75, phase: 1.4 } }),
    plat(2332, 194, 54, 9, 'gingerbread'),
    plat(2418, 206, 32, 12, 'marshmallow', { bouncy: 278 }),
    groundSeg(2466, 218, 214, 'gingerbread'),
  ],
  updrafts: [
    // Warm rising sweet cocoa-steam updrafts!
    { x: 548, y: 126, w: 34, h: 120, liftSpeed: -145, color: '#ffe6c7' },
    { x: 1682, y: 126, w: 30, h: 120, liftSpeed: -145, color: '#ffe6c7' },
  ],
  boostRings: [
    { x: 2295, y: 146, boostVx: 138, boostVy: -195 },
  ],
  collectibles: [
    ...giftRow('l3', 1, 96, 200, 3, 22, 'small_gift'),
    ...giftRow('l3', 4, 258, 136, 3, 22, 'small_gift'),
    makeGift('l3', 7, 372, 198, 'large_gift'),
    makeGift('l3', 8, 506, 174, 'small_gift'),
    makeGift('l3', 9, 618, 146, 'snowflake'),
    ...giftRow('l3', 10, 728, 190, 3, 24, 'small_gift'),
    makeGift('l3', 13, 948, 128, 'large_gift'),
    makeGift('l3', 14, 1044, 96, 'golden_star', true),
    ...giftArc('l3', 15, 986, 200, 3, 24, 10, 'small_gift'),
    makeGift('l3', 18, 1198, 148, 'golden_gift'),
    makeGift('l3', 19, 1312, 168, 'small_gift'),
    ...giftRow('l3', 20, 1448, 194, 3, 24, 'small_gift'),
    makeGift('l3', 23, 1648, 180, 'small_gift'),
    makeGift('l3', 24, 1740, 160, 'large_gift'),
    ...giftRow('l3', 25, 1888, 128, 2, 28, 'small_gift'),
    makeGift('l3', 27, 2140, 158, 'snowflake'),
    makeGift('l3', 28, 2236, 154, 'golden_gift'),
    makeGift('l3', 29, 2354, 172, 'large_gift'),
    ...giftRow('l3', 30, 2494, 196, 2, 24, 'small_gift'),
  ],
  hazards: [
    { x: 235, y: 248, w: 73, h: 24, kind: 'chocolate' },
    { x: 448, y: 248, w: 234, h: 24, kind: 'chocolate' },
    { x: 902, y: 248, w: 42, h: 24, kind: 'chocolate' },
    { x: 1144, y: 248, w: 228, h: 24, kind: 'chocolate' },
    { x: 1587, y: 248, w: 329, h: 24, kind: 'chocolate' },
    { x: 2081, y: 248, w: 385, h: 24, kind: 'chocolate' },
    { x: 785, y: 202, w: 16, h: 10, kind: 'icicle' },
    { x: 1995, y: 208, w: 16, h: 10, kind: 'icicle' },
  ],
  decorations: [
    dec(52, 220, 'ginger_house'),
    dec(148, 220, 'candy_tree'),
    dec(346, 220, 'candy_tree'),
    dec(704, 212, 'ginger_house'),
    dec(818, 212, 'candy_tree'),
    dec(968, 222, 'ginger_house'),
    dec(1058, 222, 'candy_tree'),
    dec(1420, 216, 'ginger_house'),
    dec(1532, 216, 'lamp'),
    dec(1560, 216, 'candy_tree'),
    dec(1934, 218, 'ginger_house'),
    dec(2044, 218, 'candy_tree'),
    dec(2510, 218, 'lamp'),
    dec(2625, 218, 'candy_tree'),
  ],
  secrets: [{ x: 1008, y: 86, w: 78, h: 42 }],
};
