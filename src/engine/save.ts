import { ACHIEVEMENTS, BIOME_ORDER, DEFAULT_KEY_BINDINGS, SPEEDSTER_LIMIT_SECONDS } from './constants';
import { BiomeId, CurrentRunData, LifetimeStats, SaveData, StageProgressRecord, TreeDesign } from './types';

const STORAGE_KEY = 'great_christmas_delivery_save_v1';

export function createDefaultRun(): CurrentRunData {
  return {
    active: false,
    checkpoint: 0,
    stageIndex: 0,
    committedGiftIds: [],
    committedStarIds: [],
    committedSnowflakeIds: [],
    committedGiftValue: 0,
    elapsedSeconds: 0,
    deaths: 0,
    stageDeaths: 0,
    completedRun: false,
  };
}

export function createDefaultTree(): TreeDesign {
  return {
    ornaments: [
      { x: 0.48, y: 0.34, kind: 'bauble_red' },
      { x: 0.56, y: 0.44, kind: 'bauble_gold' },
      { x: 0.41, y: 0.52, kind: 'bauble_cyan' },
      { x: 0.53, y: 0.62, kind: 'bauble_red' },
      { x: 0.38, y: 0.72, kind: 'bauble_gold' },
      { x: 0.62, y: 0.74, kind: 'bell' },
    ],
    lightsStyle: 'warm',
    hasStar: true,
    garlandColor: 'gold',
  };
}

export function createDefaultStages(): Record<BiomeId, StageProgressRecord> {
  const stages = {} as Record<BiomeId, StageProgressRecord>;
  BIOME_ORDER.forEach((b, idx) => {
    stages[b] = {
      unlocked: idx === 0,
      completed: false,
      bestGifts: 0,
      totalGifts: 0,
      starFound: false,
      bestSnowflakes: 0,
      totalSnowflakes: 0,
      bestDeaths: null,
    };
  });
  return stages;
}

export function createDefaultLifetime(): LifetimeStats {
  return {
    deliveriesCompleted: 0,
    bestCompletionTime: null,
    highestGiftsSingleRun: 0,
    totalGiftsCollected: 0,
    totalDeaths: 0,
    totalPlaytimeSeconds: 0,
    highestCompletionPct: 0,
    minigamesPlayed: {
      tree: false,
      wrapping: false,
      reindeer: false,
      snowball: false,
    },
    minigameScores: {
      treeDecoratedCount: 0,
      giftWrappingBest: 0,
      reindeerCareSessions: 0,
      snowballBest: 0,
    },
    achievements: [],
    stages: createDefaultStages(),
  };
}

export function createDefaultSave(): SaveData {
  return {
    version: 1,
    currentRun: createDefaultRun(),
    lifetime: createDefaultLifetime(),
    treeDesign: createDefaultTree(),
    settings: {
      musicVolume: 0.65,
      sfxVolume: 0.8,
      reducedEffects: false,
      touchControls: 'auto',
      keyBindings: {
        left: [...DEFAULT_KEY_BINDINGS.left],
        right: [...DEFAULT_KEY_BINDINGS.right],
        jump: [...DEFAULT_KEY_BINDINGS.jump],
        run: [...DEFAULT_KEY_BINDINGS.run],
        interact: [...DEFAULT_KEY_BINDINGS.interact],
        pause: [...DEFAULT_KEY_BINDINGS.pause],
      },
    },
  };
}

export class SaveManager {
  public data: SaveData;
  private onAchievement?: (id: string) => void;
  private storage: Storage | null;

  constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : typeof localStorage !== 'undefined' ? localStorage : null;
    this.data = this.load();
  }

  public setAchievementHandler(handler: (id: string) => void): void {
    this.onAchievement = handler;
  }

  public syncStageTotals(
    totals: Record<BiomeId, { totalGifts: number; totalSnowflakes: number }>
  ): void {
    for (const biome of BIOME_ORDER) {
      const rec = this.data.lifetime.stages[biome];
      if (rec && totals[biome]) {
        rec.totalGifts = totals[biome].totalGifts;
        rec.totalSnowflakes = totals[biome].totalSnowflakes;
      }
    }
    this.save();
  }

  public load(): SaveData {
    const def = createDefaultSave();
    if (!this.storage) return def;
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return def;
      const parsed = JSON.parse(raw) as Partial<SaveData>;
      return {
        version: 1,
        currentRun: { ...def.currentRun, ...(parsed.currentRun ?? {}) },
        lifetime: {
          ...def.lifetime,
          ...(parsed.lifetime ?? {}),
          minigamesPlayed: {
            ...def.lifetime.minigamesPlayed,
            ...(parsed.lifetime?.minigamesPlayed ?? {}),
          },
          minigameScores: {
            ...def.lifetime.minigameScores,
            ...(parsed.lifetime?.minigameScores ?? {}),
          },
          stages: {
            ...def.lifetime.stages,
            ...(parsed.lifetime?.stages ?? {}),
          },
        },
        treeDesign: { ...def.treeDesign, ...(parsed.treeDesign ?? {}) },
        settings: {
          ...def.settings,
          ...(parsed.settings ?? {}),
          keyBindings: {
            ...def.settings.keyBindings,
            ...(parsed.settings?.keyBindings ?? {}),
          },
        },
      };
    } catch {
      return def;
    }
  }

  public save(): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  public startFreshDelivery(): void {
    // IMPORTANT: Never erase lifetime stats or records!
    this.data.currentRun = {
      ...createDefaultRun(),
      active: true,
      checkpoint: 0,
      stageIndex: 0,
    };
    this.save();
  }

  public recordDeath(): void {
    this.data.currentRun.deaths += 1;
    this.data.currentRun.stageDeaths += 1;
    this.data.lifetime.totalDeaths += 1;
    this.save();
  }

  public commitStageCheckpoint(params: {
    biome: BiomeId;
    nextStageIndex: number;
    checkpointReached: number;
    provisionalGiftIds: string[];
    provisionalGiftValue: number;
    provisionalStarIds: string[];
    provisionalSnowflakeIds: string[];
    stageTotalGifts: number;
    stageTotalSnowflakes: number;
    totalGameGiftIds: number;
    totalGameStars: number;
    isFinalStage: boolean;
  }): void {
    const run = this.data.currentRun;
    const life = this.data.lifetime;

    // Commit unique gifts, stars, snowflakes
    let newlyCommittedGiftCount = 0;
    for (const id of params.provisionalGiftIds) {
      if (!run.committedGiftIds.includes(id)) {
        run.committedGiftIds.push(id);
        newlyCommittedGiftCount += 1;
      }
    }
    run.committedGiftValue += params.provisionalGiftValue;
    life.totalGiftsCollected += newlyCommittedGiftCount;

    for (const id of params.provisionalStarIds) {
      if (!run.committedStarIds.includes(id)) {
        run.committedStarIds.push(id);
      }
    }
    for (const id of params.provisionalSnowflakeIds) {
      if (!run.committedSnowflakeIds.includes(id)) {
        run.committedSnowflakeIds.push(id);
      }
    }

    // Update stage lifetime record
    const stageRec = life.stages[params.biome];
    stageRec.unlocked = true;
    stageRec.completed = true;
    stageRec.totalGifts = params.stageTotalGifts;
    stageRec.totalSnowflakes = params.stageTotalSnowflakes;
    if (params.provisionalGiftIds.length > stageRec.bestGifts) {
      stageRec.bestGifts = params.provisionalGiftIds.length;
    }
    if (params.provisionalStarIds.length > 0) {
      stageRec.starFound = true;
    }
    if (params.provisionalSnowflakeIds.length > stageRec.bestSnowflakes) {
      stageRec.bestSnowflakes = params.provisionalSnowflakeIds.length;
    }
    if (stageRec.bestDeaths === null || run.stageDeaths < stageRec.bestDeaths) {
      stageRec.bestDeaths = run.stageDeaths;
    }

    // Unlock Untouched Snow if 0 deaths on this stage
    if (run.stageDeaths === 0) {
      this.unlockAchievement('untouched_snow');
    }

    // Unlock next biome on world map
    if (params.nextStageIndex < BIOME_ORDER.length) {
      life.stages[BIOME_ORDER[params.nextStageIndex]].unlocked = true;
    }

    // Update checkpoint & stage index
    run.checkpoint = Math.max(run.checkpoint, params.checkpointReached);
    run.stageDeaths = 0;

    // Update single run gift high score
    if (run.committedGiftIds.length > life.highestGiftsSingleRun) {
      life.highestGiftsSingleRun = run.committedGiftIds.length;
    }

    // Check all golden stars across lifetime OR current run
    const lifetimeStars = BIOME_ORDER.filter((b) => life.stages[b].starFound).length;
    if (lifetimeStars >= params.totalGameStars || run.committedStarIds.length >= params.totalGameStars) {
      this.unlockAchievement('a_little_extra_magic');
    }

    // Completion percentage calculation (stages + gifts + stars)
    const pct = this.computeCompletionPct(params.totalGameGiftIds, params.totalGameStars);
    if (pct > life.highestCompletionPct) {
      life.highestCompletionPct = pct;
    }

    if (params.isFinalStage) {
      run.completedRun = true;
      run.active = false;
      run.stageIndex = 9;
      run.checkpoint = 10;
      life.deliveriesCompleted += 1;

      if (life.bestCompletionTime === null || run.elapsedSeconds < life.bestCompletionTime) {
        life.bestCompletionTime = run.elapsedSeconds;
      }

      this.unlockAchievement('home_for_christmas');

      if (run.committedGiftIds.length >= params.totalGameGiftIds && params.totalGameGiftIds > 0) {
        this.unlockAchievement('santas_favourite');
      }
      if (run.elapsedSeconds <= SPEEDSTER_LIMIT_SECONDS) {
        this.unlockAchievement('christmas_speedster');
      }
      if (run.deaths === 0) {
        this.unlockAchievement('flawless_delivery');
      }
    } else {
      run.stageIndex = params.nextStageIndex;
    }

    this.save();
  }

  public computeCompletionPct(totalGifts: number, totalStars: number): number {
    const life = this.data.lifetime;
    const completedStages = BIOME_ORDER.filter((b) => life.stages[b].completed).length;
    const bestGiftsSum = BIOME_ORDER.reduce((acc, b) => acc + life.stages[b].bestGifts, 0);
    const starsFound = BIOME_ORDER.filter((b) => life.stages[b].starFound).length;

    const stageRatio = completedStages / BIOME_ORDER.length;
    const giftRatio = totalGifts > 0 ? Math.min(1, bestGiftsSum / totalGifts) : 0;
    const starRatio = totalStars > 0 ? Math.min(1, starsFound / totalStars) : 0;
    return Math.round((stageRatio * 0.5 + giftRatio * 0.35 + starRatio * 0.15) * 100);
  }

  public recordMinigame(kind: 'tree' | 'wrapping' | 'reindeer' | 'snowball', score?: number): void {
    const life = this.data.lifetime;
    life.minigamesPlayed[kind] = true;
    if (kind === 'tree') {
      life.minigameScores.treeDecoratedCount += 1;
    } else if (kind === 'wrapping' && typeof score === 'number') {
      if (score > life.minigameScores.giftWrappingBest) {
        life.minigameScores.giftWrappingBest = score;
      }
      if (score >= 180) {
        this.unlockAchievement('master_wrapper');
      }
    } else if (kind === 'reindeer') {
      life.minigameScores.reindeerCareSessions += 1;
    } else if (kind === 'snowball' && typeof score === 'number') {
      if (score > life.minigameScores.snowballBest) {
        life.minigameScores.snowballBest = score;
      }
      if (score >= 150) {
        this.unlockAchievement('snowball_champ');
      }
    }

    const p = life.minigamesPlayed;
    if (p.tree && p.wrapping && p.reindeer && p.snowball) {
      this.unlockAchievement('village_helper');
    }
    this.save();
  }

  public unlockAchievement(id: string): boolean {
    if (!ACHIEVEMENTS.some((a) => a.id === id)) return false;
    if (this.data.lifetime.achievements.includes(id)) return false;
    this.data.lifetime.achievements.push(id);
    this.save();
    this.onAchievement?.(id);
    return true;
  }

  public addPlaytime(dt: number, inRun: boolean): void {
    this.data.lifetime.totalPlaytimeSeconds += dt;
    if (inRun && this.data.currentRun.active) {
      this.data.currentRun.elapsedSeconds += dt;
    }
  }
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
