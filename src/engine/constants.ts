import { AchievementDef, BiomeId, KeyBindings } from './types';

export const NATIVE_W = 480;
export const NATIVE_H = 270;

export const GRAVITY = 560;
export const MAX_FALL_SPEED = 290;
export const WALK_SPEED = 94;
export const RUN_SPEED = 140;
export const JUMP_VELOCITY = -238;
export const JUMP_CUT_MULTIPLIER = 0.48;
export const COYOTE_TIME = 0.11;
export const JUMP_BUFFER_TIME = 0.12;

export const GROUND_ACCEL = 860;
export const GROUND_DECEL = 940;
export const ICE_ACCEL = 220;
export const ICE_DECEL = 95;
export const AIR_ACCEL = 580;
export const AIR_DECEL = 240;

export const SPEEDSTER_LIMIT_SECONDS = 720; // 12 minutes

export const GIFT_VALUES = {
  small_gift: 1,
  large_gift: 3,
  golden_gift: 5,
  golden_star: 0,
  snowflake: 0,
} as const;

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  jump: ['Space', 'ArrowUp', 'KeyW', 'KeyZ'],
  run: ['ShiftLeft', 'ShiftRight', 'KeyX'],
  interact: ['KeyE', 'Enter', 'ArrowDown', 'KeyS'],
  pause: ['Escape', 'KeyP'],
};

export const BIOME_ORDER: BiomeId[] = [
  'north_pole',
  'evergreen_forest',
  'gingerbread_kingdom',
  'frozen_lake',
  'snowfall_summit',
  'christmas_village',
  'northern_lights',
  'christmas_express',
  'real_world',
  'final_delivery',
];

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'home_for_christmas',
    name: 'Home for Christmas',
    description: 'Complete your first Great Christmas Delivery.',
    icon: '🏠',
  },
  {
    id: 'untouched_snow',
    name: 'Untouched Snow',
    description: 'Complete any stage without dying.',
    icon: '❄️',
  },
  {
    id: 'santas_favourite',
    name: "Santa's Favourite",
    description: 'Collect every single gift in one delivery run.',
    icon: '🎁',
  },
  {
    id: 'christmas_speedster',
    name: 'Christmas Speedster',
    description: 'Complete the full delivery in under 12 minutes.',
    icon: '🛷',
  },
  {
    id: 'a_little_extra_magic',
    name: 'A Little Extra Magic',
    description: 'Find all 10 hidden golden stars across every biome.',
    icon: '⭐',
  },
  {
    id: 'village_helper',
    name: 'Village Helper',
    description: "Try all four optional activities in Santa's Town.",
    icon: '🎄',
  },
  {
    id: 'master_wrapper',
    name: 'Master Gift Wrapper',
    description: 'Score 180 or more in the Gift Wrapping workshop.',
    icon: '🎀',
  },
  {
    id: 'snowball_champ',
    name: 'Snowball Sharpshooter',
    description: 'Score 150 or more in the Snowball Challenge.',
    icon: '⛄',
  },
  {
    id: 'flawless_delivery',
    name: 'Starlight Courier',
    description: 'Complete an entire delivery from CP 0 to 10 with zero deaths.',
    icon: '✨',
  },
];

export const PALETTE = {
  midnightDeep: '#091126',
  midnightMid: '#132245',
  midnightLight: '#1f3768',
  icyCyan: '#8be9ff',
  paleBlue: '#cdeeff',
  snowWhite: '#f5faff',
  snowShadow: '#b8d3ee',
  warmGold: '#ffd966',
  warmAmber: '#f29f4b',
  christmasRed: '#d93a45',
  christmasRedDark: '#8c1d2a',
  evergreen: '#1e6b4c',
  evergreenDark: '#104031',
  evergreenLight: '#3fa36f',
  auroraGreen: '#55f2b4',
  auroraPurple: '#b07cff',
  woodWarm: '#8c5332',
  woodDark: '#4f2c1b',
  woodLight: '#b9784a',
  fireOrange: '#ff7b36',
  fireYellow: '#ffe275',
};
