import {
  drawLampPost,
  drawPineTree,
  drawVillageChristmasTree,
  drawVillageHouse,
  renderBiomeBackground,
  renderForegroundDepth,
} from '../../art/backgrounds';
import { LightingEngine } from '../../art/lighting';
import { drawPixelStringLights, drawPixelText } from '../../art/pixelCanvas';
import { getSpriteAtlas } from '../../art/sprites';
import { AudioManager } from '../../engine/audio/audioManager';
import { NATIVE_H } from '../../engine/constants';
import { InputManager } from '../../engine/input';
import { ParticleSystem } from '../../engine/particles';
import { InteractiveZone, PlatformDef, TreeDesign } from '../../engine/types';
import { ActivePlatform, createActivePlatforms, rectsOverlap } from '../physics';
import { Player } from '../player';
import { ConversationSpec, PortraitId } from '../ui/uiManager';

export interface TownCallbacks {
  onEnterLodge: () => void;
  onStartDelivery: () => void;
  onOpenMinigame: (kind: 'tree' | 'wrapping' | 'reindeer' | 'snowball') => void;
  onStartConversation: (spec: ConversationSpec) => void;
}

interface TownNpc {
  id: string;
  name: string;
  portrait: PortraitId;
  x: number;
  homeX: number;
  patrolRange: number;
  speed: number;
  dir: number;
  facingLeft: boolean;
  talking: boolean;
  variant: 0 | 1 | 2 | 3 | 4;
  // Natural, calm AI state — only waves occasionally once every 10–15 seconds!
  state: 'walking' | 'pausing' | 'greeting';
  stateTimer: number;
  walkAnimTime: number;
  stepTimer: number;
  waveCooldown: number;
  waveTimer: number;
  emoteText: string;
  emoteTimer: number;
  greetedPlayer: boolean;
  ambientLines: string[];
  greetWord: string;
  buildConversation: (onEnd: () => void) => ConversationSpec;
}

const PAD = 220; // Extra cozy snowy plaza on the left of Santa's Lodge for the Christmas Caroler Band & Barnaby!
const BAND_CENTER_X = 82;
const TOWN_W = 1160 + PAD;
const TOWN_H = NATIVE_H;
const GROUND_Y = 224;

export class TownScene {
  private platforms: ActivePlatform[];
  private zones: InteractiveZone[] = [];
  private activeZone: InteractiveZone | null = null;
  private npcs: TownNpc[] = [];
  private time = 0;
  private smokeTimer = 0;
  private breathTimer = 0;
  private cbs: TownCallbacks;

  constructor(cbs: TownCallbacks) {
    this.cbs = cbs;
    const defs: PlatformDef[] = [{ x: 0, y: GROUND_Y, w: TOWN_W, h: 46, kind: 'snow' }];
    this.platforms = createActivePlatforms(defs);

    this.npcs = [
      {
        id: 'barnaby',
        name: 'Barnaby',
        portrait: 'barnaby',
        x: 186,
        homeX: 186,
        patrolRange: 0, // Stands calmly to the left of Santa's Lodge listening to the young singers!
        speed: 0,
        dir: -1,
        facingLeft: true,
        talking: false,
        variant: 4,
        state: 'pausing',
        stateTimer: 99,
        walkAnimTime: 0,
        stepTimer: 0,
        waveCooldown: 12.5,
        waveTimer: 0,
        emoteText: '',
        emoteTimer: 0,
        greetedPlayer: false,
        ambientLines: ['Singing again...', 'Bells and drums...', 'Every December!'],
        greetWord: 'Oh, hey!',
        buildConversation: (onEnd) => ({
          speaker: 'Barnaby',
          portrait: 'barnaby',
          onClose: onEnd,
          nodes: [
            {
              id: 'start',
              text: "Ah, those people are singing again... bells, drums, trumpet, the whole Christmas band right outside the Lodge!",
              choices: [
                { label: "Come on, they're pretty good!", nextNodeId: 'good' },
                { label: 'Why are you wearing earmuffs?', nextNodeId: 'earmuffs' },
                { label: "Haha, I'll let you enjoy your cocoa!", nextNodeId: 'bye' },
              ],
            },
            {
              id: 'good',
              text: "Okay, okay... I'll admit it, they've got real holiday spirit. Walk closer to them and you can hear the whole song loud and clear!",
              nextNodeId: 'bye',
            },
            {
              id: 'earmuffs',
              text: "These? Purely for the cold! Definitely not because the little drummer kid has been practicing since six in the morning...",
              choices: [
                { label: "Haha, sure Barnaby!", nextNodeId: 'bye' },
                { label: "They sound awesome to me!", nextNodeId: 'good' },
              ],
            },
            {
              id: 'bye',
              text: "Stay warm out there! Give 'em a listen if you walk left—just don't expect them to stop playing to chat!",
            },
          ],
        }),
      },
      {
        id: 'pip',
        name: 'Pip',
        portrait: 'pip',
        x: 332 + PAD,
        homeX: 332 + PAD,
        patrolRange: 26,
        speed: 13,
        dir: 1,
        facingLeft: false,
        talking: false,
        variant: 0,
        state: 'pausing',
        stateTimer: 4.0,
        walkAnimTime: 0,
        stepTimer: 0,
        waveCooldown: 10.8,
        waveTimer: 0,
        emoteText: '',
        emoteTimer: 0,
        greetedPlayer: false,
        ambientLines: ['More ribbon!', 'Almost wrapped!'],
        greetWord: 'Hey there!',
        buildConversation: (onEnd) => ({
          speaker: 'Pip the Toymaker',
          portrait: 'pip',
          onClose: onEnd,
          nodes: [
            {
              id: 'start',
              text: "Hey! Perfect timing. I've got ribbons tangled around my elbows and sawdust on my nose!",
              choices: [
                { label: "Let's wrap some gifts!", accent: true, action: () => this.cbs.onOpenMinigame('wrapping') },
                { label: 'What are you making?', nextNodeId: 'toys' },
                { label: "How's Santa doing?", nextNodeId: 'santa_gossip' },
                { label: 'Catch you later!', nextNodeId: 'bye' },
              ],
            },
            {
              id: 'toys',
              text: "Painted wooden trains, fuzzy teddy bears, and a super shiny rocket ship for tonight's big delivery! Want to help wrap a quick batch?",
              choices: [
                { label: "Sure, let's wrap!", accent: true, action: () => this.cbs.onOpenMinigame('wrapping') },
                { label: 'Maybe in a bit!', nextNodeId: 'bye' },
              ],
            },
            {
              id: 'santa_gossip',
              text: "Hehe, Santa's been pacing around the Lodge double-checking his Nice List — and sneaking gingerbread cookies when he thinks nobody's looking!",
              choices: [
                { label: "Haha, classic Santa! Let's wrap gifts!", accent: true, action: () => this.cbs.onOpenMinigame('wrapping') },
                { label: "I won't tell on him!", nextNodeId: 'bye' },
              ],
            },
            {
              id: 'bye',
              text: "No worries! Good luck on the big delivery tonight — you've got this!",
            },
          ],
        }),
      },
      {
        id: 'holly',
        name: 'Holly',
        portrait: 'holly',
        x: 562 + PAD,
        homeX: 562 + PAD,
        patrolRange: 24,
        speed: 12,
        dir: -1,
        facingLeft: true,
        talking: false,
        variant: 1,
        state: 'pausing',
        stateTimer: 4.5,
        walkAnimTime: 0,
        stepTimer: 0,
        waveCooldown: 13.4,
        waveTimer: 0,
        emoteText: '',
        emoteTimer: 0,
        greetedPlayer: false,
        ambientLines: ['Ooh, sparkly!', '♪ Silent night...'],
        greetWord: 'Hi friend!',
        buildConversation: (onEnd) => ({
          speaker: 'Holly the Decorator',
          portrait: 'holly',
          onClose: onEnd,
          nodes: [
            {
              id: 'start',
              text: "Look up at those Northern Lights! Doesn't our big village tree glow so warmly underneath them?",
              choices: [
                { label: "Let's decorate the tree!", accent: true, action: () => this.cbs.onOpenMinigame('tree') },
                { label: 'You did an awesome job!', nextNodeId: 'thanks' },
                { label: 'Any tree secrets?', nextNodeId: 'secret' },
                { label: 'See you around!', nextNodeId: 'bye' },
              ],
            },
            {
              id: 'thanks',
              text: "Aww, thanks! You can hang your own ornaments or switch up the fairy lights anytime you want — the whole village sees your changes!",
              choices: [
                { label: 'Let me add a few!', accent: true, action: () => this.cbs.onOpenMinigame('tree') },
                { label: 'Will do!', nextNodeId: 'bye' },
              ],
            },
            {
              id: 'secret',
              text: "Every single ornament on this tree was handmade by an elf in town! My favorite is the golden star topper — it actually flickers in time with the aurora.",
              choices: [
                { label: "Let's decorate it together!", accent: true, action: () => this.cbs.onOpenMinigame('tree') },
                { label: "That's so sweet!", nextNodeId: 'bye' },
              ],
            },
            {
              id: 'bye',
              text: "Stay warm out there! Bundle up your red scarf!",
            },
          ],
        }),
      },
      {
        id: 'jingle',
        name: 'Jingle',
        portrait: 'jingle',
        x: 804 + PAD,
        homeX: 804 + PAD,
        patrolRange: 20,
        speed: 11,
        dir: 1,
        facingLeft: false,
        talking: false,
        variant: 2,
        state: 'pausing',
        stateTimer: 5.0,
        walkAnimTime: 0,
        stepTimer: 0,
        waveCooldown: 11.6,
        waveTimer: 0,
        emoteText: '',
        emoteTimer: 0,
        greetedPlayer: false,
        ambientLines: ['Good boy, Rudolph!', 'Fresh carrots!'],
        greetWord: 'Hey buddy!',
        buildConversation: (onEnd) => ({
          speaker: 'Jingle the Stablekeeper',
          portrait: 'jingle',
          onClose: onEnd,
          nodes: [
            {
              id: 'start',
              text: "Hey friend! Dasher and Rudolph are practically bouncing out of their hooves for tonight's flight.",
              choices: [
                { label: 'Can I feed & brush them?', accent: true, action: () => this.cbs.onOpenMinigame('reindeer') },
                { label: "How's Rudolph doing?", nextNodeId: 'rudolph' },
                { label: "What about Dasher?", nextNodeId: 'dasher' },
                { label: 'Just passing by!', nextNodeId: 'bye' },
              ],
            },
            {
              id: 'rudolph',
              text: "His nose is glowing brighter than my barn lantern! Give him a gingerbread treat and he'll do a happy little hop.",
              choices: [
                { label: "I'll go visit them!", accent: true, action: () => this.cbs.onOpenMinigame('reindeer') },
                { label: 'Tell them I said hi!', nextNodeId: 'bye' },
              ],
            },
            {
              id: 'dasher',
              text: "Dasher loves crunchy snow-carrots and gentle coat brushing. He tries to act all tough and fast, then immediately leans into ear scratches!",
              choices: [
                { label: 'Aww, let me pet him!', accent: true, action: () => this.cbs.onOpenMinigame('reindeer') },
                { label: 'See you later!', nextNodeId: 'bye' },
              ],
            },
            {
              id: 'bye',
              text: "Safe travels! The whole reindeer team is rooting for you!",
            },
          ],
        }),
      },
      {
        id: 'chip',
        name: 'Chip',
        portrait: 'chip',
        x: 966 + PAD,
        homeX: 966 + PAD,
        patrolRange: 22,
        speed: 14,
        dir: -1,
        facingLeft: true,
        talking: false,
        variant: 3,
        state: 'pausing',
        stateTimer: 3.8,
        walkAnimTime: 0,
        stepTimer: 0,
        waveCooldown: 14.2,
        waveTimer: 0,
        emoteText: '',
        emoteTimer: 0,
        greetedPlayer: false,
        ambientLines: ['Bullseye!', 'Watch this curve!'],
        greetWord: 'Yo!',
        buildConversation: (onEnd) => ({
          speaker: 'Chip the Snowball Champ',
          portrait: 'chip',
          onClose: onEnd,
          nodes: [
            {
              id: 'start',
              text: "Yo! Think you can beat my snowball target high score before heading out the Delivery Gate?",
              choices: [
                { label: "You're on! Let's play!", accent: true, action: () => this.cbs.onOpenMinigame('snowball') },
                { label: 'Any aiming tips?', nextNodeId: 'tips' },
                { label: 'Ever beat Santa at snowballs?', nextNodeId: 'santa_snow' },
                { label: 'Maybe later!', nextNodeId: 'bye' },
              ],
            },
            {
              id: 'tips',
              text: "Lead your shots a tiny bit ahead of the flying golden stars — they're worth 35 points each, and chaining hits stacks a streak bonus!",
              choices: [
                { label: "Alright, let's throw!", accent: true, action: () => this.cbs.onOpenMinigame('snowball') },
                { label: 'Good to know, thanks!', nextNodeId: 'bye' },
              ],
            },
            {
              id: 'santa_snow',
              text: "Once! Well, almost... he caught my fastest snowball bare-handed, chuckled 'Ho ho!', and bonked my hat right off from across the square!",
              choices: [
                { label: "Haha! Let's practice!", accent: true, action: () => this.cbs.onOpenMinigame('snowball') },
                { label: 'Legend! Catch ya later!', nextNodeId: 'bye' },
              ],
            },
            {
              id: 'bye',
              text: "Anytime! Go crush that Christmas delivery!",
            },
          ],
        }),
      },
    ];

    this.buildZones();
  }

  private buildZones(): void {
    this.zones = [
      {
        id: 'lodge_door',
        x: 96 + PAD,
        y: GROUND_Y - 46,
        w: 44,
        h: 46,
        prompt: "[E] Go Inside Santa's Lodge",
        onInteract: () => this.cbs.onEnterLodge(),
      },
      {
        id: 'wrapping_stall',
        x: 266 + PAD,
        y: GROUND_Y - 36,
        w: 52,
        h: 36,
        prompt: '[E] Play Gift Wrapping',
        onInteract: () => this.cbs.onOpenMinigame('wrapping'),
      },
      {
        id: 'village_tree',
        x: 486 + PAD,
        y: GROUND_Y - 56,
        w: 62,
        h: 56,
        prompt: '[E] Decorate Christmas Tree',
        onInteract: () => this.cbs.onOpenMinigame('tree'),
      },
      {
        id: 'reindeer_stables',
        x: 696 + PAD,
        y: GROUND_Y - 44,
        w: 96,
        h: 44,
        prompt: '[E] Visit the Reindeer',
        onInteract: () => this.cbs.onOpenMinigame('reindeer'),
      },
      {
        id: 'snowball_range',
        x: 896 + PAD,
        y: GROUND_Y - 40,
        w: 56,
        h: 40,
        prompt: '[E] Play Snowball Challenge',
        onInteract: () => this.cbs.onOpenMinigame('snowball'),
      },
      {
        id: 'delivery_gate',
        x: 1030 + PAD,
        y: GROUND_Y - 56,
        w: 82,
        h: 56,
        prompt: '[E] GO OUT FOR DELIVERY',
        highlight: true,
        onInteract: () => this.cbs.onStartDelivery(),
      },
    ];
  }

  public get width(): number {
    return TOWN_W;
  }

  public get height(): number {
    return TOWN_H;
  }

  public enter(player: Player, spawnAtGate = false): void {
    player.reset((spawnAtGate ? 1005 : 118) + PAD, GROUND_Y - player.h);
    player.facing = spawnAtGate ? -1 : 1;
    for (const n of this.npcs) {
      n.talking = false;
      n.waveTimer = 0;
      n.waveCooldown = 10 + Math.random() * 5;
    }
  }

  public update(
    dt: number,
    player: Player,
    input: InputManager,
    audio: AudioManager,
    particles: ParticleSystem,
    uiBusy: boolean
  ): void {
    this.time += dt;
    this.smokeTimer -= dt;
    if (this.smokeTimer <= 0) {
      this.smokeTimer = 0.36;
      particles.spawnChimneySmoke(164 + PAD, GROUND_Y - 92);
      particles.spawnChimneySmoke(242 + PAD, GROUND_Y - 64);
      particles.spawnChimneySmoke(434 + PAD, GROUND_Y - 64);
      particles.spawnChimneySmoke(642 + PAD, GROUND_Y - 64);
      particles.spawnChimneySmoke(858 + PAD, GROUND_Y - 64);
    }

    this.breathTimer -= dt;
    if (this.breathTimer <= 0) {
      this.breathTimer = 2.4;
      particles.spawnMagicMote(734 + PAD, GROUND_Y - 17, '#d8f0ff');
      particles.spawnMagicMote(780 + PAD, GROUND_Y - 17, '#d8f0ff');
    }

    // Spatial proximity audio crossfade with the 4-kid Christmas Caroler Band (./xmas.mp3)!
    const distToBand = Math.abs(player.centerX - BAND_CENTER_X);
    let bandProx = 0;
    if (distToBand <= 70) {
      bandProx = 1;
    } else if (distToBand < 320) {
      const norm = (distToBand - 70) / 250;
      bandProx = 0.5 * (1 + Math.cos(Math.PI * norm));
    }
    audio.setBandProximity(bandProx, dt);

    // Calm, grounded, natural NPC AI — mostly steady normal pose, only waves occasionally every 10–15s!
    for (const npc of this.npcs) {
      if (npc.emoteTimer > 0) npc.emoteTimer = Math.max(0, npc.emoteTimer - dt);
      if (npc.waveTimer > 0) npc.waveTimer = Math.max(0, npc.waveTimer - dt);

      npc.waveCooldown -= dt;
      if (npc.waveCooldown <= 0 && npc.state !== 'walking') {
        npc.waveTimer = 1.2;
        npc.waveCooldown = 10 + Math.random() * 5;
      }

      if (npc.talking) {
        npc.facingLeft = player.centerX < npc.x;
        npc.state = 'greeting';
        continue;
      }

      const nearPlayer = Math.abs(player.centerX - npc.x) < 34;
      if (nearPlayer) {
        npc.facingLeft = player.centerX < npc.x;
        npc.state = 'greeting';
        if (!npc.greetedPlayer) {
          npc.greetedPlayer = true;
          npc.waveTimer = 1.05; // Brief natural hello wave once on approach!
          npc.emoteText = npc.greetWord;
          npc.emoteTimer = 1.6;
        }
        continue;
      }
      npc.greetedPlayer = false;

      // Stationary bystander elf (Barnaby) stays calmly watching the singers on the left!
      if (npc.patrolRange <= 0 || npc.speed <= 0) {
        npc.state = 'pausing';
        npc.facingLeft = true;
        npc.stateTimer -= dt;
        if (npc.stateTimer <= 0) {
          npc.stateTimer = 7 + Math.random() * 6;
          npc.emoteText = npc.ambientLines[Math.floor(Math.random() * npc.ambientLines.length)];
          npc.emoteTimer = 2.1;
        }
        continue;
      }

      npc.stateTimer -= dt;
      if (npc.state === 'walking') {
        npc.x += npc.dir * npc.speed * dt;
        npc.facingLeft = npc.dir < 0;
        npc.walkAnimTime += dt * 5.4;
        npc.stepTimer -= dt;
        if (npc.stepTimer <= 0) {
          npc.stepTimer = 0.48;
          particles.spawnSnowPuff(npc.x, GROUND_Y, 1);
        }
        if (npc.x > npc.homeX + npc.patrolRange) {
          npc.x = npc.homeX + npc.patrolRange;
          npc.dir = -1;
          npc.state = 'pausing';
          npc.stateTimer = 4.2 + Math.random() * 3.8;
        } else if (npc.x < npc.homeX - npc.patrolRange) {
          npc.x = npc.homeX - npc.patrolRange;
          npc.dir = 1;
          npc.state = 'pausing';
          npc.stateTimer = 4.2 + Math.random() * 3.8;
        } else if (npc.stateTimer <= 0) {
          npc.state = 'pausing';
          npc.stateTimer = 4.0 + Math.random() * 4.0;
          if (Math.random() < 0.45) {
            npc.emoteText = npc.ambientLines[Math.floor(Math.random() * npc.ambientLines.length)];
            npc.emoteTimer = 1.9;
          }
        }
      } else if (npc.stateTimer <= 0) {
        if (Math.random() < 0.52) {
          npc.state = 'walking';
          if (Math.abs(npc.x - npc.homeX) > npc.patrolRange * 0.6) {
            npc.dir = npc.x > npc.homeX ? -1 : 1;
          } else {
            npc.dir = Math.random() < 0.5 ? 1 : -1;
          }
          npc.stateTimer = 2.2 + Math.random() * 2.4;
        } else {
          npc.state = 'pausing';
          npc.stateTimer = 4.5 + Math.random() * 3.5;
          if (Math.random() < 0.5) {
            npc.emoteText = npc.ambientLines[Math.floor(Math.random() * npc.ambientLines.length)];
            npc.emoteTimer = 1.9;
          }
        }
      }

      // Occasional chilly winter breath puff in the crisp North Pole night air!
      if (Math.random() < dt * 0.35) {
        const bx = npc.x + (npc.facingLeft ? -4 : 4);
        particles.spawnMagicMote(bx, GROUND_Y - 15, '#dff4ff');
      }
    }

    player.update(dt, input, this.platforms, TOWN_W, audio, particles, {
      indoor: false,
      canJump: true,
      frozenInput: uiBusy,
    });

    this.activeZone = null;
    if (!uiBusy) {
      const pRect = player.rect;
      let bestDist = Infinity;

      for (const z of this.zones) {
        if (rectsOverlap(pRect, z)) {
          const dist = Math.abs(player.centerX - (z.x + z.w / 2));
          if (dist < bestDist) {
            bestDist = dist;
            this.activeZone = z;
          }
        }
      }

      for (const npc of this.npcs) {
        const npcRect = { x: npc.x - 16, y: GROUND_Y - 28, w: 32, h: 28 };
        if (rectsOverlap(pRect, npcRect)) {
          const dist = Math.abs(player.centerX - npc.x);
          if (dist < bestDist) {
            bestDist = dist;
            this.activeZone = {
              id: `npc_${npc.id}`,
              x: npcRect.x,
              y: npcRect.y,
              w: npcRect.w,
              h: npcRect.h,
              prompt: `[E] Chat with ${npc.name}`,
              onInteract: () => {
                npc.talking = true;
                npc.facingLeft = player.centerX < npc.x;
                player.facing = npc.x >= player.centerX ? 1 : -1;
                this.cbs.onStartConversation(
                  npc.buildConversation(() => {
                    npc.talking = false;
                  })
                );
              },
            };
          }
        }
      }

      if (this.activeZone && input.wasPressed('interact')) {
        audio.playSfx(
          this.activeZone.id === 'lodge_door' || this.activeZone.id === 'delivery_gate'
            ? 'door'
            : this.activeZone.id.startsWith('npc_')
              ? 'npc_talk'
              : 'ui_click'
        );
        this.activeZone.onInteract();
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    player: Player,
    treeDesign: TreeDesign,
    reducedEffects: boolean,
    lighting?: LightingEngine
  ): void {
    renderBiomeBackground(ctx, 'santas_town', camX, this.time, reducedEffects, lighting);

    const ox = -camX;
    const oy = -camY;

    // 1. Lush pine trees framing the cozy mountain village (including snowy pines behind the carolers!)
    const pineXs = [14, 152, 24 + PAD, 188 + PAD, 368 + PAD, 466 + PAD, 580 + PAD, 682 + PAD, 882 + PAD, 992 + PAD, 1134 + PAD];
    for (let i = 0; i < pineXs.length; i++) {
      drawPineTree(
        ctx,
        ox + pineXs[i],
        oy + GROUND_Y,
        i % 2 === 0 ? 36 : 28,
        i % 2 === 0 ? 56 : 42,
        this.time,
        true
      );
    }

    // 1B. Young 4-Kid/Teen Christmas Caroler Band performing on the left side of Santa's Lodge!
    this.drawCarolerBand(ctx, ox + 28, oy + GROUND_Y, reducedEffects, lighting);

    // 2. Santa's Grand Lodge Exterior
    this.drawSantasLodgeExterior(ctx, ox + 56 + PAD, oy + GROUND_Y, lighting);

    // 3. Santa's Parked Crimson & Gold Christmas Sleigh loaded with presents outside the Lodge!
    this.drawParkedSleigh(ctx, ox + 10 + PAD, oy + GROUND_Y);

    // 4. Four Cozy Elf Cottages
    drawVillageHouse(ctx, ox + 196 + PAD, oy + GROUND_Y, 0, this.time, reducedEffects, lighting);
    drawVillageHouse(ctx, ox + 386 + PAD, oy + GROUND_Y, 1, this.time, reducedEffects, lighting);
    drawVillageHouse(ctx, ox + 592 + PAD, oy + GROUND_Y, 2, this.time, reducedEffects, lighting);
    drawVillageHouse(ctx, ox + 812 + PAD, oy + GROUND_Y, 3, this.time, reducedEffects, lighting);

    // 5. Gift Wrapping Stall
    this.drawGiftStall(ctx, ox + 266 + PAD, oy + GROUND_Y, lighting);

    // 6. Central Village Square Giant Christmas Tree
    drawVillageChristmasTree(ctx, ox + 517 + PAD, oy + GROUND_Y, this.time, treeDesign, reducedEffects, lighting);

    // 7. Cozy Reindeer Stables (Dasher & Rudolph!)
    this.drawReindeerStables(ctx, ox + 696 + PAD, oy + GROUND_Y, lighting);

    // 8. Snowball Target Range
    this.drawSnowballRange(ctx, ox + 898 + PAD, oy + GROUND_Y);

    // 9. North Pole Delivery Gate
    this.drawDeliveryGate(ctx, ox + 1036 + PAD, oy + GROUND_Y, lighting);

    // 10. Warm Victorian Lampposts & Square Festival Lights
    const lampXs = [24, 154, 44 + PAD, 182 + PAD, 360 + PAD, 474 + PAD, 560 + PAD, 674 + PAD, 886 + PAD, 1002 + PAD];
    for (const lx of lampXs) {
      drawLampPost(ctx, ox + lx, oy + GROUND_Y, this.time, reducedEffects, lighting);
    }
    drawPixelStringLights(ctx, ox + 24, oy + GROUND_Y - 34, ox + 154, oy + GROUND_Y - 34, this.time, 5);
    drawPixelStringLights(ctx, ox + 474 + PAD, oy + GROUND_Y - 34, ox + 560 + PAD, oy + GROUND_Y - 34, this.time, 7);

    // 11. Sculpted Snowy Ground, Shimmering Village Frozen Pond & Cobblestone Lane
    const snowGrad = ctx.createLinearGradient(0, oy + GROUND_Y, 0, NATIVE_H);
    snowGrad.addColorStop(0, '#f5faff');
    snowGrad.addColorStop(0.18, '#d4e8fa');
    snowGrad.addColorStop(0.45, '#7a9dc4');
    snowGrad.addColorStop(1, '#1d2d4f');
    ctx.fillStyle = snowGrad;
    ctx.fillRect(ox, oy + GROUND_Y, TOWN_W, 46);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ox, oy + GROUND_Y - 0.5, TOWN_W, 2);

    // Shimmering frozen skating pond near village square!
    ctx.fillStyle = '#7ad4fa';
    ctx.beginPath();
    ctx.ellipse(ox + 416 + PAD, oy + GROUND_Y + 11, 34, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.fillRect(ox + 402 + PAD, oy + GROUND_Y + 9, 18, 1.5);
    ctx.fillRect(ox + 418 + PAD, oy + GROUND_Y + 12, 12, 1.2);

    // Warm cobblestones peeking through snow
    for (let sx = 46; sx < TOWN_W - 50; sx += 22) {
      if (sx > 375 + PAD && sx < 458 + PAD) continue;
      ctx.fillStyle = 'rgba(92, 118, 152, 0.42)';
      ctx.beginPath();
      ctx.ellipse(ox + sx, oy + GROUND_Y + 8 + (sx % 44 === 0 ? 1 : -1), 6, 2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 12. Village NPC Elves — calm, grounded natural idle most of the time, occasional 10–15s wave!
    const atlas = getSpriteAtlas();
    for (const npc of this.npcs) {
      const frames = npc.facingLeft ? atlas.npcElvesLeft[npc.variant] : atlas.npcElves[npc.variant];
      let frame = 0;
      if (npc.state === 'walking') {
        const stepIdx = Math.floor(npc.walkAnimTime) % 4;
        frame = stepIdx === 0 ? 3 : stepIdx === 2 ? 4 : 0;
      } else if (npc.waveTimer > 0) {
        frame = 1; // Brief natural hand raise / wave!
      } else {
        const cyc = Math.floor(this.time * 2.0 + npc.homeX) % 12;
        frame = cyc === 9 ? 2 : 0; // Calm normal stance + subtle natural blink!
      }

      const nx = ox + npc.x;
      ctx.fillStyle = 'rgba(8, 14, 30, 0.34)';
      ctx.beginPath();
      ctx.ellipse(nx, oy + GROUND_Y, 6, 1.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(frames[frame], nx - 9, oy + GROUND_Y - 22, 18, 22);

      if (npc.variant === 2 && lighting) {
        const lx = npc.facingLeft ? nx - 6 : nx + 6;
        lighting.addLight({ x: lx, y: oy + GROUND_Y - 9, radius: 34, color: '#ffcf6b', intensity: 0.52 });
      }
      if (npc.talking) {
        // Cute Champion Island "..." bubble while chatting!
        const bob = Math.sin(this.time * 5) * 1.2;
        ctx.fillStyle = '#fff9eb';
        ctx.beginPath();
        ctx.roundRect(nx - 7, oy + GROUND_Y - 34 + bob, 14, 9, 4);
        ctx.fill();
        ctx.fillStyle = '#24182e';
        for (let d = 0; d < 3; d++) {
          ctx.fillRect(nx - 3.5 + d * 3, oy + GROUND_Y - 30 + bob, 1.4, 1.4);
        }
      } else if (npc.emoteTimer > 0 && npc.emoteText && this.activeZone?.id !== `npc_${npc.id}`) {
        const a = Math.min(1, npc.emoteTimer * 1.6);
        ctx.save();
        ctx.globalAlpha = a * 0.9;
        const bw = Math.min(92, npc.emoteText.length * 3.5 + 10);
        const ey = oy + GROUND_Y - 31 + Math.sin(this.time * 3.5 + npc.variant) * 1.1;
        ctx.fillStyle = 'rgba(13, 21, 42, 0.86)';
        ctx.beginPath();
        ctx.roundRect(nx - bw / 2, ey - 5.5, bw, 10, 4.5);
        ctx.fill();
        ctx.strokeStyle = 'rgba(230, 190, 106, 0.55)';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        drawPixelText(ctx, npc.emoteText, nx, ey - 0.5, '#fdf6e3', 'center', 4.6);
        ctx.restore();
      }
    }

    // 13. Player Elf
    player.render(ctx, camX, camY);
    if (lighting) {
      lighting.addLight({
        x: player.centerX - camX,
        y: player.centerY - camY,
        radius: 36,
        color: '#ffe0a6',
        intensity: 0.34,
      });
    }

    // 14. Foreground depth silhouettes
    renderForegroundDepth(ctx, 'santas_town', camX, this.time, reducedEffects);
  }

  public renderOverlay(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    if (!this.activeZone) return;
    const ox = -camX;
    const oy = -camY;
    const zx = ox + this.activeZone.x + this.activeZone.w / 2;
    const zy = oy + this.activeZone.y - 12 + Math.sin(this.time * 4.5) * 1.5;
    const text = this.activeZone.prompt;
    const bw = Math.min(212, text.length * 4.3 + 18);
    ctx.fillStyle = this.activeZone.highlight ? 'rgba(148, 24, 38, 0.94)' : 'rgba(12, 18, 36, 0.92)';
    ctx.beginPath();
    ctx.roundRect(zx - bw / 2, zy - 7.5, bw, 14, 4);
    ctx.fill();
    ctx.strokeStyle = this.activeZone.highlight ? '#ffe078' : 'rgba(233, 191, 108, 0.8)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    drawPixelText(ctx, text, zx, zy - 0.5, this.activeZone.highlight ? '#fff6c2' : '#fdf6e3', 'center', 6);
  }

  private drawParkedSleigh(ctx: CanvasRenderingContext2D, x: number, baseY: number): void {
    // Gleaming golden runners
    ctx.strokeStyle = '#ffd966';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x + 2, baseY - 1);
    ctx.lineTo(x + 36, baseY - 1);
    ctx.quadraticCurveTo(x + 42, baseY - 1, x + 42, baseY - 7);
    ctx.stroke();
    // Crimson velvet sleigh hull
    ctx.fillStyle = '#a81e2d';
    ctx.beginPath();
    ctx.roundRect(x + 4, baseY - 13, 30, 10, [3, 6, 2, 2]);
    ctx.fill();
    ctx.fillStyle = '#ffe078';
    ctx.fillRect(x + 5, baseY - 12, 28, 1.5);
    // Stacked colorful presents peeking out of Santa's sleigh!
    const atlas = getSpriteAtlas();
    ctx.drawImage(atlas.gifts.small[0], x + 8, baseY - 21, 10, 9);
    ctx.drawImage(atlas.gifts.golden, x + 18, baseY - 22, 11, 10);
  }

  private drawSantasLodgeExterior(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    lighting?: LightingEngine
  ): void {
    const w = 122;
    const h = 62;
    ctx.fillStyle = 'rgba(8, 14, 30, 0.36)';
    ctx.fillRect(x - 4, baseY - 1, w + 8, 3);

    ctx.fillStyle = '#524659';
    ctx.fillRect(x + w - 22, baseY - h - 34, 15, 36);
    ctx.fillStyle = '#6f6178';
    ctx.fillRect(x + w - 20, baseY - h - 32, 5, 28);
    ctx.fillStyle = '#f5faff';
    ctx.fillRect(x + w - 23.5, baseY - h - 36, 18, 3);

    ctx.fillStyle = '#6e3a1f';
    ctx.fillRect(x, baseY - h, w, h);
    ctx.fillStyle = '#4f2713';
    for (let ly = baseY - h + 6; ly < baseY - 7; ly += 6.5) {
      ctx.fillRect(x, ly, w, 1.2);
    }
    ctx.fillStyle = '#524b5e';
    ctx.fillRect(x, baseY - 8, w, 8);
    ctx.fillStyle = '#3b1c0e';
    ctx.fillRect(x, baseY - h, 5.5, h);
    ctx.fillRect(x + w - 5.5, baseY - h, 5.5, h);

    ctx.fillStyle = '#471822';
    ctx.beginPath();
    ctx.moveTo(x - 11, baseY - h + 3);
    ctx.lineTo(x + w / 2, baseY - h - 35);
    ctx.lineTo(x + w + 11, baseY - h + 3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#c2ddf7';
    ctx.beginPath();
    ctx.moveTo(x - 11, baseY - h + 1);
    ctx.lineTo(x + w / 2, baseY - h - 36);
    ctx.lineTo(x + w + 11, baseY - h + 1);
    ctx.lineTo(x + w + 7, baseY - h + 6.5);
    ctx.lineTo(x + w / 2, baseY - h - 25);
    ctx.lineTo(x - 7, baseY - h + 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f5faff';
    ctx.beginPath();
    ctx.moveTo(x - 11, baseY - h + 1);
    ctx.lineTo(x + w / 2, baseY - h - 36);
    ctx.lineTo(x + w + 11, baseY - h + 1);
    ctx.lineTo(x + w + 8, baseY - h + 3.5);
    ctx.lineTo(x + w / 2, baseY - h - 30);
    ctx.lineTo(x - 8, baseY - h + 3.5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2e160d';
    ctx.beginPath();
    ctx.arc(x + w / 2, baseY - h - 13, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe585';
    ctx.beginPath();
    ctx.arc(x + w / 2, baseY - h - 13, 6, 0, Math.PI * 2);
    ctx.fill();

    const winXs = [x + 12, x + 86];
    for (const wx of winXs) {
      ctx.fillStyle = '#2e160d';
      ctx.fillRect(wx - 1.5, baseY - 39, 25, 20);
      const wg = ctx.createLinearGradient(0, baseY - 38, 0, baseY - 20);
      wg.addColorStop(0, '#fff5bf');
      wg.addColorStop(1, '#ffb84d');
      ctx.fillStyle = wg;
      ctx.fillRect(wx, baseY - 38, 22, 18);
      ctx.fillStyle = '#8c1d2b';
      ctx.fillRect(wx, baseY - 38, 3.5, 9);
      ctx.fillRect(wx + 18.5, baseY - 38, 3.5, 9);
      ctx.fillStyle = '#2e160d';
      ctx.fillRect(wx + 10.2, baseY - 38, 1.6, 18);
      ctx.fillRect(wx, baseY - 30, 22, 1.6);
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(wx - 2.5, baseY - 20, 27, 2.5);

      if (lighting) {
        lighting.addLight({ x: wx + 11, y: baseY - 29, radius: 66, color: '#ffd06b', intensity: 0.78, flicker: wx * 0.05 });
      }
    }

    ctx.fillStyle = '#3b1c0e';
    ctx.fillRect(x + 48, baseY - 36, 26, 36);
    ctx.fillStyle = '#8f2030';
    ctx.fillRect(x + 50, baseY - 34, 22, 34);
    ctx.fillStyle = '#238554';
    ctx.beginPath();
    ctx.arc(x + 61, baseY - 21, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8f2030';
    ctx.beginPath();
    ctx.arc(x + 61, baseY - 21, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd966';
    ctx.fillRect(x + 59.5, baseY - 26, 3, 2);

    ctx.fillStyle = '#24110b';
    ctx.beginPath();
    ctx.roundRect(x + 34, baseY - 49, 54, 10, 2.5);
    ctx.fill();
    ctx.strokeStyle = '#e8bd63';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    drawPixelText(ctx, "SANTA'S LODGE", x + 61, baseY - 44, '#ffe285', 'center', 5.2);

    if (lighting) {
      lighting.addLight({ x: x + 61, y: baseY - 22, radius: 62, color: '#ffcf6b', intensity: 0.65 });
    }
    drawPixelStringLights(ctx, x - 9, baseY - h + 4, x + w + 9, baseY - h + 4, this.time, 4.5);
  }

  private drawGiftStall(ctx: CanvasRenderingContext2D, x: number, baseY: number, lighting?: LightingEngine): void {
    ctx.fillStyle = '#4f2b16';
    ctx.fillRect(x + 2, baseY - 29, 3, 29);
    ctx.fillRect(x + 45, baseY - 29, 3, 29);
    ctx.fillStyle = '#7d4425';
    ctx.fillRect(x, baseY - 13, 50, 13);
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#238c5a' : '#d9323e';
      ctx.fillRect(x - 2 + i * 6.8, baseY - 33, 6.8, 7);
    }
    const atlas = getSpriteAtlas();
    ctx.drawImage(atlas.gifts.small[0], x + 6, baseY - 22, 11, 10);
    ctx.drawImage(atlas.gifts.small[2], x + 20, baseY - 22, 11, 10);
    ctx.drawImage(atlas.gifts.golden, x + 33, baseY - 24, 13, 12);
    drawPixelText(ctx, 'GIFTS', x + 25, baseY - 39, '#ffe078', 'center', 5.5);
    if (lighting) {
      lighting.addLight({ x: x + 25, y: baseY - 22, radius: 42, color: '#ffcf6b', intensity: 0.5 });
    }
  }

  private drawReindeerStables(ctx: CanvasRenderingContext2D, x: number, baseY: number, lighting?: LightingEngine): void {
    const w = 98;
    const h = 44;
    ctx.fillStyle = '#4a2415';
    ctx.fillRect(x, baseY - h, w, h);
    ctx.fillStyle = '#29130c';
    ctx.fillRect(x + 6, baseY - 33, 39, 33);
    ctx.fillRect(x + 53, baseY - 33, 39, 33);
    ctx.fillStyle = '#d9a441';
    ctx.fillRect(x + 8, baseY - 5, 35, 5);
    ctx.fillRect(x + 55, baseY - 5, 35, 5);

    ctx.fillStyle = '#5c2326';
    ctx.fillRect(x - 4, baseY - h - 8, w + 8, 10);
    ctx.fillStyle = '#f2f9ff';
    ctx.fillRect(x - 4, baseY - h - 10.5, w + 8, 4);

    const atlas = getSpriteAtlas();
    // Expressive 4-frame reindeer cycle: idle -> blink/wag -> gentle nuzzle -> happy prance!
    const cycle1 = Math.floor(this.time * 1.9) % 8;
    const cycle2 = Math.floor(this.time * 1.9 + 3) % 8;
    const f1 = cycle1 === 2 ? 1 : cycle1 === 5 ? 2 : cycle1 === 7 ? 3 : 0;
    const f2 = cycle2 === 2 ? 1 : cycle2 === 5 ? 2 : cycle2 === 7 ? 3 : 0;
    ctx.drawImage(atlas.reindeer[f1], x + 11, baseY - 27, 28, 24);
    ctx.drawImage(atlas.reindeerRudolph[f2], x + 57, baseY - 27, 28, 24);

    if (lighting) {
      lighting.addLight({ x: x + 25, y: baseY - 28, radius: 42, color: '#ffcf6b', intensity: 0.55 });
      lighting.addLight({ x: x + 72, y: baseY - 28, radius: 42, color: '#ffcf6b', intensity: 0.55 });
      lighting.addLight({ x: x + 82, y: baseY - 19, radius: 22, color: '#ff384c', intensity: 0.65, flicker: 3.1 });
    }

    ctx.fillStyle = '#754124';
    ctx.fillRect(x, baseY - 11, w, 3);
    drawPixelStringLights(ctx, x - 2, baseY - h, x + w + 2, baseY - h, this.time, 3);
    drawPixelText(ctx, 'REINDEER STABLES', x + w / 2, baseY - h - 15, '#ffe078', 'center', 5.2);
  }

  private drawSnowballRange(ctx: CanvasRenderingContext2D, x: number, baseY: number): void {
    const atlas = getSpriteAtlas();
    ctx.fillStyle = '#5c311b';
    ctx.fillRect(x + 4, baseY - 22, 3, 22);
    ctx.fillRect(x + 46, baseY - 22, 3, 22);
    ctx.fillStyle = '#874a28';
    ctx.fillRect(x, baseY - 12, 52, 12);
    ctx.fillStyle = '#f5faff';
    ctx.beginPath();
    ctx.arc(x + 10, baseY - 14, 3, 0, Math.PI * 2);
    ctx.arc(x + 17, baseY - 14, 3, 0, Math.PI * 2);
    ctx.arc(x + 13.5, baseY - 18.5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(atlas.snowman, x + 28, baseY - 31, 18, 20);
    drawPixelText(ctx, 'SNOWBALLS', x + 26, baseY - 37, '#9aeaff', 'center', 5.2);
  }

  private drawDeliveryGate(ctx: CanvasRenderingContext2D, x: number, baseY: number, lighting?: LightingEngine): void {
    for (let y = 0; y < 58; y += 4.5) {
      ctx.fillStyle = Math.floor(y / 4.5) % 2 === 0 ? '#e6394c' : '#f7fbff';
      ctx.fillRect(x, baseY - 58 + y, 6.5, 4.5);
      ctx.fillRect(x + 64, baseY - 58 + y, 6.5, 4.5);
    }
    ctx.fillStyle = '#8a1b28';
    ctx.beginPath();
    ctx.roundRect(x - 5, baseY - 69, 80, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#ffe078';
    ctx.lineWidth = 1;
    ctx.stroke();
    drawPixelText(ctx, 'DELIVERY GATE →', x + 35, baseY - 62, '#ffe078', 'center', 6);

    ctx.fillStyle = '#542f1c';
    ctx.fillRect(x + 34, baseY - 24, 3, 24);
    ctx.fillStyle = '#ffe078';
    ctx.beginPath();
    ctx.roundRect(x + 23, baseY - 23, 25, 8.5, 2);
    ctx.fill();
    drawPixelText(ctx, 'GO!', x + 35.5, baseY - 18.5, '#59121a', 'center', 6);

    if (lighting) {
      lighting.addLight({ x: x + 35, y: baseY - 32, radius: 76, color: '#88ebff', intensity: 0.55 + 0.12 * Math.sin(this.time * 3) });
      lighting.addLight({ x: x + 35, y: baseY - 62, radius: 48, color: '#ffd966', intensity: 0.5 });
    }
  }

  /**
   * Non-talkable 4-kid/teen Christmas Caroler Band performing under a cozy festive snow arch!
   * Plays ./xmas.mp3 smoothly with spatial proximity crossfading!
   */
  private drawCarolerBand(
    ctx: CanvasRenderingContext2D,
    x: number,
    baseY: number,
    reduced: boolean,
    lighting?: LightingEngine
  ): void {
    const w = 112;
    // Cozy snow-dusted timber festive bandstand pergola behind the young singers
    ctx.fillStyle = '#472514';
    ctx.fillRect(x + 4, baseY - 40, 4, 40);
    ctx.fillRect(x + w - 8, baseY - 40, 4, 40);
    ctx.fillStyle = '#69361c';
    ctx.fillRect(x, baseY - 43, w, 5);
    // Pine garland + snowy crest on bandstand roof
    ctx.fillStyle = '#186b45';
    ctx.fillRect(x + 2, baseY - 39, w - 4, 3);
    ctx.fillStyle = '#f5faff';
    ctx.fillRect(x - 1, baseY - 45.5, w + 2, 3);
    drawPixelStringLights(ctx, x + 2, baseY - 38, x + w - 2, baseY - 38, this.time, 3.5);

    // Small raised wooden deck with snowy edge
    ctx.fillStyle = '#5c311b';
    ctx.fillRect(x + 2, baseY - 3.5, w - 4, 3.5);
    ctx.fillStyle = '#e8f4ff';
    ctx.fillRect(x + 2, baseY - 4, w - 4, 1.2);

    // Cute wooden music stand in front of the singer
    ctx.fillStyle = '#3d2012';
    ctx.fillRect(x + 17, baseY - 12, 1.5, 9);
    ctx.fillStyle = '#fff5d9';
    ctx.fillRect(x + 14, baseY - 15, 7, 4);

    // The 4 young Christmas caroler kids/teens (singer, handbells, parade drum, brass trumpet!)
    const atlas = getSpriteAtlas();
    const kidXs = [x + 18, x + 42, x + 66, x + 90];
    for (let i = 0; i < 4; i++) {
      const kx = kidXs[i];
      // Gentle rhythmic musical play cadence per instrument!
      const tempo = i === 2 ? 3.8 : i === 1 ? 2.8 : 2.2;
      const playFrame = Math.floor(this.time * tempo + i * 0.7) % 2;
      ctx.fillStyle = 'rgba(8, 14, 30, 0.34)';
      ctx.beginPath();
      ctx.ellipse(kx, baseY - 3, 5.5, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.drawImage(atlas.carolers[i][playFrame], kx - 8.5, baseY - 23, 17, 20);
    }

    // Animated glowing musical notes drifting gently up from the band!
    if (!reduced) {
      const notes = ['♪', '♫', '♪', '♫'];
      const noteCols = ['#ffe585', '#9aeaff', '#ffb3c1', '#a8f0c8'];
      for (let i = 0; i < 4; i++) {
        const prog = (this.time * 0.42 + i * 0.25) % 1;
        const nx = kidXs[i] + Math.sin(this.time * 2.4 + i * 1.8) * 5;
        const ny = baseY - 26 - prog * 22;
        ctx.save();
        ctx.globalAlpha = Math.sin(prog * Math.PI) * 0.9;
        drawPixelText(ctx, notes[i], nx, ny, noteCols[i], 'center', 5.8);
        ctx.restore();
      }
    }

    // Warm golden glow illuminating the young carolers!
    if (lighting) {
      lighting.addLight({ x: x + w / 2, y: baseY - 24, radius: 74, color: '#ffd36b', intensity: 0.68, flicker: 1.8 });
    }
  }
}
