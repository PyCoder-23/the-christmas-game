import { describe, expect, it } from 'vitest';
import { AudioManager } from '../engine/audio/audioManager';
import { TRACKS } from '../engine/audio/tracks';
import { Camera } from '../engine/camera';
import { GRAVITY, JUMP_VELOCITY, RUN_SPEED } from '../engine/constants';
import { InputManager } from '../engine/input';
import { ParticleSystem } from '../engine/particles';
import { SaveManager } from '../engine/save';
import { InputAction } from '../engine/types';
import {
  getLevelGiftCount,
  getLevelSnowflakeCount,
  getStageTotalsMap,
  getTotalGameGiftCount,
  getTotalGameStarCount,
  isGiftCollectible,
  LEVELS,
} from '../game/levels';
import { createActivePlatforms, rectsOverlap, updateActivePlatforms } from '../game/physics';
import { Player } from '../game/player';
import { AdventureScene } from '../game/scenes/adventureScene';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

class MockInput {
  public held = new Set<InputAction>();
  public pressed = new Set<InputAction>();
  isDown(action: InputAction): boolean {
    return this.held.has(action);
  }
  wasPressed(action: InputAction): boolean {
    return this.pressed.has(action);
  }
  endFrame(): void {
    this.pressed.clear();
  }
}

describe('The Christmas Game — Core Verification', () => {
  it('defines 10 distinct biome stages with checkpoints 0..10, extended Chocolate Land, and zero oneWay platforms', () => {
    expect(LEVELS.length).toBe(10);
    const biomes = new Set<string>();
    const tracks = new Set<string>();

    LEVELS.forEach((lvl, i) => {
      expect(lvl.index).toBe(i);
      expect(lvl.stageNumber).toBe(i + 1);
      expect(lvl.checkpointStart).toBe(i);
      expect(lvl.checkpointEnd).toBe(i + 1);
      biomes.add(lvl.biome);
      tracks.add(lvl.track);
      expect(TRACKS[lvl.track]).toBeDefined();

      // Every platform must be solid (no jumping through hanging planks from below!)
      for (const p of lvl.platforms) {
        expect(p.oneWay, `Platform at x=${p.x} in ${lvl.name} should be solid, not oneWay`).toBeFalsy();
      }
    });

    // Level 3 (Gingerbread Kingdom / Chocolate Land) is substantially extended
    expect(LEVELS[2].width).toBeGreaterThanOrEqual(2500);
    expect(LEVELS[2].midCheckpoint).toBeDefined();

    expect(biomes.size).toBe(10);
    expect(tracks.size).toBe(10);
    expect(TRACKS.santas_town).toBeDefined();
  });

  it('has unique collectible IDs, 10 hidden golden stars, valid bounds, and no collectible stuck in static hazards', () => {
    const allIds = new Set<string>();
    for (const lvl of LEVELS) {
      const stars = lvl.collectibles.filter((c) => c.kind === 'golden_star');
      expect(stars.length).toBe(1);
      expect(getLevelGiftCount(lvl)).toBeGreaterThanOrEqual(8);

      for (const c of lvl.collectibles) {
        expect(allIds.has(c.id)).toBe(false);
        allIds.add(c.id);
        expect(c.x).toBeGreaterThan(0);
        expect(c.x).toBeLessThan(lvl.width);
        expect(c.y).toBeGreaterThan(10);
        expect(c.y).toBeLessThan(lvl.height);

        const cRect = { x: c.x - 4, y: c.y - 4, w: 8, h: 8 };
        for (const h of lvl.hazards) {
          if (!h.patrol && !h.cycle) {
            expect(
              rectsOverlap(cRect, { x: h.x, y: h.y, w: h.w, h: h.h }),
              `Collectible ${c.id} overlaps static hazard in ${lvl.name}`
            ).toBe(false);
          }
        }
      }

      const spawnHasGround = lvl.platforms.some(
        (p) => lvl.spawn.x >= p.x && lvl.spawn.x <= p.x + p.w && lvl.spawn.y <= p.y
      );
      expect(spawnHasGround).toBe(true);

      const goalHasGround = lvl.platforms.some(
        (p) => lvl.goalX >= p.x - 10 && lvl.goalX <= p.x + p.w + 10 && Math.abs(lvl.goalY - p.y) <= 16
      );
      expect(goalHasGround).toBe(true);
    }

    expect(getTotalGameStarCount()).toBe(10);
    expect(getTotalGameGiftCount()).toBeGreaterThanOrEqual(100);
  });

  it('verifies horizontal reachability and walk-under headroom across all 10 solid-platform stages', () => {
    const airTime = (2 * Math.abs(JUMP_VELOCITY)) / GRAVITY;
    const maxRunJumpDist = RUN_SPEED * airTime + 24;

    for (const lvl of LEVELS) {
      const intervals = lvl.platforms
        .map((p) => {
          const dx = p.moving ? Math.abs(p.moving.dx) : 0;
          return { left: p.x - dx, right: p.x + p.w + dx };
        })
        .sort((a, b) => a.left - b.left);

      let maxReach = intervals[0].right;
      for (let i = 1; i < intervals.length; i++) {
        const gap = intervals[i].left - maxReach;
        expect(gap, `Gap too wide in ${lvl.name} before x=${intervals[i].left}`).toBeLessThanOrEqual(
          maxRunJumpDist
        );
        maxReach = Math.max(maxReach, intervals[i].right);
      }
      expect(maxReach).toBeGreaterThanOrEqual(lvl.goalX);

      // Verify overhead hanging planks above ground leave >= 21px headroom (player h=20)
      // AND aren't awkwardly too high to reach from the ground directly below unless a bouncer/updraft helps
      for (const upper of lvl.platforms) {
        if (upper.kind === 'marshmallow' || upper.kind === 'porch' || upper.moving) continue;
        for (const lower of lvl.platforms) {
          if (upper === lower || lower.moving) continue;
          const xOverlap = Math.min(upper.x + upper.w, lower.x + lower.w) - Math.max(upper.x, lower.x);
          if (xOverlap > 14 && upper.y + upper.h < lower.y) {
            const gapY = lower.y - (upper.y + upper.h);
            expect(
              gapY,
              `Low ceiling (${gapY}px) between y=${upper.y + upper.h} and y=${lower.y} in ${lvl.name}`
            ).toBeGreaterThanOrEqual(21);
          }
        }
      }
    }
  });

  it('lets the Elf smoothly jump forward onto a 30px solid plank, walk cleanly underneath, and tests fragile ice, speed chutes, updrafts, and boost rings', () => {
    const player = new Player();
    const input = new MockInput();
    const audio = new AudioManager();
    const particles = new ParticleSystem();

    const platforms = createActivePlatforms([
      { x: 0, y: 220, w: 320, h: 50, kind: 'snow' },
      { x: 120, y: 190, w: 68, h: 8, kind: 'wood' }, // 30px step up, 22px headroom underneath
      { x: 340, y: 220, w: 70, h: 9, kind: 'ice', fragile: true },
      { x: 430, y: 220, w: 120, h: 12, kind: 'ice', slippery: true, conveyorVx: 48 },
    ]);

    // 1. Walking directly underneath the 30px solid plank works cleanly with zero snag
    player.reset(90, 200);
    input.held.add('right');
    for (let i = 0; i < 65; i++) {
      player.update(1 / 60, input as unknown as InputManager, platforms, 600, audio, particles);
    }
    input.held.clear();
    expect(player.x).toBeGreaterThan(185);
    expect(player.y + player.h).toBe(220);

    // 2. Running forward and jumping right before the left edge lands smoothly on top of the 30px plank!
    player.reset(92, 200);
    input.held.add('right');
    for (let i = 0; i < 6; i++) {
      player.update(1 / 60, input as unknown as InputManager, platforms, 600, audio, particles);
    }
    input.held.add('jump');
    input.pressed.add('jump');
    let landedOnPlank = false;
    for (let i = 0; i < 42; i++) {
      player.update(1 / 60, input as unknown as InputManager, platforms, 600, audio, particles);
      input.endFrame();
      if (player.onGround && Math.abs(player.y + player.h - 190) <= 1 && player.x >= 112 && player.x <= 188) {
        landedOnPlank = true;
        break;
      }
    }
    input.held.clear();
    expect(landedOnPlank).toBe(true);

    // 3. Fragile ice platform: solid -> shaking -> broken (player falls) -> reforms to solid
    const fragile = platforms[2];
    expect(fragile.state).toBe('solid');
    player.reset(365, 200);
    let simTime = 0;
    for (let i = 0; i < 4; i++) {
      simTime += 1 / 60;
      updateActivePlatforms(platforms, simTime, 1 / 60);
      player.update(1 / 60, input as unknown as InputManager, platforms, 600, audio, particles);
    }
    expect(fragile.state).toBe('shaking');
    for (let i = 0; i < 50; i++) {
      simTime += 1 / 60;
      updateActivePlatforms(platforms, simTime, 1 / 60);
      player.update(1 / 60, input as unknown as InputManager, platforms, 600, audio, particles);
    }
    expect(fragile.state).toBe('broken');
    expect(player.y + player.h).toBeGreaterThan(225); // Fell through after ice broke!

    for (let i = 0; i < 200; i++) {
      simTime += 1 / 60;
      updateActivePlatforms(platforms, simTime, 1 / 60);
    }
    expect(fragile.state).toBe('solid'); // Reformed cleanly!

    // 4. Frosted speed chute carries player forward automatically
    player.reset(450, 200);
    const beforeConveyorX = player.x;
    for (let i = 0; i < 30; i++) {
      player.update(1 / 60, input as unknown as InputManager, platforms, 600, audio, particles);
    }
    expect(player.x).toBeGreaterThan(beforeConveyorX + 18);

    // 5. AdventureScene updraft lift (Level 3 Gingerbread Kingdom) & Starlight Boost Ring (Level 1 North Pole)
    const storage = new MemoryStorage();
    const save = new SaveManager(storage);
    save.syncStageTotals(getStageTotalsMap());
    save.startFreshDelivery();
    const adv = new AdventureScene({
      onStageComplete: () => {},
      onFinalDeliveryComplete: () => {},
      onToast: () => {},
    });
    const camera = new Camera();

    // Boost Ring in Level 1
    adv.loadStage(0, player, camera, particles, audio, save);
    const ring = LEVELS[0].boostRings?.[0];
    expect(ring).toBeDefined();
    player.reset(ring!.x - 6, ring!.y - 10);
    adv.update(1 / 60, player, camera, input as unknown as InputManager, audio, particles, save, false);
    expect(player.vy).toBeLessThan(-170);
    expect(player.vx).toBeGreaterThan(100);

    // Warm Cocoa Updraft in Level 3
    adv.loadStage(2, player, camera, particles, audio, save);
    const updraft = LEVELS[2].updrafts?.[0];
    expect(updraft).toBeDefined();
    player.reset(updraft!.x + updraft!.w * 0.5 - 6, updraft!.y + updraft!.h - 24);
    const startUpdraftY = player.y;
    for (let i = 0; i < 35; i++) {
      adv.update(1 / 60, player, camera, input as unknown as InputManager, audio, particles, save, false);
    }
    expect(player.y).toBeLessThan(startUpdraftY - 30);

    // Verify new interactive mechanics exist across the adventure
    const totalUpdrafts = LEVELS.reduce((sum, l) => sum + (l.updrafts?.length ?? 0), 0);
    const totalBoostRings = LEVELS.reduce((sum, l) => sum + (l.boostRings?.length ?? 0), 0);
    const totalFragile = LEVELS.reduce((sum, l) => sum + l.platforms.filter((p) => p.fragile).length, 0);
    const totalConveyors = LEVELS.reduce((sum, l) => sum + l.platforms.filter((p) => p.conveyorVx).length, 0);
    expect(totalUpdrafts).toBeGreaterThanOrEqual(5);
    expect(totalBoostRings).toBeGreaterThanOrEqual(10);
    expect(totalFragile).toBeGreaterThanOrEqual(5);
    expect(totalConveyors).toBeGreaterThanOrEqual(2);
  });

  it('prevents jumping through hanging planks from directly below while preserving jump, ice, bounce, and moving carry physics', () => {
    const player = new Player();
    const input = new MockInput();
    const audio = new AudioManager();
    const particles = new ParticleSystem();
    const platforms = createActivePlatforms([
      { x: 0, y: 200, w: 300, h: 40, kind: 'snow' },
      { x: 100, y: 164, w: 70, h: 9, kind: 'wood' }, // Solid hanging plank directly above!
      { x: 300, y: 200, w: 300, h: 40, kind: 'ice', slippery: true },
      { x: 600, y: 190, w: 40, h: 10, kind: 'marshmallow', bouncy: 290 },
      { x: 700, y: 200, w: 60, h: 10, kind: 'bridge', moving: { dx: 40, dy: 0, speed: 2 } },
    ]);

    // 0. Jumping directly beneath a hanging wooden plank MUST bonk head and stay underneath!
    player.reset(128, 180);
    for (let i = 0; i < 6; i++) {
      player.update(1 / 60, input as unknown as InputManager, platforms, 900, audio, particles);
    }
    expect(player.onGround).toBe(true);

    input.held.add('jump');
    input.pressed.add('jump');
    let passedAbovePlank = false;
    for (let i = 0; i < 35; i++) {
      player.update(1 / 60, input as unknown as InputManager, platforms, 900, audio, particles);
      input.endFrame();
      if (player.y + player.h <= 165) passedAbovePlank = true;
    }
    input.held.clear();
    expect(passedAbovePlank).toBe(false);

    // 1. Open sky full jump height
    player.reset(40, 175);
    for (let i = 0; i < 20; i++) {
      player.update(1 / 60, input as unknown as InputManager, platforms, 900, audio, particles);
    }
    expect(player.onGround).toBe(true);
    const groundY = player.y;

    input.held.add('jump');
    input.pressed.add('jump');
    let minY = groundY;
    for (let i = 0; i < 45; i++) {
      player.update(1 / 60, input as unknown as InputManager, platforms, 900, audio, particles);
      input.endFrame();
      minY = Math.min(minY, player.y);
    }
    input.held.clear();
    expect(groundY - minY).toBeGreaterThanOrEqual(41);

    // 2. Slippery ice retains momentum
    player.reset(340, 180);
    player.vx = 90;
    for (let i = 0; i < 15; i++) {
      player.update(1 / 60, input as unknown as InputManager, platforms, 900, audio, particles);
    }
    expect(player.onIce).toBe(true);
    expect(player.vx).toBeGreaterThan(55);

    // 3. Marshmallow bounce launches > 65px without holding jump
    player.reset(615, 160);
    let bounceMinY = 170;
    for (let i = 0; i < 45; i++) {
      player.update(1 / 60, input as unknown as InputManager, platforms, 900, audio, particles);
      bounceMinY = Math.min(bounceMinY, player.y);
    }
    expect(170 - bounceMinY).toBeGreaterThanOrEqual(65);

    // 4. Moving platform carries player smoothly
    player.reset(720, 180);
    updateActivePlatforms(platforms, 0);
    player.update(1 / 60, input as unknown as InputManager, platforms, 900, audio, particles);
    const startX = player.x;
    for (let step = 1; step <= 20; step++) {
      updateActivePlatforms(platforms, step / 60);
      player.update(1 / 60, input as unknown as InputManager, platforms, 900, audio, particles);
    }
    expect(player.x).toBeGreaterThan(startX + 12);
  });

  it('transitions seamlessly through realm checkpoints without pausing or announcing, and respawns cleanly on death', () => {
    const storage = new MemoryStorage();
    const save = new SaveManager(storage);
    save.syncStageTotals(getStageTotalsMap());
    save.startFreshDelivery();

    const toasts: string[] = [];
    let advancedTo = -1;
    const adv = new AdventureScene({
      onStageComplete: (next) => {
        advancedTo = next;
      },
      onFinalDeliveryComplete: () => {},
      onToast: (_icon, title) => toasts.push(title),
    });

    const player = new Player();
    const camera = new Camera();
    const particles = new ParticleSystem();
    const audio = new AudioManager();
    const input = new MockInput();

    adv.loadStage(0, player, camera, particles, audio, save);

    // Walk into first gift, then die -> provisional gift resets while respawnShimmer activates
    const firstGift = LEVELS[0].collectibles[0];
    player.reset(firstGift.x - 4, firstGift.y - 8);
    adv.update(1 / 60, player, camera, input as unknown as InputManager, audio, particles, save, false);
    expect(adv.provisionalGiftsCount).toBe(1);

    adv.respawnAtCheckpoint(player, camera, particles);
    expect(adv.provisionalGiftsCount).toBe(0);
    expect(player.respawnShimmer).toBeGreaterThan(0);

    // Walk into Stage 1 realm archway -> commits silently (no checkpoint toast!) and keeps walking smoothly!
    const goalX = LEVELS[0].goalX;
    player.reset(goalX - 6, LEVELS[0].goalY - 20);
    adv.update(1 / 60, player, camera, input as unknown as InputManager, audio, particles, save, false);
    expect(toasts.length).toBe(0);
    expect(save.data.currentRun.checkpoint).toBe(1);

    const xAtTrigger = player.x;
    for (let i = 0; i < 45; i++) {
      adv.update(1 / 60, player, camera, input as unknown as InputManager, audio, particles, save, false);
    }
    // Player kept walking smoothly through the realm archway rather than freezing!
    expect(player.x).toBeGreaterThan(xAtTrigger + 15);
    expect(advancedTo).toBe(1);
  });

  it('persists progress, commits checkpoint gifts, unlocks achievements, and keeps lifetime stats on restart', () => {
    const storage = new MemoryStorage();
    const save = new SaveManager(storage);
    save.syncStageTotals(getStageTotalsMap());
    save.startFreshDelivery();

    const totalGifts = getTotalGameGiftCount();
    const totalStars = getTotalGameStarCount();

    save.addPlaytime(300, true);
    for (const lvl of LEVELS) {
      const gifts = lvl.collectibles.filter((c) => isGiftCollectible(c.kind)).map((c) => c.id);
      const stars = lvl.collectibles.filter((c) => c.kind === 'golden_star').map((c) => c.id);
      const flakes = lvl.collectibles.filter((c) => c.kind === 'snowflake').map((c) => c.id);
      save.commitStageCheckpoint({
        biome: lvl.biome,
        nextStageIndex: lvl.index + 1,
        checkpointReached: lvl.checkpointEnd,
        provisionalGiftIds: gifts,
        provisionalGiftValue: gifts.length,
        provisionalStarIds: stars,
        provisionalSnowflakeIds: flakes,
        stageTotalGifts: getLevelGiftCount(lvl),
        stageTotalSnowflakes: getLevelSnowflakeCount(lvl),
        totalGameGiftIds: totalGifts,
        totalGameStars: totalStars,
        isFinalStage: lvl.index === LEVELS.length - 1,
      });
    }

    expect(save.data.lifetime.deliveriesCompleted).toBe(1);
    expect(save.data.lifetime.bestCompletionTime).toBe(300);
    expect(save.data.lifetime.highestGiftsSingleRun).toBe(totalGifts);
    expect(save.data.lifetime.achievements).toContain('home_for_christmas');
    expect(save.data.lifetime.achievements).toContain('untouched_snow');
    expect(save.data.lifetime.achievements).toContain('santas_favourite');
    expect(save.data.lifetime.achievements).toContain('christmas_speedster');
    expect(save.data.lifetime.achievements).toContain('a_little_extra_magic');
    expect(save.data.lifetime.achievements).toContain('flawless_delivery');

    save.startFreshDelivery();
    expect(save.data.currentRun.checkpoint).toBe(0);
    expect(save.data.currentRun.committedGiftIds.length).toBe(0);
    expect(save.data.lifetime.deliveriesCompleted).toBe(1);
    expect(save.data.lifetime.highestGiftsSingleRun).toBe(totalGifts);

    const reloaded = new SaveManager(storage);
    expect(reloaded.data.lifetime.deliveriesCompleted).toBe(1);
    expect(reloaded.data.lifetime.achievements).toContain('santas_favourite');

    reloaded.recordMinigame('tree');
    reloaded.recordMinigame('wrapping', 210);
    reloaded.recordMinigame('reindeer');
    reloaded.recordMinigame('snowball', 180);
    expect(reloaded.data.lifetime.achievements).toContain('village_helper');
    expect(reloaded.data.lifetime.achievements).toContain('master_wrapper');
    expect(reloaded.data.lifetime.achievements).toContain('snowball_champ');
  });
});
