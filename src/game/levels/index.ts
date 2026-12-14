import { BiomeId, LevelDef } from '../../engine/types';
import { level01NorthPole } from './level01_northPole';
import { level02EvergreenForest } from './level02_evergreenForest';
import { level03Gingerbread } from './level03_gingerbread';
import { level04FrozenLake } from './level04_frozenLake';
import { level05SnowfallSummit } from './level05_snowfallSummit';
import { level06ChristmasVillage } from './level06_christmasVillage';
import { level07NorthernLights } from './level07_northernLights';
import { level08ChristmasExpress } from './level08_christmasExpress';
import { level09RealWorld } from './level09_realWorld';
import { level10FinalDelivery } from './level10_finalDelivery';

export const LEVELS: LevelDef[] = [
  level01NorthPole,
  level02EvergreenForest,
  level03Gingerbread,
  level04FrozenLake,
  level05SnowfallSummit,
  level06ChristmasVillage,
  level07NorthernLights,
  level08ChristmasExpress,
  level09RealWorld,
  level10FinalDelivery,
];

export function isGiftCollectible(kind: string): boolean {
  return kind === 'small_gift' || kind === 'large_gift' || kind === 'golden_gift';
}

export function getLevelGiftCount(level: LevelDef): number {
  return level.collectibles.filter((c) => isGiftCollectible(c.kind)).length;
}

export function getLevelSnowflakeCount(level: LevelDef): number {
  return level.collectibles.filter((c) => c.kind === 'snowflake').length;
}

export function getTotalGameGiftCount(): number {
  return LEVELS.reduce((sum, lvl) => sum + getLevelGiftCount(lvl), 0);
}

export function getTotalGameStarCount(): number {
  return LEVELS.reduce(
    (sum, lvl) => sum + lvl.collectibles.filter((c) => c.kind === 'golden_star').length,
    0
  );
}

export function getStageTotalsMap(): Record<BiomeId, { totalGifts: number; totalSnowflakes: number }> {
  const out = {} as Record<BiomeId, { totalGifts: number; totalSnowflakes: number }>;
  for (const lvl of LEVELS) {
    out[lvl.biome] = {
      totalGifts: getLevelGiftCount(lvl),
      totalSnowflakes: getLevelSnowflakeCount(lvl),
    };
  }
  return out;
}
