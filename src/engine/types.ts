export type BiomeId =
  | 'north_pole'
  | 'evergreen_forest'
  | 'gingerbread_kingdom'
  | 'frozen_lake'
  | 'snowfall_summit'
  | 'christmas_village'
  | 'northern_lights'
  | 'christmas_express'
  | 'real_world'
  | 'final_delivery';

export type TrackId = 'santas_town' | BiomeId;

export type SceneId = 'cover' | 'lodge' | 'town' | 'adventure' | 'ending';

export type InputAction = 'left' | 'right' | 'jump' | 'run' | 'interact' | 'pause';

export type KeyBindings = Record<InputAction, string[]>;

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type PlatformKind =
  | 'snow'
  | 'wood'
  | 'bridge'
  | 'branch'
  | 'gingerbread'
  | 'candycane'
  | 'marshmallow'
  | 'ice'
  | 'rock'
  | 'roof'
  | 'aurora'
  | 'train'
  | 'street'
  | 'hedge'
  | 'porch';

export interface PlatformDef {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: PlatformKind;
  oneWay?: boolean;
  slippery?: boolean;
  bouncy?: number; // upward velocity magnitude on land
  fragile?: boolean; // shimmers & crumbles 0.65s after stepping on, reforms 3s later!
  conveyorVx?: number; // gentle horizontal glide push (e.g. frosted sled chute)
  moving?: {
    dx: number;
    dy: number;
    speed: number;
    phase?: number;
  };
}

export interface UpdraftDef {
  x: number;
  y: number; // top of updraft column
  w: number;
  h: number; // height of updraft column
  liftSpeed?: number; // target upward velocity (default -155)
  color?: string;
}

export interface BoostRingDef {
  x: number;
  y: number;
  boostVx?: number;
  boostVy?: number;
}

export type CollectibleKind = 'small_gift' | 'large_gift' | 'golden_gift' | 'golden_star' | 'snowflake';

export interface CollectibleDef {
  id: string;
  x: number;
  y: number;
  kind: CollectibleKind;
  secret?: boolean;
}

export type HazardKind = 'icicle' | 'snowball' | 'chocolate' | 'chasm_spikes' | 'steam' | 'frost_wisp';

export interface HazardDef {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: HazardKind;
  patrol?: {
    minX: number;
    maxX: number;
    speed: number;
    vertical?: boolean;
    minY?: number;
    maxY?: number;
  };
  cycle?: {
    onSec: number;
    offSec: number;
    phase?: number;
  };
}

export type DecorationKind =
  | 'pine_tree'
  | 'giant_pine'
  | 'lamp'
  | 'snowman'
  | 'candy_tree'
  | 'ginger_house'
  | 'ice_crystal'
  | 'frozen_waterfall'
  | 'village_house'
  | 'market_stall'
  | 'star_arch'
  | 'suburban_house'
  | 'snowy_car'
  | 'mailbox'
  | 'fence'
  | 'wreath_post'
  | 'boy_house'
  | 'signpost'
  | 'forest_critter'
  | 'villager_npc'
  | 'train_wheel';

export interface DecorationDef {
  x: number;
  y: number;
  kind: DecorationKind;
  variant?: number;
  label?: string;
}

export interface SecretZoneDef {
  x: number;
  y: number;
  w: number;
  h: number;
  hint?: string;
}

export interface LevelDef {
  index: number; // 0..9
  stageNumber: number; // 1..10
  biome: BiomeId;
  name: string;
  subtitle: string;
  description: string;
  track: TrackId;
  width: number;
  height: number;
  spawn: Vec2;
  midCheckpoint?: Vec2;
  goalX: number;
  goalY: number;
  checkpointStart: number; // 0..9
  checkpointEnd: number; // 1..10
  windStrength?: number; // px/s² horizontal gust
  windGustPeriod?: number;
  gravityScale?: number;
  snowDensity: number;
  hasAurora?: boolean;
  trainSpeed?: number;
  platforms: PlatformDef[];
  collectibles: CollectibleDef[];
  hazards: HazardDef[];
  decorations: DecorationDef[];
  updrafts?: UpdraftDef[];
  boostRings?: BoostRingDef[];
  secrets?: SecretZoneDef[];
}

export interface TreeOrnament {
  x: number; // normalized 0..1 on tree canvas
  y: number;
  kind: 'bauble_red' | 'bauble_gold' | 'bauble_cyan' | 'bauble_purple' | 'candy' | 'bell' | 'bow';
}

export interface TreeDesign {
  ornaments: TreeOrnament[];
  lightsStyle: 'warm' | 'rainbow' | 'aurora' | 'none';
  hasStar: boolean;
  garlandColor: 'gold' | 'red' | 'silver' | 'none';
}

export interface StageProgressRecord {
  unlocked: boolean;
  completed: boolean;
  bestGifts: number;
  totalGifts: number;
  starFound: boolean;
  bestSnowflakes: number;
  totalSnowflakes: number;
  bestDeaths: number | null;
}

export interface CurrentRunData {
  active: boolean;
  checkpoint: number; // 0..10
  stageIndex: number; // 0..9
  committedGiftIds: string[];
  committedStarIds: string[];
  committedSnowflakeIds: string[];
  committedGiftValue: number;
  elapsedSeconds: number;
  deaths: number;
  stageDeaths: number; // deaths on current stage for Untouched Snow
  completedRun: boolean;
}

export interface MinigameScores {
  treeDecoratedCount: number;
  giftWrappingBest: number;
  reindeerCareSessions: number;
  snowballBest: number;
}

export interface LifetimeStats {
  deliveriesCompleted: number;
  bestCompletionTime: number | null; // seconds
  highestGiftsSingleRun: number;
  totalGiftsCollected: number;
  totalDeaths: number;
  totalPlaytimeSeconds: number;
  highestCompletionPct: number;
  minigamesPlayed: {
    tree: boolean;
    wrapping: boolean;
    reindeer: boolean;
    snowball: boolean;
  };
  minigameScores: MinigameScores;
  achievements: string[];
  stages: Record<BiomeId, StageProgressRecord>;
}

export interface GameSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  reducedEffects: boolean;
  touchControls: 'auto' | 'on' | 'off';
  keyBindings: KeyBindings;
}

export interface SaveData {
  version: number;
  currentRun: CurrentRunData;
  lifetime: LifetimeStats;
  treeDesign: TreeDesign;
  settings: GameSettings;
}

export interface AchievementDef {
  id: string;
  name: string;
  description: string;
  icon: string;
}

export interface InteractiveZone {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  prompt: string;
  highlight?: boolean;
  onInteract: () => void;
}
