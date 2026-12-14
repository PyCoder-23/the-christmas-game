import { LevelDef } from '../../engine/types';
import { dec, giftArc, giftRow, groundSeg, makeGift, plat } from './levelHelpers';

export const level01NorthPole: LevelDef = {
  index: 0,
  stageNumber: 1,
  biome: 'north_pole',
  name: 'The North Pole',
  subtitle: 'Beyond the village gate into the snowy wilderness',
  description: 'A gentle snowy trail of pine trees, wooden bridges, and warm golden trail lanterns.',
  track: 'north_pole',
  width: 1640,
  height: 270,
  spawn: { x: 34, y: 196 },
  goalX: 1550,
  goalY: 220,
  checkpointStart: 0,
  checkpointEnd: 1,
  snowDensity: 0.85,
  hasAurora: true,
  platforms: [
    // Starting snowy meadow
    groundSeg(0, 220, 290, 'snow'),
    // Balanced 30px solid timber plank (22px walking headroom under, effortless forward jump on!)
    plat(195, 190, 66, 8, 'wood'),
    // Timber footbridge over snowy stream
    plat(304, 206, 48, 8, 'bridge'),
    groundSeg(366, 220, 170, 'snow'),
    // Gentle snowy hill & upper lookout plank (30px step!)
    groundSeg(536, 196, 165, 'snow'),
    plat(595, 166, 62, 8, 'wood'),
    // Scenic valley with comfortable 30px solid stair ascent to secret Pine Lookout Star!
    groundSeg(742, 218, 225, 'snow'),
    plat(774, 188, 54, 8, 'wood'),
    plat(846, 158, 56, 8, 'wood'),
    plat(922, 128, 66, 8, 'wood'),
    // Moving snowy bridge lift across icy ravine
    plat(1002, 208, 52, 9, 'bridge', { moving: { dx: 34, dy: 0, speed: 1.45 } }),
    groundSeg(1100, 212, 215, 'snow'),
    plat(1165, 182, 72, 8, 'wood'),
    // Final festive lane walking straight through the realm archway!
    groundSeg(1352, 220, 288, 'snow'),
  ],
  boostRings: [
    // Fun introductory Starlight Boost Ring soaring over the stream to the hill!
    { x: 1326, y: 186, boostVx: 135, boostVy: -210 },
  ],
  collectibles: [
    ...giftRow('l1', 1, 96, 200, 3, 22, 'small_gift'),
    ...giftRow('l1', 4, 208, 170, 2, 24, 'small_gift'),
    makeGift('l1', 6, 326, 184, 'large_gift'),
    ...giftArc('l1', 7, 412, 196, 3, 24, 12, 'small_gift'),
    makeGift('l1', 10, 620, 146, 'large_gift'),
    ...giftRow('l1', 11, 784, 168, 2, 22, 'small_gift'),
    makeGift('l1', 13, 954, 106, 'golden_star', true),
    makeGift('l1', 14, 1022, 182, 'snowflake'),
    ...giftArc('l1', 15, 1172, 162, 3, 22, 10, 'small_gift'),
    makeGift('l1', 18, 1326, 164, 'golden_gift'),
    ...giftRow('l1', 19, 1396, 200, 3, 24, 'small_gift'),
    makeGift('l1', 22, 1482, 186, 'snowflake'),
  ],
  hazards: [
    { x: 632, y: 186, w: 14, h: 10, kind: 'icicle' },
    { x: 1215, y: 202, w: 14, h: 10, kind: 'icicle' },
  ],
  decorations: [
    dec(24, 220, 'signpost'),
    dec(80, 220, 'pine_tree'),
    dec(148, 220, 'lamp'),
    dec(268, 220, 'snowman'),
    dec(398, 220, 'pine_tree'),
    dec(492, 220, 'lamp'),
    dec(560, 196, 'wreath_post'),
    dec(672, 196, 'pine_tree'),
    dec(760, 218, 'lamp'),
    dec(922, 218, 'pine_tree'),
    dec(1124, 212, 'snowman'),
    dec(1280, 212, 'lamp'),
    dec(1386, 220, 'pine_tree'),
    dec(1476, 220, 'lamp'),
    dec(1605, 220, 'pine_tree'),
  ],
  secrets: [{ x: 916, y: 94, w: 80, h: 42 }],
};
