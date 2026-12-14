import { LightingEngine } from '../../art/lighting';
import { drawPixelStringLights, drawPixelText } from '../../art/pixelCanvas';
import { getSpriteAtlas } from '../../art/sprites';
import { AudioManager } from '../../engine/audio/audioManager';
import { NATIVE_H, NATIVE_W } from '../../engine/constants';
import { InputManager } from '../../engine/input';
import { ParticleSystem } from '../../engine/particles';
import { InteractiveZone, PlatformDef, TreeDesign } from '../../engine/types';
import { ActivePlatform, createActivePlatforms, rectsOverlap } from '../physics';
import { Player } from '../player';
import { ConversationSpec } from '../ui/uiManager';

export interface LodgeCallbacks {
  onExitToTown: () => void;
  onStartDelivery: () => void;
  onOpenNoticeboard: () => void;
  onOpenDeskRecords: () => void;
  onOpenWorldMap: () => void;
  onOpenMinigame: (kind: 'wrapping' | 'tree' | 'reindeer' | 'snowball') => void;
  onOpenSettings: () => void;
  onStartConversation: (spec: ConversationSpec) => void;
}

const LODGE_W = 560;
const LODGE_H = NATIVE_H;
const FLOOR_Y = 224;
const CEILING_Y = 50; // Cozy intimate cabin ceiling height so characters & furniture feel balanced!

export class LodgeScene {
  private platforms: ActivePlatform[];
  private zones: InteractiveZone[] = [];
  private activeZone: InteractiveZone | null = null;
  private time = 0;
  private santaTalking = false;
  private santaFacingLeft = false;
  private santaX = 264;
  private santaTargetX = 264;
  private santaState: 'idle' | 'reading' | 'strolling' = 'idle';
  private santaStateTimer = 4.2;
  private santaWaveCooldown = 11.5; // Occasional natural wave once every 10–15s!
  private santaWaveTimer = 0;
  private santaEmoteText = '';
  private santaEmoteTimer = 0;
  private santaGreetedPlayer = false;
  private dustMotes: Array<{ x: number; y: number; phase: number; speed: number }> = [];
  private cbs: LodgeCallbacks;

  constructor(cbs: LodgeCallbacks) {
    this.cbs = cbs;
    const defs: PlatformDef[] = [{ x: 0, y: FLOOR_Y, w: LODGE_W, h: 46, kind: 'wood' }];
    this.platforms = createActivePlatforms(defs);
    for (let i = 0; i < 24; i++) {
      this.dustMotes.push({
        x: Math.random() * LODGE_W,
        y: CEILING_Y + 12 + Math.random() * (FLOOR_Y - CEILING_Y - 22),
        phase: Math.random() * Math.PI * 2,
        speed: 4 + Math.random() * 5,
      });
    }
    this.buildZones();
  }

  private buildZones(): void {
    this.zones = [
      {
        id: 'workshop',
        x: 16,
        y: FLOOR_Y - 38,
        w: 58,
        h: 38,
        prompt: '[E] Wrap Some Gifts',
        onInteract: () => this.cbs.onOpenMinigame('wrapping'),
      },
      {
        id: 'noticeboard',
        x: 92,
        y: FLOOR_Y - 46,
        w: 44,
        h: 46,
        prompt: '[E] Check Stats Board',
        onInteract: () => this.cbs.onOpenNoticeboard(),
      },
      {
        id: 'fireplace',
        x: 158,
        y: FLOOR_Y - 44,
        w: 58,
        h: 44,
        prompt: '[E] Sit by the Fire',
        onInteract: () => {},
      },
      {
        id: 'santa',
        x: 244,
        y: FLOOR_Y - 40,
        w: 42,
        h: 40,
        prompt: '[E] Chat with Santa',
        onInteract: () => this.talkToSanta(),
      },
      {
        id: 'desk',
        x: 296,
        y: FLOOR_Y - 36,
        w: 48,
        h: 36,
        prompt: "[E] Santa's Records Desk",
        onInteract: () => this.cbs.onOpenDeskRecords(),
      },
      {
        id: 'world_map',
        x: 358,
        y: FLOOR_Y - 48,
        w: 50,
        h: 48,
        prompt: '[E] Open World Map',
        onInteract: () => this.cbs.onOpenWorldMap(),
      },
      {
        id: 'settings_shelf',
        x: 416,
        y: FLOOR_Y - 40,
        w: 32,
        h: 40,
        prompt: '[E] Settings',
        onInteract: () => this.cbs.onOpenSettings(),
      },
      {
        id: 'front_door',
        x: 458,
        y: FLOOR_Y - 44,
        w: 40,
        h: 44,
        prompt: "[E] Step Outside to Town",
        onInteract: () => this.cbs.onExitToTown(),
      },
      {
        id: 'delivery_door',
        x: 506,
        y: FLOOR_Y - 44,
        w: 44,
        h: 44,
        prompt: '[E] GO OUT FOR DELIVERY',
        highlight: true,
        onInteract: () => this.cbs.onStartDelivery(),
      },
    ];
  }

  private talkToSanta(): void {
    this.santaTalking = true;
    this.santaWaveTimer = 1.0; // Brief warm wave at start of chat, then calm natural posture!
    this.cbs.onStartConversation({
      speaker: 'Santa Claus',
      portrait: 'santa',
      onClose: () => {
        this.santaTalking = false;
        this.santaState = 'idle';
        this.santaStateTimer = 3.6;
      },
      nodes: [
        {
          id: 'start',
          text: "Ho ho ho! Hey there, kiddo! Good to see you up and ready. The sleigh bells are practically ringing on their own tonight!",
          choices: [
            { label: 'Tell me about the kid!', nextNodeId: 'boy' },
            { label: 'How do the reindeer fly?', nextNodeId: 'reindeer' },
            { label: 'Any tips for the trip?', nextNodeId: 'tips' },
            { label: "I'm ready to deliver!", accent: true, action: () => this.cbs.onStartDelivery() },
          ],
        },
        {
          id: 'boy',
          text: "He's the sweetest little boy way out in the human world. Last week he shared his scarf with a freezing stray puppy and left crumbs out for the snowbirds!",
          nextNodeId: 'boy2',
        },
        {
          id: 'boy2',
          text: "His name's right at the very top of my Nice List in gold ink. Let's make sure he wakes up to a Christmas morning he'll never forget!",
          choices: [
            { label: "Let's check the World Map!", action: () => this.cbs.onOpenWorldMap() },
            { label: "I won't let him down!", nextNodeId: 'cheer' },
          ],
        },
        {
          id: 'reindeer',
          text: "Ho ho! A pinch of Northern Lights stardust, a whole lot of Christmas cheer, and Mrs. Claus's warm gingerbread cookies! Rudolph's nose does the rest.",
          choices: [
            { label: 'Can I visit the reindeer?', nextNodeId: 'visit_reindeer' },
            { label: 'Tell me about the kid!', nextNodeId: 'boy' },
            { label: 'Catch you in a bit!', nextNodeId: 'hi' },
          ],
        },
        {
          id: 'visit_reindeer',
          text: "Of course! Step right out the wooden Town door and head past the big Christmas tree. Jingle has Dasher and Rudolph waiting in the warm stables!",
        },
        {
          id: 'tips',
          text: "Look out for golden Starlight Rings and warm rising steam updrafts—they'll carry you over tricky gaps! And step lightly on cracking ice floes out on the Frozen Lake.",
          nextNodeId: 'tips2',
        },
        {
          id: 'tips2',
          text: "Oh, and say hi to Pip, Holly, Jingle, and Chip outside in Santa's Town before you leave. They've all been cheering for you!",
        },
        {
          id: 'hi',
          text: "Always happy to chat, kiddo! Grab a warm seat by the fireplace anytime you want to rest your boots.",
        },
        {
          id: 'cheer',
          text: "That's the Christmas spirit! Whenever you're set, head right through the red Delivery Door!",
        },
      ],
    });
  }

  public get width(): number {
    return LODGE_W;
  }

  public get height(): number {
    return LODGE_H;
  }

  public enter(player: Player, fromTown = false): void {
    player.reset(fromTown ? 474 : 212, FLOOR_Y - player.h);
    player.facing = fromTown ? -1 : 1;
    this.santaTalking = false;
    this.santaX = 264;
    this.santaTargetX = 264;
    this.santaState = 'idle';
    this.santaStateTimer = 4.0;
    this.santaWaveCooldown = 10 + Math.random() * 5;
    this.santaWaveTimer = 0;
    this.santaGreetedPlayer = false;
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
    if (this.santaEmoteTimer > 0) this.santaEmoteTimer = Math.max(0, this.santaEmoteTimer - dt);
    if (this.santaWaveTimer > 0) this.santaWaveTimer = Math.max(0, this.santaWaveTimer - dt);

    // Occasional natural hand-raise / wave once every 10–15 seconds (never repetitive robotic bobbing!)
    this.santaWaveCooldown -= dt;
    if (this.santaWaveCooldown <= 0 && this.santaState !== 'strolling') {
      this.santaWaveTimer = 1.25;
      this.santaWaveCooldown = 10 + Math.random() * 5;
    }

    // Santa's calm, natural indoor routine — stops immediately to face you when close or chatting!
    const distToPlayer = Math.abs(player.centerX - this.santaX);
    if (this.santaTalking) {
      this.santaFacingLeft = player.centerX < this.santaX;
      this.santaState = 'idle';
    } else if (distToPlayer < 46) {
      this.santaFacingLeft = player.centerX < this.santaX;
      this.santaState = 'idle';
      if (!this.santaGreetedPlayer) {
        this.santaGreetedPlayer = true;
        this.santaWaveTimer = 1.1; // Single warm hello wave!
        this.santaEmoteText = 'Ho ho!';
        this.santaEmoteTimer = 1.8;
      }
    } else {
      this.santaGreetedPlayer = false;
      this.santaStateTimer -= dt;
      if (this.santaState === 'strolling') {
        const diff = this.santaTargetX - this.santaX;
        if (Math.abs(diff) < 1.5) {
          this.santaX = this.santaTargetX;
          this.santaState = this.santaX >= 278 ? 'reading' : 'idle';
          this.santaStateTimer = 4.5 + Math.random() * 3.5;
          if (this.santaState === 'reading') {
            this.santaFacingLeft = false;
            this.santaEmoteText = 'Checking it twice...';
            this.santaEmoteTimer = 2.0;
          } else {
            this.santaFacingLeft = this.santaX > 250;
          }
        } else {
          this.santaFacingLeft = diff < 0;
          this.santaX += Math.sign(diff) * 13 * dt;
        }
      } else if (this.santaStateTimer <= 0) {
        const roll = Math.random();
        if (roll < 0.35) {
          const spots = [238, 264, 286];
          this.santaTargetX = spots[Math.floor(Math.random() * spots.length)];
          this.santaState = Math.abs(this.santaTargetX - this.santaX) > 4 ? 'strolling' : 'idle';
          this.santaStateTimer = 5.0;
        } else if (roll < 0.72) {
          this.santaState = 'reading';
          this.santaStateTimer = 4.2;
          this.santaEmoteText = Math.random() < 0.5 ? 'Nice List looks great!' : 'Checking it twice...';
          this.santaEmoteTimer = 2.0;
        } else {
          this.santaState = 'idle';
          this.santaStateTimer = 4.5;
          const lines = ['Ho ho ho!', '♪ Jingle bells...', 'Warm fire tonight!'];
          this.santaEmoteText = lines[Math.floor(Math.random() * lines.length)];
          this.santaEmoteTimer = 2.0;
        }
      }
    }

    // Keep Santa's chat interaction hitbox synced with his live position!
    const santaZone = this.zones.find((z) => z.id === 'santa');
    if (santaZone) {
      santaZone.x = this.santaX - 22;
    }

    player.update(dt, input, this.platforms, LODGE_W, audio, particles, {
      indoor: true,
      canJump: true,
      frozenInput: uiBusy,
    });

    if (player.sitting && Math.random() < dt * 5) {
      particles.spawnMagicMote(186 + (Math.random() * 18 - 9), FLOOR_Y - 12, '#ffbe66');
    }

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

      if (this.activeZone && input.wasPressed('interact')) {
        if (this.activeZone.id === 'fireplace') {
          player.sitting = !player.sitting;
          if (player.sitting) {
            player.x = 186;
            player.facing = -1;
            audio.playSfx('ui_click');
            particles.spawnFloatingText(190, FLOOR_Y - 34, 'Nice & cozy...', '#ffe082');
          }
        } else {
          audio.playSfx(
            this.activeZone.id === 'front_door' || this.activeZone.id === 'delivery_door'
              ? 'door'
              : this.activeZone.id === 'santa'
                ? 'npc_talk'
                : 'ui_click'
          );
          this.activeZone.onInteract();
        }
      }
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    camX: number,
    camY: number,
    player: Player,
    _treeDesign: TreeDesign,
    reducedEffects: boolean,
    lighting?: LightingEngine
  ): void {
    const ox = -camX;
    const oy = -camY;

    // 1. Cozy Cabin Roof Eaves & Warm Timber Wall (balanced intimate room height!)
    ctx.fillStyle = '#140b0a';
    ctx.fillRect(0, 0, NATIVE_W, CEILING_Y);

    // Warm dark timber ceiling rafters visible above room
    for (let rx = 14; rx < LODGE_W; rx += 46) {
      ctx.fillStyle = '#26140f';
      ctx.fillRect(ox + rx, oy, 10, CEILING_Y);
    }

    // Cabin interior wall
    const wallGrad = ctx.createLinearGradient(0, CEILING_Y, 0, FLOOR_Y);
    wallGrad.addColorStop(0, '#381d14');
    wallGrad.addColorStop(0.4, '#59301e');
    wallGrad.addColorStop(1, '#3d1f15');
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, CEILING_Y, NATIVE_W, FLOOR_Y - CEILING_Y);

    // Horizontal cedar log seams
    for (let y = CEILING_Y + 12; y < FLOOR_Y; y += 13) {
      ctx.fillStyle = 'rgba(20, 8, 5, 0.38)';
      ctx.fillRect(0, y, NATIVE_W, 2);
      ctx.fillStyle = 'rgba(255, 198, 140, 0.08)';
      ctx.fillRect(0, y + 2, NATIVE_W, 1.5);
    }

    // Wainscoting paneling
    ctx.fillStyle = '#381c13';
    ctx.fillRect(0, FLOOR_Y - 36, NATIVE_W, 36);
    ctx.fillStyle = '#734026';
    ctx.fillRect(0, FLOOR_Y - 37.5, NATIVE_W, 2.5);

    // Heavy horizontal ceiling beam + vertical structural posts + evergreen garland
    ctx.fillStyle = '#24120c';
    ctx.fillRect(ox, oy + CEILING_Y - 6, LODGE_W, 12);
    for (let bx = 14; bx < LODGE_W; bx += 92) {
      ctx.fillStyle = '#331910';
      ctx.fillRect(ox + bx, oy + CEILING_Y + 4, 10, FLOOR_Y - CEILING_Y - 4);
    }
    ctx.strokeStyle = '#15543c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    for (let gx = 10; gx < LODGE_W - 20; gx += 92) {
      ctx.moveTo(ox + gx, oy + CEILING_Y + 6);
      ctx.quadraticCurveTo(ox + gx + 46, oy + CEILING_Y + 18, ox + gx + 92, oy + CEILING_Y + 6);
    }
    ctx.stroke();
    drawPixelStringLights(ctx, ox + 10, oy + CEILING_Y + 10, ox + LODGE_W - 10, oy + CEILING_Y + 10, this.time, 8);

    // 2. Proportional Panoramic Window overlooking snowy village & aurora!
    this.drawPanoramicWindow(ctx, ox + 228, oy + CEILING_Y + 26, 114, 58, reducedEffects, lighting);

    // 3. Cozy Workshop bench
    this.drawWorkshopArea(ctx, ox + 14, oy + FLOOR_Y, lighting);

    // 4. Noticeboard
    this.drawNoticeboard(ctx, ox + 96, oy + FLOOR_Y - 82);

    // 5. Right-sized Stone Fireplace + Cozy Armchair
    this.drawFireplace(ctx, ox + 158, oy + FLOOR_Y, lighting);

    // 6. Indoor Christmas Tree
    this.drawIndoorTree(ctx, ox + 228, oy + FLOOR_Y, lighting);

    // 7. Festive Candlelit Dining Table
    this.drawDiningTable(ctx, ox + 84, oy + FLOOR_Y, lighting);

    // 8. Santa's Desk
    this.drawSantasDesk(ctx, ox + 298, oy + FLOOR_Y, lighting);

    // 9. Illustrated Framed World Map
    this.drawWallMap(ctx, ox + 358, oy + FLOOR_Y - 82);

    // 10. Settings Bookshelf
    this.drawBookshelf(ctx, ox + 416, oy + FLOOR_Y);

    // 11. Front Door to Santa's Town (human-scaled 40px tall!)
    this.drawDoor(ctx, ox + 458, oy + FLOOR_Y, false, lighting);

    // 12. Red Delivery Archway Door
    this.drawDoor(ctx, ox + 506, oy + FLOOR_Y, true, lighting);

    // 13. Warm Oak Floorboards & Woven Holiday Rug
    const floorGrad = ctx.createLinearGradient(0, FLOOR_Y, 0, NATIVE_H);
    floorGrad.addColorStop(0, '#6e3d23');
    floorGrad.addColorStop(0.25, '#542d1a');
    floorGrad.addColorStop(1, '#26120b');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(ox, oy + FLOOR_Y, LODGE_W, 46);
    ctx.fillStyle = '#9e5f3a';
    ctx.fillRect(ox, oy + FLOOR_Y, LODGE_W, 2.5);
    for (let x = 0; x < LODGE_W; x += 28) {
      ctx.fillStyle = 'rgba(20, 8, 4, 0.45)';
      ctx.fillRect(ox + x, oy + FLOOR_Y, 1, 46);
    }

    ctx.fillStyle = '#8c1c2a';
    ctx.fillRect(ox + 136, oy + FLOOR_Y + 5, 226, 13);
    ctx.fillStyle = '#e8bd63';
    ctx.fillRect(ox + 136, oy + FLOOR_Y + 5, 226, 1.5);
    ctx.fillRect(ox + 136, oy + FLOOR_Y + 16.5, 226, 1.5);

    // 14. Santa Claus (naturally proportioned 30x35 indoor scale + faces you when chatting!)
    const atlas = getSpriteAtlas();
    const santaSet = this.santaFacingLeft ? atlas.santaLeft : atlas.santa;
    // Calm, grounded natural animation: normal idle most of the time, occasional blink, rare 10–15s wave!
    let santaFrame = 0;
    if (this.santaState === 'strolling') {
      santaFrame = Math.floor(this.time * 4.2) % 2 === 0 ? 4 : 0;
    } else if (this.santaWaveTimer > 0) {
      santaFrame = 1; // Brief warm hand wave!
    } else if (this.santaState === 'reading' && !this.santaTalking) {
      const blinkCyc = Math.floor(this.time * 1.6) % 9;
      santaFrame = blinkCyc === 8 ? 2 : 3;
    } else {
      const blinkCyc = Math.floor(this.time * 2.0) % 12;
      santaFrame = blinkCyc === 10 ? 2 : 0;
    }
    const sx = ox + this.santaX;
    ctx.fillStyle = 'rgba(10, 6, 12, 0.38)';
    ctx.beginPath();
    ctx.ellipse(sx, oy + FLOOR_Y, 14, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(santaSet[santaFrame], sx - 18, oy + FLOOR_Y - 38, 36, 38);

    // Little Champion Island-style speech bubble when chatting, or soft ambient whisper!
    if (this.santaTalking) {
      this.drawMiniSpeechBubble(ctx, sx, oy + FLOOR_Y - 45);
    } else if (this.santaEmoteTimer > 0 && this.santaEmoteText && this.activeZone?.id !== 'santa') {
      const a = Math.min(1, this.santaEmoteTimer * 1.5);
      ctx.save();
      ctx.globalAlpha = a * 0.92;
      const bw = Math.min(110, this.santaEmoteText.length * 3.6 + 12);
      const ey = oy + FLOOR_Y - 46 + Math.sin(this.time * 3.2) * 1.2;
      ctx.fillStyle = 'rgba(20, 14, 32, 0.86)';
      ctx.beginPath();
      ctx.roundRect(sx - bw / 2, ey - 6, bw, 11, 5);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 224, 125, 0.62)';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      drawPixelText(ctx, this.santaEmoteText, sx, ey - 0.5, '#fff5d6', 'center', 4.8);
      ctx.restore();
    }

    // 15. Player Elf at cozy balanced indoor proportion (1.25x = 25x30!)
    player.render(ctx, camX, camY, 1.25);
    if (lighting) {
      lighting.addLight({
        x: player.centerX - camX,
        y: player.centerY - camY - 4,
        radius: 38,
        color: '#ffe0a6',
        intensity: 0.3,
      });
    }

    // 16. Floating golden warm dust motes
    if (!reducedEffects) {
      for (const m of this.dustMotes) {
        const mx = ox + m.x + Math.sin(this.time * 0.6 + m.phase) * 8;
        const my = oy + m.y + Math.cos(this.time * 0.5 + m.phase) * 5;
        if (mx < 0 || mx > NATIVE_W) continue;
        ctx.globalAlpha = 0.25 + 0.2 * Math.sin(this.time * 2 + m.phase);
        ctx.fillStyle = mx > ox + 225 && mx < ox + 345 ? '#bfe6ff' : '#ffe299';
        ctx.fillRect(mx, my, 1.2, 1.2);
      }
      ctx.globalAlpha = 1;
    }
  }

  public renderOverlay(ctx: CanvasRenderingContext2D, camX: number, camY: number): void {
    if (!this.activeZone) return;
    const ox = -camX;
    const oy = -camY;
    const zx = ox + this.activeZone.x + this.activeZone.w / 2;
    const zy = oy + this.activeZone.y - 12 + Math.sin(this.time * 4.5) * 1.5;
    const text = this.activeZone.prompt;
    const bw = Math.min(208, text.length * 4.3 + 18);
    ctx.fillStyle = this.activeZone.highlight ? 'rgba(148, 24, 38, 0.94)' : 'rgba(12, 18, 36, 0.92)';
    ctx.beginPath();
    ctx.roundRect(zx - bw / 2, zy - 7.5, bw, 14, 4);
    ctx.fill();
    ctx.strokeStyle = this.activeZone.highlight ? '#ffe078' : 'rgba(233, 191, 108, 0.8)';
    ctx.lineWidth = 0.9;
    ctx.stroke();
    drawPixelText(ctx, text, zx, zy - 0.5, this.activeZone.highlight ? '#fff6c2' : '#fdf6e3', 'center', 6);
  }

  private drawMiniSpeechBubble(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    const bob = Math.sin(this.time * 5) * 1.2;
    ctx.fillStyle = '#fff9eb';
    ctx.beginPath();
    ctx.roundRect(cx - 8, cy - 6 + bob, 16, 10, 4);
    ctx.fill();
    ctx.fillStyle = '#24182e';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(cx - 4 + i * 3.5, cy - 1.5 + bob, 1.5, 1.5);
    }
  }

  private drawPanoramicWindow(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    reducedEffects: boolean,
    lighting?: LightingEngine
  ): void {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#071029');
    g.addColorStop(0.55, '#163061');
    g.addColorStop(1, '#315d94');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);

    if (!reducedEffects) {
      ctx.fillStyle = 'rgba(85, 245, 185, 0.28)';
      for (let ax = 0; ax < w; ax += 4) {
        const wy = y + 8 + Math.sin(ax * 0.08 + this.time * 1.1) * 4;
        ctx.fillRect(x + ax, wy, 4, 14);
      }
    }

    ctx.fillStyle = '#152e59';
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + 28, y + 22);
    ctx.lineTo(x + 62, y + h);
    ctx.lineTo(x + 92, y + 18);
    ctx.lineTo(x + w, y + h);
    ctx.fill();

    ctx.fillStyle = '#1c2b52';
    ctx.fillRect(x + 68, y + h - 16, 20, 16);
    ctx.fillStyle = '#f2f9ff';
    ctx.beginPath();
    ctx.moveTo(x + 65, y + h - 16);
    ctx.lineTo(x + 78, y + h - 25);
    ctx.lineTo(x + 91, y + h - 16);
    ctx.fill();
    ctx.fillStyle = '#ffe078';
    ctx.fillRect(x + 75, y + h - 11, 6, 5);

    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 20; i++) {
      const sx = x + ((i * 19 + this.time * 9) % (w - 2));
      const sy = y + ((i * 13 + this.time * 15) % (h - 2));
      ctx.fillRect(sx, sy, 1, 1);
    }

    ctx.strokeStyle = '#2b140c';
    ctx.lineWidth = 3.5;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#2b140c';
    ctx.fillRect(x + w / 2 - 1.5, y, 3, h);
    ctx.fillRect(x, y + h / 2 - 1, w, 2.2);
    ctx.fillStyle = '#7d4426';
    ctx.fillRect(x - 5, y + h + 1, w + 10, 4);

    if (lighting) {
      lighting.addLight({ x: x + w / 2, y: y + h / 2, radius: 75, color: '#9cd8ff', intensity: 0.35 });
      lighting.addCone({
        x: x + w * 0.45,
        y: y + h,
        widthTop: w * 0.72,
        widthBottom: w * 1.15,
        height: 92,
        angle: 0.16,
        color: '#a8dcff',
        alpha: 0.11,
      });
    }
  }

  private drawWorkshopArea(ctx: CanvasRenderingContext2D, x: number, floorY: number, lighting?: LightingEngine): void {
    ctx.fillStyle = '#3d1f12';
    ctx.fillRect(x, floorY - 21, 56, 4.5);
    ctx.fillRect(x + 4, floorY - 17, 4, 17);
    ctx.fillRect(x + 48, floorY - 17, 4, 17);
    ctx.fillStyle = '#995a35';
    ctx.fillRect(x + 1, floorY - 21, 54, 2.2);

    const atlas = getSpriteAtlas();
    ctx.drawImage(atlas.gifts.small[0], x + 6, floorY - 32, 13, 12);
    ctx.drawImage(atlas.gifts.small[1], x + 22, floorY - 32, 13, 12);
    ctx.drawImage(atlas.gifts.small[2], x + 38, floorY - 32, 13, 12);

    ctx.fillStyle = '#522b18';
    ctx.fillRect(x + 4, floorY - 52, 48, 3.5);
    ctx.fillStyle = '#ffd966';
    ctx.fillRect(x + 10, floorY - 58, 6, 6);
    ctx.fillStyle = '#d94148';
    ctx.fillRect(x + 22, floorY - 60, 8, 8);
    ctx.fillStyle = '#55f2b4';
    ctx.fillRect(x + 36, floorY - 58, 7, 6);
    if (lighting) {
      lighting.addLight({ x: x + 28, y: floorY - 38, radius: 52, color: '#ffcf73', intensity: 0.5 });
    }
  }

  private drawNoticeboard(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = '#3b1d10';
    ctx.fillRect(x, y, 42, 32);
    ctx.fillStyle = '#b07648';
    ctx.fillRect(x + 2.5, y + 2.5, 37, 27);
    ctx.fillStyle = '#fff5d6';
    ctx.fillRect(x + 5, y + 5, 12, 11);
    ctx.fillRect(x + 21, y + 6, 14, 13);
    ctx.fillRect(x + 8, y + 18, 11, 8);
    ctx.fillStyle = '#e03b48';
    ctx.fillRect(x + 10, y + 5, 2, 2);
    ctx.fillRect(x + 27, y + 6, 2, 2);
    ctx.fillRect(x + 13, y + 18, 2, 2);
  }

  private drawFireplace(ctx: CanvasRenderingContext2D, x: number, floorY: number, lighting?: LightingEngine): void {
    ctx.fillStyle = '#47404f';
    ctx.fillRect(x + 6, CEILING_Y + 4, 46, floorY - CEILING_Y - 4);
    for (let sy = CEILING_Y + 10; sy < floorY - 42; sy += 9.5) {
      ctx.fillStyle = '#655c70';
      ctx.fillRect(x + 9 + (Math.floor(sy) % 2 === 0 ? 0 : 7), sy, 15, 7);
      ctx.fillStyle = '#585063';
      ctx.fillRect(x + 29 + (Math.floor(sy) % 2 === 0 ? 0 : -5), sy, 14, 7);
    }
    ctx.fillStyle = '#522916';
    ctx.fillRect(x + 1, floorY - 46, 56, 6.5);
    ctx.fillStyle = '#1f704d';
    ctx.fillRect(x + 4, floorY - 48, 50, 3);
    const stockColors = ['#d9323e', '#249460', '#d9323e'];
    for (let i = 0; i < 3; i++) {
      const sx = x + 12 + i * 14;
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(sx, floorY - 39.5, 6.5, 3);
      ctx.fillStyle = stockColors[i];
      ctx.fillRect(sx + 1, floorY - 36.5, 5, 7.5);
      ctx.fillRect(sx + 3, floorY - 31, 4.5, 3);
    }
    ctx.fillStyle = '#160b0c';
    ctx.beginPath();
    ctx.roundRect(x + 13, floorY - 29, 32, 29, [9, 9, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#4a2312';
    ctx.fillRect(x + 18, floorY - 6, 22, 4.5);

    const f1 = Math.sin(this.time * 11) * 1.8;
    const f2 = Math.cos(this.time * 14.5) * 1.6;
    ctx.fillStyle = '#ff591c';
    ctx.beginPath();
    ctx.moveTo(x + 18, floorY - 5);
    ctx.quadraticCurveTo(x + 29, floorY - 26 + f1, x + 40, floorY - 5);
    ctx.fill();
    ctx.fillStyle = '#ffae2b';
    ctx.beginPath();
    ctx.moveTo(x + 22, floorY - 5);
    ctx.quadraticCurveTo(x + 29, floorY - 20 + f2, x + 36, floorY - 5);
    ctx.fill();
    ctx.fillStyle = '#fff399';
    ctx.beginPath();
    ctx.moveTo(x + 25, floorY - 5);
    ctx.quadraticCurveTo(x + 29, floorY - 14 + f1 * 0.5, x + 33, floorY - 5);
    ctx.fill();

    // Cozy wingback armchair right-sized for our Elf!
    ctx.fillStyle = '#731826';
    ctx.beginPath();
    ctx.roundRect(x - 18, floorY - 25, 18, 25, [5, 5, 0, 0]);
    ctx.fill();
    ctx.fillStyle = '#a82638';
    ctx.fillRect(x - 16, floorY - 22, 14, 14);
    ctx.fillStyle = '#ffd966';
    ctx.fillRect(x - 16, floorY - 8, 14, 2);

    if (lighting) {
      lighting.addLight({
        x: x + 29,
        y: floorY - 15,
        radius: 125,
        color: '#ff9e42',
        intensity: 0.96,
        flicker: 4.5,
      });
    }
  }

  private drawIndoorTree(ctx: CanvasRenderingContext2D, cx: number, floorY: number, lighting?: LightingEngine): void {
    ctx.fillStyle = '#472514';
    ctx.fillRect(cx - 4, floorY - 12, 8, 12);
    for (let t = 0; t < 4; t++) {
      const ty = floorY - 11 - t * 14;
      const tw = 40 - t * 7.5;
      ctx.fillStyle = '#114d36';
      ctx.beginPath();
      ctx.moveTo(cx, ty - 20);
      ctx.lineTo(cx - tw / 2, ty);
      ctx.lineTo(cx + tw / 2, ty);
      ctx.fill();
      ctx.fillStyle = '#1d7552';
      ctx.beginPath();
      ctx.moveTo(cx, ty - 20);
      ctx.lineTo(cx - tw * 0.1, ty - 1);
      ctx.lineTo(cx + tw / 2 - 2, ty - 1);
      ctx.fill();
    }
    const cols = ['#ff5c6c', '#ffe078', '#7ce6ff'];
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = cols[i % 3];
      ctx.globalAlpha = 0.72 + 0.28 * Math.sin(this.time * 4 + i);
      ctx.beginPath();
      ctx.arc(cx - 9 + (i % 3) * 8.5, floorY - 18 - Math.floor(i / 2) * 10, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    const atlas = getSpriteAtlas();
    ctx.drawImage(atlas.gifts.star, cx - 5.5, floorY - 72, 11, 11);
    if (lighting) {
      lighting.addLight({ x: cx, y: floorY - 40, radius: 58, color: '#ffe07d', intensity: 0.58, flicker: 2.3 });
    }
  }

  private drawDiningTable(ctx: CanvasRenderingContext2D, x: number, floorY: number, lighting?: LightingEngine): void {
    ctx.fillStyle = '#572d18';
    ctx.fillRect(x, floorY - 17, 46, 3.5);
    ctx.fillRect(x + 4, floorY - 13.5, 3, 13.5);
    ctx.fillRect(x + 39, floorY - 13.5, 3, 13.5);
    ctx.fillStyle = '#fff5e6';
    ctx.fillRect(x + 6, floorY - 18, 34, 2);
    ctx.fillStyle = '#c46c31';
    ctx.fillRect(x + 11, floorY - 22, 11, 4.5);
    ctx.fillStyle = '#d93a45';
    ctx.fillRect(x + 29, floorY - 21, 6, 3.5);
    ctx.fillStyle = '#fff5d6';
    ctx.fillRect(x + 23.5, floorY - 24.5, 2.2, 6.5);
    ctx.fillStyle = '#ffe57a';
    ctx.beginPath();
    ctx.arc(x + 24.6, floorY - 26, 1.8, 0, Math.PI * 2);
    ctx.fill();
    if (lighting) {
      lighting.addLight({ x: x + 24.6, y: floorY - 26, radius: 34, color: '#ffcf6b', intensity: 0.45, flicker: 5.2 });
    }
  }

  private drawSantasDesk(ctx: CanvasRenderingContext2D, x: number, floorY: number, lighting?: LightingEngine): void {
    ctx.fillStyle = '#4f2715';
    ctx.fillRect(x, floorY - 21, 46, 21);
    ctx.fillStyle = '#824425';
    ctx.fillRect(x - 2, floorY - 23, 50, 4);
    ctx.fillStyle = '#fff3cf';
    ctx.fillRect(x + 6, floorY - 26, 15, 3);
    ctx.fillStyle = '#b88224';
    ctx.fillRect(x + 34, floorY - 28, 2.5, 6);
    ctx.fillStyle = '#248554';
    ctx.beginPath();
    ctx.roundRect(x + 30, floorY - 32, 10, 4.5, 2);
    ctx.fill();
    ctx.fillStyle = '#fff0a6';
    ctx.fillRect(x + 32, floorY - 28, 6, 1.5);
    if (lighting) {
      lighting.addLight({ x: x + 35, y: floorY - 27, radius: 52, color: '#ffd978', intensity: 0.62 });
    }
  }

  private drawWallMap(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = '#3b1d10';
    ctx.fillRect(x, y, 50, 34);
    ctx.fillStyle = '#ebd7ad';
    ctx.fillRect(x + 2.5, y + 2.5, 45, 29);
    ctx.fillStyle = '#92bfa0';
    ctx.fillRect(x + 6, y + 7, 15, 10);
    ctx.fillRect(x + 26, y + 13, 17, 12);
    ctx.strokeStyle = '#c9323e';
    ctx.lineWidth = 1;
    ctx.setLineDash([2, 2]);
    ctx.beginPath();
    ctx.moveTo(x + 9, y + 11);
    ctx.quadraticCurveTo(x + 24, y + 8, x + 39, y + 21);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  private drawBookshelf(ctx: CanvasRenderingContext2D, x: number, floorY: number): void {
    ctx.fillStyle = '#361b10';
    ctx.fillRect(x, floorY - 46, 30, 46);
    ctx.fillStyle = '#63351d';
    ctx.fillRect(x + 2, floorY - 44, 26, 42);
    const colors = ['#c9323e', '#248554', '#3b73b8', '#d9a441', '#7d449e'];
    for (let row = 0; row < 3; row++) {
      const ry = floorY - 40 + row * 13;
      ctx.fillStyle = '#361b10';
      ctx.fillRect(x + 2, ry + 8, 26, 2);
      for (let b = 0; b < 5; b++) {
        ctx.fillStyle = colors[(row * 3 + b) % colors.length];
        ctx.fillRect(x + 4 + b * 4.6, ry + (b % 2), 3.6, 8 - (b % 2));
      }
    }
  }

  private drawDoor(
    ctx: CanvasRenderingContext2D,
    x: number,
    floorY: number,
    isDelivery: boolean,
    lighting?: LightingEngine
  ): void {
    const w = 34;
    const h = 42; // Balanced cabin door height relative to our 30px Elf & 35px Santa!
    ctx.fillStyle = isDelivery ? '#ffd966' : '#2e160d';
    ctx.beginPath();
    ctx.roundRect(x - 2, floorY - h - 2, w + 4, h + 2, [6, 6, 0, 0]);
    ctx.fill();
    ctx.fillStyle = isDelivery ? '#8c1b29' : '#63341d';
    ctx.beginPath();
    ctx.roundRect(x, floorY - h, w, h, [5, 5, 0, 0]);
    ctx.fill();
    ctx.fillStyle = isDelivery ? '#b82839' : '#7d4426';
    ctx.fillRect(x + 3.5, floorY - h + 5, w - 7, h - 8);

    ctx.fillStyle = '#238554';
    ctx.beginPath();
    ctx.arc(x + w / 2, floorY - 25, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isDelivery ? '#b82839' : '#7d4426';
    ctx.beginPath();
    ctx.arc(x + w / 2, floorY - 25, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffd966';
    ctx.fillRect(x + w / 2 - 2, floorY - 30.5, 4, 2);
    ctx.fillStyle = '#ffd966';
    ctx.beginPath();
    ctx.arc(x + w - 6, floorY - 19, 1.5, 0, Math.PI * 2);
    ctx.fill();

    const label = isDelivery ? 'DELIVERY' : 'TOWN';
    ctx.fillStyle = isDelivery ? '#8f1b28' : '#18284a';
    ctx.beginPath();
    ctx.roundRect(x - 4, floorY - h - 13, w + 8, 10, 3);
    ctx.fill();
    ctx.strokeStyle = isDelivery ? '#ffe078' : 'rgba(180,220,255,0.5)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
    drawPixelText(ctx, label, x + w / 2, floorY - h - 8, isDelivery ? '#ffe078' : '#d6eeff', 'center', 5.5);

    if (isDelivery && lighting) {
      lighting.addLight({ x: x + w / 2, y: floorY - h / 2, radius: 58, color: '#ffcf6b', intensity: 0.58 });
    }
  }
}
