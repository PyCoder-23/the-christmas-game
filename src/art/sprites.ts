import { flipCanvasX, makeCanvas } from './pixelCanvas';

export interface ElfSprites {
  idle: HTMLCanvasElement[]; // 4 frames: breathe, blink, breathe, glance
  walk: HTMLCanvasElement[]; // 6 fluid frames
  run: HTMLCanvasElement[]; // 4 dynamic dash frames
  jump: HTMLCanvasElement;
  fall: HTMLCanvasElement;
  land: HTMLCanvasElement;
  celebrate: HTMLCanvasElement;
  hurt: HTMLCanvasElement;
  sit: HTMLCanvasElement;
}

export interface SpriteAtlas {
  elfRight: ElfSprites;
  elfLeft: ElfSprites;
  santa: HTMLCanvasElement[]; // 0: idle, 1: jolly laugh/wave, 2: blink, 3: reading list, 4: stroll step
  santaLeft: HTMLCanvasElement[];
  npcElves: HTMLCanvasElement[][]; // 0:Pip, 1:Holly, 2:Jingle, 3:Chip, 4:Barnaby (0:idle, 1:wave, 2:blink, 3:walkA, 4:walkB)
  npcElvesLeft: HTMLCanvasElement[][];
  carolers: HTMLCanvasElement[][]; // 4 young Christmas band kids/teens (singer, bells, drum, trumpet) x 2 gentle play frames
  reindeer: HTMLCanvasElement[]; // 0:idle, 1:blink/wag, 2:nuzzle, 3:happy prance
  reindeerRudolph: HTMLCanvasElement[];
  flyingSleigh: HTMLCanvasElement[]; // 104x64 ornate pixel-art Christmas sleigh + Santa + gift sack (2 frames)
  flyingReindeer: HTMLCanvasElement[]; // 64x48 4-frame anatomical galloping reindeer in festive harness
  flyingRudolph: HTMLCanvasElement[]; // 64x48 4-frame galloping Rudolph with radiant red nose!
  gifts: {
    small: HTMLCanvasElement[];
    large: HTMLCanvasElement;
    golden: HTMLCanvasElement;
    star: HTMLCanvasElement;
    snowflake: HTMLCanvasElement;
  };
  snowman: HTMLCanvasElement;
  snowball: HTMLCanvasElement;
  fox: HTMLCanvasElement;
  owl: HTMLCanvasElement;
  boy: [HTMLCanvasElement, HTMLCanvasElement];
}

let cachedAtlas: SpriteAtlas | null = null;

/** Helper for crisp modern shaded pixel ellipses/rects on 2x hi-res sprite canvases */
function pxRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function pxCirc(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, color: string): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
}

function pxEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function getSpriteAtlas(): SpriteAtlas {
  if (cachedAtlas) return cachedAtlas;

  // =========================================================================
  // 1. PROTAGONIST CHRISTMAS ELF (40x48 hi-res pixel art -> 20x24 world units)
  // =========================================================================
  interface ElfPoseOpts {
    bob?: number;
    lean?: number;
    blink?: boolean;
    lookOffset?: number;
    stride?: number; // -2..2
    armSwing?: number;
    scarfLift?: number;
    scarfExtend?: number;
    hatBounce?: number;
    armsUp?: boolean;
    squash?: boolean;
    sit?: boolean;
    hurt?: boolean;
  }

  function makeElf(o: ElfPoseOpts): HTMLCanvasElement {
    const c = makeCanvas(40, 48);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const bob = (o.bob ?? 0) + (o.squash ? 2 : 0) + (o.sit ? 5 : 0);
    const lean = o.lean ?? 0;
    const stride = o.stride ?? 0;
    const arm = o.armSwing ?? 0;
    const scarfLift = o.scarfLift ?? 0;
    const scarfExt = o.scarfExtend ?? 0;
    const hatB = o.hatBounce ?? 0;

    // Color palette (rich modern anime pixel shading)
    const OUT = '#1a132b';
    const HAT_D = '#9c1e31';
    const HAT_M = '#d93848';
    const HAT_H = '#f7636e';
    const FUR_S = '#cddcf0';
    const FUR_W = '#f7fbff';
    const SKIN_S = '#e6ad8c';
    const SKIN_M = '#ffd9bd';
    const SKIN_H = '#ffecd9';
    const BLUSH = '#ff8b9c';
    const HAIR_D = '#4f281a';
    const HAIR_M = '#7d442b';
    const HAIR_H = '#a8623d';
    const COAT_D = '#12543a';
    const COAT_M = '#1f8558';
    const COAT_H = '#37b377';
    const GOLD_D = '#b87d1e';
    const GOLD_H = '#ffe175';
    const BOOT_D = '#361c14';
    const BOOT_M = '#633724';
    const BOOT_H = '#8a5136';

    // --- Flowing Scarlet Knit Scarf Tail (behind body) ---
    const sx = 12 + lean;
    const sy = 25 + bob;
    pxRect(ctx, sx - 9 - scarfExt, sy + scarfLift, 11 + scarfExt, 5, OUT);
    pxRect(ctx, sx - 8 - scarfExt, sy + 1 + scarfLift, 9 + scarfExt, 3, HAT_M);
    pxRect(ctx, sx - 6 - scarfExt, sy + 1 + scarfLift, 6 + scarfExt, 1, HAT_H);
    // Gold stripes & tassels at scarf tip
    pxRect(ctx, sx - 7 - scarfExt, sy + 1 + scarfLift, 1, 3, GOLD_H);
    pxRect(ctx, sx - 10 - scarfExt, sy + 1 + scarfLift, 2, 1, GOLD_H);
    pxRect(ctx, sx - 10 - scarfExt, sy + 3 + scarfLift, 2, 1, GOLD_H);

    // --- Back Arm ---
    if (!o.armsUp) {
      const baX = 24 + lean + Math.round(arm * 1.4);
      const baY = 27 + bob - Math.abs(Math.round(arm * 0.4));
      pxRect(ctx, baX, baY, 5, 8, OUT);
      pxRect(ctx, baX + 1, baY + 1, 3, 4, COAT_D);
      pxRect(ctx, baX + 1, baY + 5, 3, 2, HAT_D); // mitten
    }

    // --- Legs & Snow-Dusted Boots ---
    const legY = 38 + bob;
    if (o.sit) {
      // Cozy sitting legs stretched forward
      pxRect(ctx, 21, legY - 2, 12, 6, OUT);
      pxRect(ctx, 22, legY - 1, 4, 4, '#243a4f'); // tights
      pxRect(ctx, 26, legY - 1, 6, 4, BOOT_M);
      pxRect(ctx, 26, legY - 1, 2, 4, FUR_W);
    } else {
      const lFootX = 14 - Math.round(stride * 2.5);
      const rFootX = 21 + Math.round(stride * 2.5);
      const lLift = stride > 0 ? -Math.abs(stride) : 0;
      const rLift = stride < 0 ? -Math.abs(stride) : 0;

      // Left boot
      pxRect(ctx, lFootX, legY + lLift, 6, 7, OUT);
      pxRect(ctx, lFootX + 1, legY + lLift, 4, 2, FUR_S); // fur cuff
      pxRect(ctx, lFootX + 1, legY + 2 + lLift, 4, 4, BOOT_D);
      pxRect(ctx, lFootX + 2, legY + 2 + lLift, 3, 2, BOOT_M);

      // Right boot
      pxRect(ctx, rFootX, legY + rLift, 7, 7, OUT);
      pxRect(ctx, rFootX + 1, legY + rLift, 4, 2, FUR_W);
      pxRect(ctx, rFootX + 1, legY + 2 + rLift, 5, 4, BOOT_M);
      pxRect(ctx, rFootX + 2, legY + 2 + rLift, 3, 2, BOOT_H);
    }

    // --- Emerald Winter Cloak & Coat Body ---
    const bx = 12 + lean;
    const by = 25 + bob;
    // Outer cloak silhouette (flares charmingly at hem)
    pxRect(ctx, bx, by + 1, 16, 13, OUT);
    pxRect(ctx, bx - 1, by + 6, 18, 8, OUT);
    // Cloak fill & layered shading
    pxRect(ctx, bx + 1, by + 2, 14, 11, COAT_M);
    pxRect(ctx, bx, by + 7, 16, 6, COAT_M);
    pxRect(ctx, bx + 1, by + 3, 4, 9, COAT_D); // left shadow fold
    pxRect(ctx, bx + 9, by + 2, 5, 9, COAT_H); // warm front highlight
    // Fluffy white fur hem along bottom of coat
    pxRect(ctx, bx, by + 11, 16, 3, FUR_W);
    pxRect(ctx, bx, by + 13, 16, 1, FUR_S);
    // Leather belt + gleaming gold buckle
    pxRect(ctx, bx + 1, by + 7, 14, 2, BOOT_D);
    pxRect(ctx, bx + 7, by + 6, 5, 4, GOLD_D);
    pxRect(ctx, bx + 8, by + 7, 3, 2, GOLD_H);
    // Tiny warm lantern clasp on hip!
    pxRect(ctx, bx + 12, by + 8, 2, 3, GOLD_H);

    // --- Cozy Wrapped Scarf Collar ---
    pxRect(ctx, bx + 1, by - 1, 14, 5, OUT);
    pxRect(ctx, bx + 2, by, 12, 3, HAT_M);
    pxRect(ctx, bx + 4, by, 8, 1, HAT_H);
    pxRect(ctx, bx + 10, by + 1, 3, 2, HAT_D);

    // --- Expressive Anime Head ---
    const hx = 12 + lean;
    const hy = 11 + bob;
    // Head outline & soft rounded face
    pxRect(ctx, hx, hy + 1, 17, 13, OUT);
    pxRect(ctx, hx + 1, hy, 15, 15, OUT);
    // Skin base + warm shadow under bangs
    pxRect(ctx, hx + 2, hy + 2, 13, 12, SKIN_M);
    pxRect(ctx, hx + 2, hy + 2, 3, 11, SKIN_S);
    pxRect(ctx, hx + 6, hy + 4, 8, 8, SKIN_H);

    // Cute Pointy Elf Ear sticking out!
    pxRect(ctx, hx - 2, hy + 6, 4, 4, OUT);
    pxRect(ctx, hx - 1, hy + 7, 3, 2, SKIN_M);
    pxRect(ctx, hx, hy + 8, 1, 1, BLUSH);

    // Chestnut Anime Hair Bangs & Side Locks
    pxRect(ctx, hx + 1, hy + 1, 15, 4, HAIR_D);
    pxRect(ctx, hx + 2, hy + 1, 13, 3, HAIR_M);
    pxRect(ctx, hx + 5, hy + 1, 7, 2, HAIR_H); // specular hair sheen
    // Side locks framing face
    pxRect(ctx, hx + 1, hy + 4, 3, 8, HAIR_D);
    pxRect(ctx, hx + 2, hy + 4, 2, 6, HAIR_M);
    pxRect(ctx, hx + 14, hy + 4, 2, 5, HAIR_D);
    // Cute bangs dipping over forehead
    pxRect(ctx, hx + 5, hy + 4, 3, 2, HAIR_M);
    pxRect(ctx, hx + 10, hy + 4, 2, 2, HAIR_M);

    // Expressive Large Anime Eyes!
    const look = o.lookOffset ?? 0;
    if (o.hurt) {
      // > < hurt eyes
      pxRect(ctx, hx + 6, hy + 7, 3, 1, OUT);
      pxRect(ctx, hx + 7, hy + 8, 2, 1, OUT);
      pxRect(ctx, hx + 11, hy + 7, 3, 1, OUT);
      pxRect(ctx, hx + 11, hy + 8, 2, 1, OUT);
    } else if (o.blink) {
      // Gentle happy curved closed eyes
      pxRect(ctx, hx + 6, hy + 8, 3, 1, OUT);
      pxRect(ctx, hx + 11, hy + 8, 3, 1, OUT);
    } else {
      // Left eye (depth)
      pxRect(ctx, hx + 6 + look, hy + 6, 3, 4, '#1b284d');
      pxRect(ctx, hx + 7 + look, hy + 8, 2, 2, '#3d6cb8');
      pxRect(ctx, hx + 6 + look, hy + 6, 1, 2, '#ffffff'); // anime catchlight!
      // Right eye (front)
      pxRect(ctx, hx + 11 + look, hy + 6, 3, 4, '#1b284d');
      pxRect(ctx, hx + 12 + look, hy + 8, 2, 2, '#3d6cb8');
      pxRect(ctx, hx + 11 + look, hy + 6, 1, 2, '#ffffff');
    }
    // Rosy winter cheeks & tiny warm smile
    pxRect(ctx, hx + 4, hy + 10, 3, 2, BLUSH);
    pxRect(ctx, hx + 13, hy + 10, 2, 2, BLUSH);
    pxRect(ctx, hx + 9, hy + 11, 2, 1, '#b8685c');

    // --- Iconic Cozy Slouchy Santa-Elf Hat with Fluffy Pom-Pom ---
    const hatY = hy - 8 + hatB;
    // Curved hat crown draping left
    pxRect(ctx, hx - 2, hatY + 5, 20, 6, OUT);
    pxRect(ctx, hx + 1, hatY + 2, 14, 5, OUT);
    pxRect(ctx, hx + 4, hatY, 8, 4, OUT);
    pxRect(ctx, hx - 5, hatY + 7, 7, 5, OUT); // drooping tip

    pxRect(ctx, hx - 1, hatY + 6, 18, 4, HAT_M);
    pxRect(ctx, hx + 2, hatY + 3, 12, 4, HAT_M);
    pxRect(ctx, hx + 5, hatY + 1, 6, 3, HAT_H);
    pxRect(ctx, hx + 9, hatY + 3, 5, 4, HAT_H); // warm lit front fold
    pxRect(ctx, hx - 4, hatY + 8, 6, 3, HAT_D); // shaded tip

    // Fluffy White Fur Brim
    pxRect(ctx, hx - 1, hy - 1, 19, 4, OUT);
    pxRect(ctx, hx, hy, 17, 3, FUR_W);
    pxRect(ctx, hx, hy + 2, 17, 1, FUR_S);
    // Tiny holly leaf & berry pin on hat brim!
    pxRect(ctx, hx + 13, hy, 3, 2, COAT_H);
    pxRect(ctx, hx + 14, hy + 1, 2, 1, HAT_H);

    // Bobbing Fluffy Pom-Pom on Hat Tip
    const px = hx - 6;
    const py = hatY + 8 + Math.round(hatB * 0.5);
    pxCirc(ctx, px, py, 3.6, OUT);
    pxCirc(ctx, px, py, 2.6, FUR_W);
    pxRect(ctx, px - 1, py + 1, 2, 1, FUR_S);

    // --- Front Arm (and mittens!) ---
    if (o.armsUp) {
      // Celebratory / jumping arms raised!
      pxRect(ctx, bx - 3, by - 4, 5, 8, OUT);
      pxRect(ctx, bx - 2, by - 3, 3, 5, COAT_M);
      pxRect(ctx, bx - 2, by - 4, 3, 2, HAT_H);
      pxRect(ctx, bx + 14, by - 4, 5, 8, OUT);
      pxRect(ctx, bx + 15, by - 3, 3, 5, COAT_H);
      pxRect(ctx, bx + 15, by - 4, 3, 2, HAT_H);
    } else {
      const faX = bx + 2 - Math.round(arm * 1.4);
      const faY = by + 2 + Math.abs(Math.round(arm * 0.3));
      pxRect(ctx, faX, faY, 5, 9, OUT);
      pxRect(ctx, faX + 1, faY + 1, 3, 5, COAT_H);
      pxRect(ctx, faX + 1, faY + 5, 3, 1, FUR_W); // fur cuff
      pxRect(ctx, faX + 1, faY + 6, 3, 2, HAT_H); // red mitten
    }

    return c;
  }

  const elfRight: ElfSprites = {
    idle: [
      makeElf({ bob: 0, hatBounce: 0 }),
      makeElf({ bob: 1, hatBounce: 1 }),
      makeElf({ bob: 0, blink: true, hatBounce: 0 }),
      makeElf({ bob: 1, lookOffset: 1, hatBounce: 0 }),
    ],
    walk: [
      makeElf({ stride: 1, armSwing: 1, bob: 0, scarfExtend: 2, hatBounce: 0 }),
      makeElf({ stride: 2, armSwing: 2, bob: -1, scarfExtend: 3, scarfLift: -1, hatBounce: -1 }),
      makeElf({ stride: 1, armSwing: 1, bob: 0, scarfExtend: 2, hatBounce: 0 }),
      makeElf({ stride: -1, armSwing: -1, bob: 0, scarfExtend: 2, hatBounce: 1 }),
      makeElf({ stride: -2, armSwing: -2, bob: -1, scarfExtend: 3, scarfLift: -1, hatBounce: 0 }),
      makeElf({ stride: -1, armSwing: -1, bob: 0, scarfExtend: 2, hatBounce: 0 }),
    ],
    run: [
      makeElf({ lean: 2, stride: 2, armSwing: 2, bob: -1, scarfExtend: 6, scarfLift: -2, hatBounce: -1 }),
      makeElf({ lean: 2, stride: 0, armSwing: 0, bob: 1, scarfExtend: 5, scarfLift: -1, hatBounce: 1 }),
      makeElf({ lean: 2, stride: -2, armSwing: -2, bob: -1, scarfExtend: 6, scarfLift: -2, hatBounce: -1 }),
      makeElf({ lean: 2, stride: 0, armSwing: 0, bob: 1, scarfExtend: 5, scarfLift: -1, hatBounce: 1 }),
    ],
    jump: makeElf({ lean: 1, stride: 1, armsUp: true, bob: -1, scarfExtend: 3, scarfLift: 2, hatBounce: 1 }),
    fall: makeElf({ stride: -1, armsUp: true, bob: 0, scarfExtend: 4, scarfLift: -3, hatBounce: -2 }),
    land: makeElf({ squash: true, armSwing: 1, scarfExtend: 1, hatBounce: 2 }),
    celebrate: makeElf({ bob: -2, armsUp: true, hatBounce: -1 }),
    hurt: makeElf({ hurt: true, armsUp: true, scarfLift: -2 }),
    sit: makeElf({ sit: true, blink: false }),
  };

  const flipSet = (arr: HTMLCanvasElement[]) => arr.map(flipCanvasX);
  const elfLeft: ElfSprites = {
    idle: flipSet(elfRight.idle),
    walk: flipSet(elfRight.walk),
    run: flipSet(elfRight.run),
    jump: flipCanvasX(elfRight.jump),
    fall: flipCanvasX(elfRight.fall),
    land: flipCanvasX(elfRight.land),
    celebrate: flipCanvasX(elfRight.celebrate),
    hurt: flipCanvasX(elfRight.hurt),
    sit: flipCanvasX(elfRight.sit),
  };

  // =========================================================================
  // 2. LORE-ACCURATE JOLLY SANTA CLAUS (60x64 hi-res -> 34x36 world units)
  //    Round belly, lush fur mantle, silver sideburns blending naturally into a
  //    billowy cloud beard, cherry nose, gold spectacles & drooping velvet cap!
  //    Frames: 0=idle, 1=Ho-Ho-Ho belly laugh & wave, 2=blink, 3=checking list, 4=stroll
  // =========================================================================
  function makeSanta(frame: number): HTMLCanvasElement {
    const c = makeCanvas(60, 64);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const laughing = frame === 1;
    const blinking = frame === 2;
    const reading = frame === 3;
    const walking = frame === 4;

    // Keep boots planted naturally — zero robotic vertical jumping on wave/idle!
    const b = walking ? -0.5 : 0;
    const bellyLift = laughing ? -0.6 : 0;
    const OUT = '#1c101b';
    const COAT_D = '#821422';
    const COAT_M = '#c92636';
    const COAT_H = '#eb4452';
    const FUR_W = '#ffffff';
    const FUR_M = '#eef5fc';
    const FUR_S = '#c2d8f0';

    // --- 1. Sturdy Polished Black Leather Snow Boots ---
    const lFootX = walking ? 19 : 21;
    const rFootX = walking ? 38 : 37;
    const lFootY = walking ? 57.5 : 58.5;
    const rFootY = walking ? 58.5 : 58.5;
    // Outlines
    pxEllipse(ctx, lFootX, lFootY, 6.2, 4.4, OUT);
    pxEllipse(ctx, rFootX, rFootY, 6.4, 4.4, OUT);
    // Boot leather + warm gleam + soles
    pxEllipse(ctx, lFootX, lFootY - 0.3, 5, 3.3, '#261a22');
    pxEllipse(ctx, rFootX, rFootY - 0.3, 5.2, 3.3, '#2e2029');
    pxRect(ctx, lFootX - 3, lFootY - 2, 3, 1.5, '#594754');
    pxRect(ctx, rFootX - 2, rFootY - 2, 3.5, 1.5, '#665260');
    pxRect(ctx, lFootX - 4, lFootY + 2, 8, 1.5, '#120b12');
    pxRect(ctx, rFootX - 4, rFootY + 2, 9, 1.5, '#120b12');

    // --- 2. Drooping Santa Hat Tail & Big Fluffy Pom-Pom (behind left shoulder!) ---
    const pomY = 22 + b + (laughing ? -1.5 : 0);
    pxEllipse(ctx, 14, 15 + b, 6.5, 5.5, OUT);
    pxEllipse(ctx, 12, 19 + b, 4.8, 5, OUT);
    pxEllipse(ctx, 14.5, 15 + b, 5.2, 4.2, COAT_D);
    pxEllipse(ctx, 12.5, 19 + b, 3.6, 3.8, COAT_M);
    pxCirc(ctx, 10.5, pomY, 5.2, OUT);
    pxCirc(ctx, 10.5, pomY, 4.1, FUR_M);
    pxCirc(ctx, 9.6, pomY - 0.8, 2.5, FUR_W);
    pxCirc(ctx, 11.4, pomY + 1.4, 1.8, FUR_S);

    // --- 3. Back Arm (left side — resting happily on his jolly hip/belt!) ---
    const laY = 36 + b;
    pxEllipse(ctx, 12.5, laY + 3, 5.4, 7.6, OUT);
    pxEllipse(ctx, 12.8, laY + 2.5, 4.2, 6.2, COAT_D);
    pxEllipse(ctx, 13.8, laY + 1.5, 2.5, 4.4, COAT_M);
    // Plush fur cuff & cozy mitten
    pxEllipse(ctx, 13, laY + 8.5, 4.4, 2.6, OUT);
    pxEllipse(ctx, 13, laY + 8.5, 3.4, 1.8, FUR_M);
    pxCirc(ctx, 14.5, laY + 10.5, 3.2, OUT);
    pxCirc(ctx, 14.5, laY + 10.5, 2.3, '#226b49'); // festive evergreen mitten!

    // --- 4. Iconic Round Rotund Jolly Belly & Velvet Winter Coat ---
    const bodyCy = 41.5 + b + bellyLift * 0.5;
    // Outer silhouette — genuinely round, warm, Santa-shaped!
    pxEllipse(ctx, 29.5, bodyCy, 18.8, 15.6, OUT);
    // Rich crimson velvet fill
    pxEllipse(ctx, 29.5, bodyCy, 17.5, 14.4, COAT_M);
    // Warm left shadow for roundness
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(29.5, bodyCy, 17.5, 14.4, 0, 0, Math.PI * 2);
    ctx.clip();
    pxEllipse(ctx, 17, bodyCy + 1, 9.5, 14.5, COAT_D);
    // Firelit right-belly glow
    pxEllipse(ctx, 35, bodyCy - 1, 10.5, 11, COAT_H);
    // Center plush white fur coat placket running down the front
    pxRect(ctx, 26.5, 29 + b, 6, 25, FUR_M);
    pxRect(ctx, 28, 29 + b, 3, 25, FUR_W);
    pxRect(ctx, 26.5, 29 + b, 1.2, 25, FUR_S);

    // Wide Curved Black Leather Belt hugging the round belly!
    pxRect(ctx, 10, 41.5 + b + bellyLift, 39, 5.5, OUT);
    pxRect(ctx, 11, 42.3 + b + bellyLift, 37, 3.8, '#26181c');
    pxRect(ctx, 11, 42.3 + b + bellyLift, 37, 1.2, '#47333b');
    ctx.restore();

    // Ornate Gleaming Gold Belt Buckle (centered proudly on his belly!)
    const buckY = 40.5 + b + bellyLift;
    pxRect(ctx, 24.5, buckY, 10.5, 7.5, OUT);
    pxRect(ctx, 25.5, buckY + 1, 8.5, 5.5, '#c4831b');
    pxRect(ctx, 26, buckY + 1, 7.5, 2.2, '#ffe885');
    pxRect(ctx, 26, buckY + 1, 2, 5, '#ffe885');
    pxRect(ctx, 27.8, buckY + 2.5, 4, 2.5, '#26181c');
    pxRect(ctx, 26, buckY + 1, 1.5, 1.5, '#ffffff'); // glint!
    // Tiny brass belt rivets
    pxRect(ctx, 20, buckY + 3.2, 1.6, 1.6, '#e6b84c');
    pxRect(ctx, 38, buckY + 3.2, 1.6, 1.6, '#e6b84c');

    // Fluffy Scalloped Snow-White Fur Coat Hem along bottom of coat
    const hemY = 53.5 + b;
    for (let sx = 14.5; sx <= 44.5; sx += 5) {
      pxCirc(ctx, sx, hemY, 4.1, OUT);
    }
    for (let sx = 14.5; sx <= 44.5; sx += 5) {
      pxCirc(ctx, sx, hemY - 0.3, 3.1, FUR_M);
      pxCirc(ctx, sx, hemY + 0.9, 2.2, FUR_S);
      pxCirc(ctx, sx - 0.5, hemY - 1.1, 1.8, FUR_W);
    }

    // --- 5. Broad Plush White Fur Shoulder Mantle / Capelet ---
    const mantleY = 29.5 + b;
    pxEllipse(ctx, 29.5, mantleY, 17.2, 5.8, OUT);
    pxEllipse(ctx, 29.5, mantleY - 0.3, 16, 4.6, FUR_M);
    pxEllipse(ctx, 29.5, mantleY + 1.5, 14.5, 2.8, FUR_S);
    pxEllipse(ctx, 30.5, mantleY - 1.3, 12.5, 2.5, FUR_W);

    // --- 6. Front Arm (Right side: waving Ho-Ho-Ho! or holding Golden Nice List Scroll!) ---
    if (laughing) {
      // Hearty welcoming wave lifted high!
      pxEllipse(ctx, 46, 30 + b, 5.2, 7.2, OUT);
      pxEllipse(ctx, 45.8, 30 + b, 4, 6, COAT_H);
      pxEllipse(ctx, 47.5, 24.5 + b, 4.2, 2.8, OUT);
      pxEllipse(ctx, 47.5, 24.5 + b, 3.2, 1.9, FUR_W);
      pxCirc(ctx, 48.5, 21 + b, 3.6, OUT);
      pxCirc(ctx, 48.5, 21 + b, 2.6, '#267d54'); // waving green mitten!
      pxCirc(ctx, 46.2, 21.5 + b, 1.4, '#36a36e');
    } else {
      const armShiftY = reading ? -2.2 : 0;
      pxEllipse(ctx, 45.5, 36.5 + b + armShiftY, 5.2, 7.2, OUT);
      pxEllipse(ctx, 45.2, 36.2 + b + armShiftY, 4, 6, COAT_H);
      pxEllipse(ctx, 46.5, 42 + b + armShiftY, 4.2, 2.5, OUT);
      pxEllipse(ctx, 46.5, 42 + b + armShiftY, 3.2, 1.7, FUR_W);
      pxCirc(ctx, 47.5, 43.8 + b + armShiftY, 3.1, OUT);
      pxCirc(ctx, 47.5, 43.8 + b + armShiftY, 2.2, '#267d54');

      // Glowing Unrolled Golden "Nice List" Parchment Scroll in hand!
      const scrX = reading ? 43.5 : 46.5;
      const scrY = (reading ? 31 : 33.5) + b;
      pxRect(ctx, scrX - 1, scrY - 1, 9.5, 11.5, OUT);
      pxRect(ctx, scrX, scrY, 7.5, 9.5, '#fff0c4');
      pxRect(ctx, scrX, scrY, 7.5, 2, '#f2d085'); // top curl
      pxRect(ctx, scrX, scrY + 7.5, 7.5, 2, '#e6bd6c'); // bottom curl
      // Tiny ink script lines + red wax seal dot
      pxRect(ctx, scrX + 1.5, scrY + 3, 4.5, 1, '#9e6b3b');
      pxRect(ctx, scrX + 1.5, scrY + 5, 3.5, 1, '#9e6b3b');
      pxCirc(ctx, scrX + 5.8, scrY + 6.4, 1.2, '#d93240');
    }

    // --- 7. Warm Grandpa Head, Fluffy Silver Hair & Sideburns ---
    const headY = 19.5 + b + (reading ? 0.6 : 0);
    // Rounded head outline & warm cozy skin
    pxEllipse(ctx, 29.5, headY, 11.8, 10.2, OUT);
    pxEllipse(ctx, 29.5, headY, 10.6, 9, '#ffcfb0');
    pxEllipse(ctx, 31, headY - 1, 8.2, 7, '#ffdec4'); // warm firelit highlight

    // Natural Fluffy Snow-White Silver Hair & Bushy Sideburns connecting seamlessly to beard!
    pxCirc(ctx, 19.2, headY - 1.5, 4.2, OUT);
    pxCirc(ctx, 39.8, headY - 1.5, 4.2, OUT);
    pxCirc(ctx, 19.6, headY - 1.2, 3.2, FUR_M);
    pxCirc(ctx, 39.4, headY - 1.2, 3.2, FUR_M);
    pxCirc(ctx, 19.5, headY + 2.4, 3.2, FUR_S);
    pxCirc(ctx, 39.5, headY + 2.4, 3.2, FUR_S);

    // Plump Rosy Winter Cheeks
    pxEllipse(ctx, 22.8, headY + 1.6, 3.2, 2.2, '#ff8799');
    pxEllipse(ctx, 36.2, headY + 1.6, 3.2, 2.2, '#ff8799');
    pxEllipse(ctx, 22.5, headY + 1.1, 1.4, 0.9, '#ffb5c0');
    pxEllipse(ctx, 35.9, headY + 1.1, 1.4, 0.9, '#ffb5c0');

    // Bushy Snow-White Grandpa Eyebrows
    const browLift = laughing ? -1.2 : reading ? 0.6 : 0;
    pxEllipse(ctx, 25, headY - 4 + browLift, 3.1, 1.5, '#d4e4f5');
    pxEllipse(ctx, 34, headY - 4 + browLift, 3.1, 1.5, '#d4e4f5');
    pxEllipse(ctx, 25, headY - 4.4 + browLift, 2.7, 1.2, FUR_W);
    pxEllipse(ctx, 34, headY - 4.4 + browLift, 2.7, 1.2, FUR_W);

    // Twinkling Warm Grandpa Eyes (laughing crescents, blink, or sparkly eyes!)
    if (laughing) {
      // Joyful crinkled "^ ^" laughing eyes!
      ctx.strokeStyle = '#24182e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(25, headY - 0.6, 2.3, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(34, headY - 0.6, 2.3, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (blinking) {
      pxRect(ctx, 23, headY - 1.5, 4, 1.4, '#24182e');
      pxRect(ctx, 32, headY - 1.5, 4, 1.4, '#24182e');
    } else {
      const lookX = reading ? 1 : 0;
      pxCirc(ctx, 25 + lookX, headY - 1.4, 1.8, '#1a233d');
      pxCirc(ctx, 34 + lookX, headY - 1.4, 1.8, '#1a233d');
      pxRect(ctx, 24 + lookX, headY - 2.3, 1.2, 1.2, '#ffffff');
      pxRect(ctx, 33 + lookX, headY - 2.3, 1.2, 1.2, '#ffffff');
    }

    // Delicate Gold-Rimmed Half-Moon Spectacles resting over his cheeks!
    ctx.fillStyle = 'rgba(205, 240, 255, 0.28)';
    ctx.beginPath();
    ctx.ellipse(25, headY - 0.5, 3.1, 2.3, 0, 0, Math.PI * 2);
    ctx.ellipse(34, headY - 0.5, 3.1, 2.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f5ca56';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(25, headY - 0.5, 3.1, 2.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(34, headY - 0.5, 3.1, 2.3, 0, 0, Math.PI * 2);
    ctx.stroke();
    pxRect(ctx, 28, headY - 1, 3, 1.2, '#f5ca56');

    // --- 8. HUGE, BILLOWY, LUSH MULTI-TIERED SNOW-WHITE SANTA BEARD ---
    const bdY = headY + 5;
    // Soft sculpted cloud outline connecting right up into sideburns!
    pxCirc(ctx, 20.5, bdY + 1, 5.2, OUT);
    pxCirc(ctx, 38.5, bdY + 1, 5.2, OUT);
    pxCirc(ctx, 24, bdY + 7.5, 6.2, OUT);
    pxCirc(ctx, 35, bdY + 7.5, 6.2, OUT);
    pxCirc(ctx, 29.5, bdY + 10.5, 7.2, OUT);
    pxEllipse(ctx, 29.5, bdY + 4, 13.5, 7.5, OUT);

    // Cool blue-silver lower beard shading (gives true 3D volume!)
    pxCirc(ctx, 24, bdY + 7.4, 5.1, FUR_S);
    pxCirc(ctx, 35, bdY + 7.4, 5.1, FUR_S);
    pxCirc(ctx, 29.5, bdY + 10.1, 6.1, FUR_S);
    pxCirc(ctx, 20.8, bdY + 1, 4.2, FUR_S);
    pxCirc(ctx, 38.2, bdY + 1, 4.2, FUR_S);

    // Plush snow-white mid-beard cloud curls
    pxEllipse(ctx, 29.5, bdY + 3.8, 12.2, 6.6, FUR_M);
    pxCirc(ctx, 21.2, bdY + 0.5, 3.8, FUR_M);
    pxCirc(ctx, 37.8, bdY + 0.5, 3.8, FUR_M);
    pxCirc(ctx, 25, bdY + 6.5, 4.6, FUR_M);
    pxCirc(ctx, 34, bdY + 6.5, 4.6, FUR_M);
    pxCirc(ctx, 29.5, bdY + 8.8, 5.1, FUR_M);

    // Bright pure-white sunlit beard highlights
    pxCirc(ctx, 29.5, bdY + 5.8, 4.2, FUR_W);
    pxCirc(ctx, 24.5, bdY + 3.5, 3.2, FUR_W);
    pxCirc(ctx, 34.5, bdY + 3.5, 3.2, FUR_W);
    pxCirc(ctx, 29.5, bdY + 1.5, 4.5, FUR_W);

    // Jolly Laughing Mouth peeking warmly beneath the mustache!
    if (laughing) {
      pxEllipse(ctx, 29.5, headY + 6.2, 3.2, 2.3, '#8f2432');
      pxEllipse(ctx, 29.5, headY + 7.2, 2.1, 1.1, '#e86878');
    } else {
      pxEllipse(ctx, 29.5, headY + 5.6, 2.4, 1.2, '#c95d68');
    }

    // Big Sculpted Curly Walrus/Handlebar Snow-White Mustache!
    pxEllipse(ctx, 25.2, headY + 4.0, 5.2, 2.7, FUR_S);
    pxEllipse(ctx, 33.8, headY + 4.0, 5.2, 2.7, FUR_S);
    pxEllipse(ctx, 25.4, headY + 3.4, 4.8, 2.4, FUR_W);
    pxEllipse(ctx, 33.6, headY + 3.4, 4.8, 2.4, FUR_W);
    pxCirc(ctx, 20.6, headY + 3.6, 1.9, FUR_W);
    pxCirc(ctx, 38.4, headY + 3.6, 1.9, FUR_W);

    // Iconic Round Glossy Cherry-Red Santa Nose!
    pxEllipse(ctx, 29.5, headY + 1.6, 3.4, 2.6, '#b83546');
    pxEllipse(ctx, 29.5, headY + 1.3, 2.9, 2.2, '#f05668');
    pxEllipse(ctx, 28.6, headY + 0.6, 1.2, 0.8, '#ffd4dc');

    // --- 9. Iconic Tall Velvet Santa Hat with Plush Scalloped Fur Band ---
    const hatY = headY - 7.5;
    // Velvet crown curving gracefully to the left tail
    pxEllipse(ctx, 28.5, hatY - 2, 13.5, 7.6, OUT);
    pxEllipse(ctx, 28.5, hatY - 2, 12.2, 6.4, COAT_M);
    pxEllipse(ctx, 23, hatY - 2.2, 7.5, 5.4, COAT_D);
    pxEllipse(ctx, 32, hatY - 3, 7.2, 4.4, COAT_H);

    // Plush Scalloped Snow-White Fur Hat Brim hugging his forehead
    for (let hx = 17.5; hx <= 41.5; hx += 4.8) {
      pxCirc(ctx, hx, hatY + 2.2, 3.8, OUT);
    }
    for (let hx = 17.5; hx <= 41.5; hx += 4.8) {
      pxCirc(ctx, hx, hatY + 2.0, 2.9, FUR_M);
      pxCirc(ctx, hx, hatY + 3.0, 2.0, FUR_S);
      pxCirc(ctx, hx - 0.4, hatY + 1.1, 1.8, FUR_W);
    }

    return c;
  }

  // =========================================================================
  // 3. FIVE EXPRESSIVE VILLAGE HELPER ELVES (36x44 -> 18x22 world units)
  //    5 Frames each: 0=calm idle, 1=friendly hand-up wave, 2=blink, 3=walkA, 4=walkB
  //    0: Pip (Toymaker), 1: Holly (Decorator), 2: Jingle (Stablekeeper),
  //    3: Chip (Snowball Champ), 4: Barnaby (Left-of-Lodge Bystander)
  // =========================================================================
  function makeUniqueNpcElf(which: 0 | 1 | 2 | 3 | 4): HTMLCanvasElement[] {
    const build = (frame: number) => {
      const c = makeCanvas(36, 44);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;

      const waving = frame === 1;
      const blinking = frame === 2;
      const walkA = frame === 3;
      const walkB = frame === 4;

      // Grounded, natural posture — no robotic up-and-down bouncing!
      const b = walkA || walkB ? -0.5 : 0;
      const stride = walkA ? 2.2 : walkB ? -2.2 : 0;
      const OUT = '#1a132b';

      const coat =
        which === 0 ? '#d94148' : which === 1 ? '#269462' : which === 2 ? '#7b4bb8' : which === 3 ? '#2e8bc0' : '#4a6b5d';
      const coatD =
        which === 0 ? '#91202c' : which === 1 ? '#155c3d' : which === 2 ? '#4d2b7a' : which === 3 ? '#1b5a85' : '#2d473c';
      const coatH =
        which === 0 ? '#f25c64' : which === 1 ? '#38bd80' : which === 2 ? '#9d6ee0' : which === 3 ? '#4fb0e8' : '#658f7c';
      const hat =
        which === 0 ? '#269462' : which === 1 ? '#d94148' : which === 2 ? '#3b7fc4' : which === 3 ? '#f29f4b' : '#8f2d38';
      const hair =
        which === 0 ? '#9c5a2c' : which === 1 ? '#e3b354' : which === 2 ? '#3c2b47' : which === 3 ? '#5e3a24' : '#7a6f68';

      // --- Animated Boots with Genuine Walking Stride! ---
      const lBootX = 11 + stride;
      const rBootX = 20 - stride;
      const lLift = walkA ? -1.2 : 0;
      const rLift = walkB ? -1.2 : 0;
      pxRect(ctx, lBootX, 36 + lLift, 5, 6, OUT);
      pxRect(ctx, rBootX, 36 + rLift, 5, 6, OUT);
      pxRect(ctx, lBootX + 1, 37 + lLift, 3, 4, '#593320');
      pxRect(ctx, rBootX + 1, 37 + rLift, 3, 4, '#73442b');

      // --- Rounded Cozy Winter Coat & Fur Hem ---
      pxEllipse(ctx, 18, 30 + b, 8.8, 7.6, OUT);
      pxEllipse(ctx, 18, 30 + b, 7.6, 6.5, coat);
      pxEllipse(ctx, 14.5, 30 + b, 3.6, 5.5, coatD);
      pxEllipse(ctx, 21, 29.5 + b, 3.6, 5, coatH);
      // Plush fur trim along coat bottom
      pxRect(ctx, 10, 33.5 + b, 16, 3, '#eef6ff');
      pxRect(ctx, 10, 35.5 + b, 16, 1, '#bfd6f0');

      // --- Character-Unique Outfit & Animated Signature Prop! ---
      const propLift = waving ? -3 : walkA ? -1 : 0;
      if (which === 0) {
        // Pip the Toymaker: warm leather craftsman apron + animated wooden toy hammer!
        pxRect(ctx, 13, 25 + b, 10, 9, '#a66538');
        pxRect(ctx, 15, 28 + b, 6, 4, '#7d4622');
        pxRect(ctx, 14, 24 + b, 2, 2, '#ffd966'); // brass apron buckle
        pxRect(ctx, 20, 24 + b, 2, 2, '#ffd966');
        // Swinging hammer
        pxRect(ctx, 27, 23 + b + propLift, 2, 9, '#8c5332');
        pxRect(ctx, 25, 21 + b + propLift, 6, 3.5, '#d4e2f2');
        pxRect(ctx, 25, 21 + b + propLift, 6, 1, '#ffffff');
      } else if (which === 1) {
        // Holly the Decorator: cozy knitted cream shawl + bobbing glossy glass ornament!
        pxEllipse(ctx, 18, 25 + b, 7.5, 2.5, '#ffe8a3');
        pxRect(ctx, 20, 25 + b, 3, 6, '#ffe8a3'); // flowing scarf tail
        pxRect(ctx, 28, 24 + b + propLift, 1, 3, '#ffd966'); // ornament hook
        pxCirc(ctx, 28.5, 29.5 + b + propLift, 3.6, OUT);
        pxCirc(ctx, 28.5, 29.5 + b + propLift, 2.7, '#eb3d4c');
        pxRect(ctx, 27.3, 28 + b + propLift, 1.3, 1.3, '#ffffff');
      } else if (which === 2) {
        // Jingle the Stablekeeper: crimson scarf + gently swaying warm brass barn lantern!
        pxEllipse(ctx, 18, 25 + b, 7.5, 2.4, '#e04850');
        const sway = walkA ? 1.2 : walkB ? -1.2 : 0;
        pxRect(ctx, 25.5 + sway, 26 + b + propLift, 6, 8, OUT);
        pxRect(ctx, 26.5 + sway, 27 + b + propLift, 4, 6, '#ffe37a');
        pxRect(ctx, 27.8 + sway, 28 + b + propLift, 1.6, 3.2, '#ffffff');
        pxRect(ctx, 26 + sway, 25 + b + propLift, 5, 1.5, '#b87d1e');
      } else if (which === 3) {
        // Chip the Snowball Champ: white puffy scarf + tossing/catching a crisp snowball!
        pxEllipse(ctx, 18, 25 + b, 7.5, 2.5, '#f5faff');
        const tossY = waving ? -4 : 0;
        pxCirc(ctx, 28.5, 27.5 + b + tossY, 4.1, OUT);
        pxCirc(ctx, 28.5, 27.5 + b + tossY, 3.1, '#cfeaff');
        pxCirc(ctx, 27.8, 26.8 + b + tossY, 2.1, '#ffffff');
      } else {
        // Barnaby (Left-of-Lodge Elf): cozy mustard knit scarf + steaming warm cocoa mug!
        pxEllipse(ctx, 18, 25 + b, 7.5, 2.5, '#e6b84c');
        pxRect(ctx, 14, 25 + b, 3, 6, '#e6b84c');
        pxRect(ctx, 26, 26 + b + propLift * 0.4, 6, 6, OUT);
        pxRect(ctx, 27, 27 + b + propLift * 0.4, 4, 4, '#fff4de');
        pxRect(ctx, 27.5, 27.5 + b + propLift * 0.4, 3, 1.5, '#6e3a22');
      }

      // --- Expressive Rounded Anime Head & Lively Face ---
      pxEllipse(ctx, 18, 17 + b, 8.2, 7.2, OUT);
      pxEllipse(ctx, 18, 17 + b, 7.1, 6.1, '#ffdec2');
      // Soft hair bangs framing forehead
      pxEllipse(ctx, 18, 12.6 + b, 7, 2.8, hair);
      pxRect(ctx, 11.5, 12 + b, 2.2, 5, hair);
      // Cute pointed elf ear peeking out!
      pxEllipse(ctx, 9.8, 16.8 + b, 2.2, 1.5, OUT);
      pxEllipse(ctx, 10.1, 16.8 + b, 1.6, 1.1, '#ffdec2');

      // Expressive Eyes (blink / happy crinkle / sparkly anime eyes!)
      if (blinking) {
        pxRect(ctx, 14, 16.8 + b, 3, 1.2, '#1a2545');
        pxRect(ctx, 20, 16.8 + b, 3, 1.2, '#1a2545');
      } else if (waving) {
        ctx.strokeStyle = '#1a2545';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(15.5, 17.4 + b, 1.7, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(21.5, 17.4 + b, 1.7, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
      } else {
        pxRect(ctx, 14, 15 + b, 3, 4, '#1a2545');
        pxRect(ctx, 20, 15 + b, 3, 4, '#1a2545');
        pxRect(ctx, 15, 17 + b, 2, 2, '#3d6cb8');
        pxRect(ctx, 21, 17 + b, 2, 2, '#3d6cb8');
        pxRect(ctx, 14, 15 + b, 1, 2, '#ffffff');
        pxRect(ctx, 20, 15 + b, 1, 2, '#ffffff');
      }
      // Rosy winter cheeks & lively smile
      pxRect(ctx, 12, 19 + b, 2.5, 1.8, '#ff8e9e');
      pxRect(ctx, 22, 19 + b, 2.5, 1.8, '#ff8e9e');
      if (waving) {
        pxEllipse(ctx, 18.2, 20.4 + b, 1.8, 1.3, '#c9535c'); // excited open grin!
      } else {
        pxRect(ctx, 17, 20 + b, 2.4, 1.1, '#c46c60');
      }

      // --- Unique Headgear per Elf ---
      if (which === 0) {
        // Pip: green toymaker cap + golden brass goggles!
        pxEllipse(ctx, 18, 9.5 + b, 8.6, 4.2, OUT);
        pxEllipse(ctx, 18, 9.5 + b, 7.5, 3.2, hat);
        pxRect(ctx, 11.5, 8.8 + b, 5.5, 4.2, '#ffd966');
        pxRect(ctx, 19, 8.8 + b, 5.5, 4.2, '#ffd966');
        pxRect(ctx, 12.5, 9.8 + b, 3.5, 2.2, '#8be9ff');
        pxRect(ctx, 20, 9.8 + b, 3.5, 2.2, '#8be9ff');
      } else if (which === 1) {
        // Holly: festive crimson winter beret with holly leaf & berries!
        pxEllipse(ctx, 18, 9 + b, 9.6, 4.4, OUT);
        pxEllipse(ctx, 18, 8.8 + b, 8.4, 3.4, hat);
        pxRect(ctx, 10, 10.6 + b, 16, 2.2, '#f5faff');
        pxCirc(ctx, 24, 9 + b, 2.2, '#37b377');
        pxCirc(ctx, 25, 9.6 + b, 1.3, '#ff5964');
      } else if (which === 2) {
        // Jingle: sapphire knitted bobble hat + plush snowy earmuffs!
        pxEllipse(ctx, 18, 9 + b, 8.2, 4.2, OUT);
        pxEllipse(ctx, 18, 9 + b, 7.1, 3.2, hat);
        pxCirc(ctx, 18, 4.6 + b, 2.8, '#f5faff');
        pxCirc(ctx, 9.5, 16.5 + b, 3.1, '#f5faff');
        pxCirc(ctx, 26.5, 16.5 + b, 3.1, '#f5faff');
      } else if (which === 3) {
        // Chip: cozy orange winter trapper beanie with fluffy earflaps!
        pxEllipse(ctx, 18, 9 + b, 8.6, 4.2, OUT);
        pxEllipse(ctx, 18, 9 + b, 7.5, 3.2, hat);
        pxRect(ctx, 9, 11 + b, 3.2, 5.5, '#f5faff');
        pxRect(ctx, 23.8, 11 + b, 3.2, 5.5, '#f5faff');
        pxCirc(ctx, 18, 4.5 + b, 3, '#ffffff');
      } else {
        // Barnaby: burgundy winter flat-beanie + oversized fluffy earmuffs (because of the singers!)
        pxEllipse(ctx, 18, 9.5 + b, 8.4, 3.8, OUT);
        pxEllipse(ctx, 18, 9.5 + b, 7.2, 2.8, hat);
        pxCirc(ctx, 9.2, 16.5 + b, 3.5, OUT);
        pxCirc(ctx, 26.8, 16.5 + b, 3.5, OUT);
        pxCirc(ctx, 9.2, 16.5 + b, 2.6, '#ffe082');
        pxCirc(ctx, 26.8, 16.5 + b, 2.6, '#ffe082');
      }

      // Cozy waving front hand (raised occasionally & naturally!)
      if (waving) {
        pxCirc(ctx, 10, 20 + b, 2.8, OUT);
        pxCirc(ctx, 10, 20 + b, 1.9, hat);
      }

      return c;
    };
    return [build(0), build(1), build(2), build(3), build(4)];
  }

  // =========================================================================
  // 3B. YOUNG CHRISTMAS CAROLER BAND (4 kids/teens: 34x40 -> 17x20 world units)
  //     0: Carol Singer (red songbook), 1: Handbell Player (golden bells),
  //     2: Little Drummer (festive parade snare drum), 3: Brass Trumpeter!
  // =========================================================================
  function makeCarolerKid(role: 0 | 1 | 2 | 3): HTMLCanvasElement[] {
    const build = (frame: number) => {
      const c = makeCanvas(34, 40);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      const play = frame === 1;
      const OUT = '#1a132b';

      const coats = ['#c92a38', '#248c5d', '#2f6bb8', '#8d46ad'];
      const hats = ['#1d754a', '#d93644', '#e8a838', '#d93644'];
      const scarves = ['#ffe48f', '#f5faff', '#ff6b78', '#8ce8ff'];
      const hairs = ['#5c3622', '#d9a44a', '#2c2238', '#8c4b27'];

      // Winter boots (planted neatly on snowy square!)
      pxRect(ctx, 10, 33, 5, 5, OUT);
      pxRect(ctx, 19, 33, 5, 5, OUT);
      pxRect(ctx, 11, 34, 3, 3, '#452818');
      pxRect(ctx, 20, 34, 3, 3, '#452818');

      // Youthful winter coat & cozy scarf
      pxEllipse(ctx, 17, 27, 7.6, 6.8, OUT);
      pxEllipse(ctx, 17, 27, 6.5, 5.7, coats[role]);
      pxRect(ctx, 10, 31, 14, 2.5, '#f2f9ff');
      pxEllipse(ctx, 17, 22, 6.8, 2.2, scarves[role]);

      // Expressive young kid/teen head & singing face
      pxEllipse(ctx, 17, 15, 7.4, 6.5, OUT);
      pxEllipse(ctx, 17, 15, 6.4, 5.5, '#ffdec2');
      pxEllipse(ctx, 17, 11, 6.2, 2.5, hairs[role]);
      // Bright eyes & rosy cold-weather cheeks
      pxRect(ctx, 13.5, 13.5, 2.2, 3.2, '#1a2545');
      pxRect(ctx, 19, 13.5, 2.2, 3.2, '#1a2545');
      pxRect(ctx, 13.5, 13.5, 1, 1.3, '#ffffff');
      pxRect(ctx, 19, 13.5, 1, 1.3, '#ffffff');
      pxRect(ctx, 11.5, 16.8, 2.2, 1.5, '#ff8e9e');
      pxRect(ctx, 21, 16.8, 2.2, 1.5, '#ff8e9e');
      // Open joyful singing mouth on singer/bell-player!
      if (role === 0 || (role === 1 && play)) {
        pxEllipse(ctx, 17.2, 18.2, play ? 1.8 : 1.2, play ? 1.6 : 1, '#a83442');
      } else {
        pxRect(ctx, 16, 17.8, 2.4, 1, '#b85f56');
      }

      // Cute knitted winter beanie with fluffy pom-pom
      pxEllipse(ctx, 17, 8.2, 7.6, 3.6, OUT);
      pxEllipse(ctx, 17, 8.2, 6.5, 2.7, hats[role]);
      pxRect(ctx, 10.5, 9.6, 13, 2, '#f5faff');
      pxCirc(ctx, 17, 4.2, 2.6, '#ffffff');

      // Instrument / Caroler Prop!
      if (role === 0) {
        // Open crimson & gold Christmas songbook!
        const sy = play ? 23 : 24;
        pxRect(ctx, 12, sy, 10, 7, OUT);
        pxRect(ctx, 13, sy + 1, 4, 5, '#fff8e3');
        pxRect(ctx, 17.5, sy + 1, 3.5, 5, '#fff8e3');
        pxRect(ctx, 12, sy + 6, 10, 1.5, '#c92a38');
      } else if (role === 1) {
        // Pair of gleaming golden handbells ringing!
        const lift = play ? -3 : 0;
        pxCirc(ctx, 9, 24 + lift, 3.2, OUT);
        pxCirc(ctx, 9, 24 + lift, 2.3, '#ffe078');
        pxCirc(ctx, 25, 23 - lift, 3.2, OUT);
        pxCirc(ctx, 25, 23 - lift, 2.3, '#ffe078');
      } else if (role === 2) {
        // Festive crimson & gold Christmas parade snare drum + drumsticks!
        pxRect(ctx, 11, 24, 12, 8, OUT);
        pxRect(ctx, 12, 25, 10, 6, '#d9323e');
        pxRect(ctx, 12, 24.5, 10, 2, '#fff5d9'); // drum head
        pxRect(ctx, 12, 29.5, 10, 1.5, '#ffd966');
        // Alternating drumsticks!
        ctx.strokeStyle = '#f2d085';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(9, play ? 21 : 23.5);
        ctx.lineTo(15, play ? 25 : 24);
        ctx.moveTo(25, play ? 23.5 : 21);
        ctx.lineTo(19, play ? 24 : 25);
        ctx.stroke();
      } else {
        // Gleaming brass holiday trumpet held up proudly!
        const ty = play ? 17.5 : 18.5;
        pxRect(ctx, 19, ty, 9, 2.4, '#e6b84c');
        pxRect(ctx, 27, ty - 1.8, 3.2, 6, '#ffe585');
        pxRect(ctx, 22, ty - 1.2, 3, 1.2, '#fff4bf');
      }

      return c;
    };
    return [build(0), build(1)];
  }

  // =========================================================================
  // 4. EXPRESSIVE 4-FRAME REINDEER (56x48 -> 28x24 world units)
  //    0=idle, 1=blink + tail wag, 2=gentle head nuzzle, 3=happy prance!
  // =========================================================================
  function makeReindeer(rudolph: boolean): HTMLCanvasElement[] {
    const build = (frame: number) => {
      const c = makeCanvas(56, 48);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      const blink = frame === 1;
      const nuzzle = frame === 2;
      const prance = frame === 3;
      const b = blink ? 0.6 : prance ? -1.4 : 0;
      const headDip = nuzzle ? 2 : prance ? -1.2 : 0;
      const OUT = '#1c121a';

      // Branching Sculpted Antlers
      pxRect(ctx, 34, 4 + b + headDip, 2, 10, '#c29c68');
      pxRect(ctx, 30, 6 + b + headDip, 5, 2, '#e0be8d');
      pxRect(ctx, 36, 7 + b + headDip, 4, 2, '#e0be8d');
      pxRect(ctx, 41, 4 + b + headDip, 2, 10, '#e0be8d');
      pxRect(ctx, 42, 6 + b + headDip, 5, 2, '#f0d5a8');

      // Legs & Hooves (front hoof lifts joyfully on prance!)
      pxRect(ctx, 13, 33, 5, 13, OUT);
      pxRect(ctx, 14, 34, 3, 9, '#7a4528');
      pxRect(ctx, 14, 43, 3, 2, '#291a16');

      const frontHoofLift = prance ? -3.5 : 0;
      pxRect(ctx, 34, 33 + frontHoofLift, 5, 13 + frontHoofLift * 0.2, OUT);
      pxRect(ctx, 35, 34 + frontHoofLift, 3, 9, '#965936');
      pxRect(ctx, 35, 43 + frontHoofLift, 3, 2, '#291a16');

      // Rounded Body & Fluffy Cream Belly + Wagging Tail
      pxEllipse(ctx, 25.5, 28 + b, 16.5, 8.4, OUT);
      pxEllipse(ctx, 25.5, 28 + b, 15.2, 7.2, '#9e5d38');
      pxEllipse(ctx, 25.5, 24.5 + b, 13.5, 3, '#bd784d');
      pxEllipse(ctx, 25, 32 + b, 12, 3.2, '#e8c8a5');
      // Cute wagging tail
      const tailY = blink || prance ? -2 : 0;
      pxEllipse(ctx, 8.5, 23 + b + tailY, 3.2, 2.2, '#f5ece1');

      // Neck & Festive Crimson Bell Collar
      pxRect(ctx, 32, 13 + b + headDip * 0.5, 11, 14, OUT);
      pxRect(ctx, 33, 14 + b + headDip * 0.5, 9, 12, '#9e5d38');
      pxRect(ctx, 32, 22 + b, 11, 5, '#d9323e');
      pxCirc(ctx, 41, 27 + b, 2.6, '#ffd966');

      // Head & Soft Muzzle
      pxEllipse(ctx, 41, 16 + b + headDip, 9.2, 6.4, OUT);
      pxEllipse(ctx, 41, 16 + b + headDip, 8, 5.2, '#ad6840');
      pxEllipse(ctx, 45.5, 17.8 + b + headDip, 4.4, 3.2, '#ebcda8');
      // Expressive ear twitch!
      pxEllipse(ctx, 33, 12 + b + headDip - (nuzzle ? 1 : 0), 2.8, 1.8, '#80482a');
      // Expressive eye
      if (blink) {
        pxRect(ctx, 38, 14.8 + b + headDip, 3.2, 1.3, '#192038');
      } else {
        pxCirc(ctx, 39.5, 14.8 + b + headDip, 1.8, '#192038');
        pxRect(ctx, 38.6, 13.8 + b + headDip, 1, 1, '#ffffff');
      }
      // Nose (Rudolph radiant crimson!)
      if (rudolph) {
        pxCirc(ctx, 49.5, 16.5 + b + headDip, 3.1, '#ff334b');
        pxRect(ctx, 48.2, 15.2 + b + headDip, 1.2, 1.2, '#fff0f3');
      } else {
        pxCirc(ctx, 49.5, 16.5 + b + headDip, 2.2, '#2b1815');
      }

      return c;
    };
    return [build(0), build(1), build(2), build(3)];
  }

  // =========================================================================
  // 5. GLOSSY SATIN COLLECTIBLES (2x High-Detail!)
  // =========================================================================
  function makeGiftSprite(w: number, h: number, box: string, dark: string, light: string, ribbon: string): HTMLCanvasElement {
    const c = makeCanvas(w, h);
    const ctx = c.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;
    const OUT = '#1a1226';
    const bw = w - 6;
    const bh = h - 8;
    const x0 = 3;
    const y0 = 6;

    // Satin ribbon bow loops on top
    pxCirc(ctx, w / 2 - 4, 4, 3.2, OUT);
    pxCirc(ctx, w / 2 + 4, 4, 3.2, OUT);
    pxCirc(ctx, w / 2 - 4, 4, 2.2, ribbon);
    pxCirc(ctx, w / 2 + 4, 4, 2.2, ribbon);
    pxRect(ctx, w / 2 - 2, 3, 4, 3, '#ffffff');

    // Box body with crisp bevel & specular corner
    pxRect(ctx, x0, y0, bw, bh, OUT);
    pxRect(ctx, x0 + 1, y0 + 1, bw - 2, bh - 2, box);
    pxRect(ctx, x0 + 1, y0 + 1, bw - 2, 3, light); // lid lip
    pxRect(ctx, x0 + bw - 4, y0 + 2, 3, bh - 3, dark); // shaded side
    pxRect(ctx, x0 + 2, y0 + 2, 2, 2, '#ffffff'); // glossy sheen

    // Crossed satin ribbon
    pxRect(ctx, w / 2 - 2, y0 + 1, 4, bh - 2, ribbon);
    pxRect(ctx, x0 + 1, y0 + Math.floor(bh * 0.48), bw - 2, 3, ribbon);
    pxRect(ctx, w / 2 - 1, y0 + 1, 1, bh - 2, 'rgba(255,255,255,0.45)');

    return c;
  }

  function makeStarSprite(): HTMLCanvasElement {
    const c = makeCanvas(32, 32);
    const ctx = c.getContext('2d')!;
    const cx = 16;
    const cy = 16;
    ctx.fillStyle = '#5c3308';
    const drawStar = (rOut: number, rIn: number, col: string) => {
      ctx.fillStyle = col;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (Math.PI / 5) * i - Math.PI / 2;
        const r = i % 2 === 0 ? rOut : rIn;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };
    drawStar(13.5, 6.2, '#4a260a');
    drawStar(12, 5.2, '#f5b832');
    drawStar(9.5, 4.2, '#ffe578');
    drawStar(5.5, 2.5, '#fffbe6');
    return c;
  }

  function makeSnowflakeSprite(): HTMLCanvasElement {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    ctx.translate(12, 12);
    ctx.strokeStyle = '#7ce6ff';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -9);
      ctx.moveTo(0, -5);
      ctx.lineTo(-3, -7);
      ctx.moveTo(0, -5);
      ctx.lineTo(3, -7);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
    return c;
  }

  // =========================================================================
  // 6. PROPS, CRITTERS & LITTLE BOY (2x High-Detail!)
  // =========================================================================
  function makeSnowman(): HTMLCanvasElement {
    const c = makeCanvas(36, 40);
    const ctx = c.getContext('2d')!;
    // Bottom & mid & head snowballs with cool winter shading
    pxCirc(ctx, 18, 30, 10, '#1d2b45');
    pxCirc(ctx, 18, 30, 8.8, '#e8f5ff');
    pxCirc(ctx, 16, 28, 6.5, '#ffffff');
    pxCirc(ctx, 18, 19, 7.5, '#1d2b45');
    pxCirc(ctx, 18, 19, 6.3, '#e8f5ff');
    pxCirc(ctx, 16.5, 17.5, 4.5, '#ffffff');
    // Cozy red knit scarf
    pxRect(ctx, 11, 22, 14, 3, '#d93848');
    pxRect(ctx, 21, 23, 3, 6, '#b82534');
    // Coal buttons & eyes & carrot nose
    pxRect(ctx, 17, 27, 2, 2, '#1d273d');
    pxRect(ctx, 17, 32, 2, 2, '#1d273d');
    pxRect(ctx, 15, 17, 2, 2, '#1d273d');
    pxRect(ctx, 20, 17, 2, 2, '#1d273d');
    pxRect(ctx, 18, 19, 6, 2, '#ff8533');
    // Dapper top hat with red ribbon
    pxRect(ctx, 10, 11, 16, 3, '#1f2638');
    pxRect(ctx, 13, 4, 10, 8, '#2b334a');
    pxRect(ctx, 13, 10, 10, 2, '#d93848');
    return c;
  }

  function makeSnowball(): HTMLCanvasElement {
    const c = makeCanvas(24, 24);
    const ctx = c.getContext('2d')!;
    pxCirc(ctx, 12, 12, 10, '#2a4673');
    pxCirc(ctx, 12, 12, 8.5, '#c4e0f7');
    pxCirc(ctx, 10.5, 10, 6.5, '#f5faff');
    pxCirc(ctx, 9, 8.5, 2.5, '#ffffff');
    return c;
  }

  function makeFox(): HTMLCanvasElement {
    const c = makeCanvas(32, 20);
    const ctx = c.getContext('2d')!;
    // Fluffy white-tipped tail
    pxRect(ctx, 19, 10, 11, 6, '#e87938');
    pxRect(ctx, 26, 10, 4, 5, '#ffffff');
    // Body & head
    pxRect(ctx, 8, 10, 13, 8, '#d9692b');
    pxRect(ctx, 10, 14, 9, 4, '#fff4eb');
    pxRect(ctx, 3, 6, 10, 8, '#eb7f3d');
    pxRect(ctx, 4, 3, 3, 4, '#eb7f3d');
    pxRect(ctx, 9, 3, 3, 4, '#eb7f3d');
    pxRect(ctx, 2, 10, 5, 3, '#ffffff');
    pxRect(ctx, 5, 8, 2, 2, '#1b1d30');
    pxRect(ctx, 9, 17, 2, 3, '#2d1c19');
    pxRect(ctx, 17, 17, 2, 3, '#2d1c19');
    return c;
  }

  function makeOwl(): HTMLCanvasElement {
    const c = makeCanvas(22, 20);
    const ctx = c.getContext('2d')!;
    pxCirc(ctx, 11, 11, 7.5, '#253352');
    pxCirc(ctx, 11, 11, 6.5, '#f2f7ff');
    pxRect(ctx, 7, 12, 8, 4, '#c7daed');
    pxCirc(ctx, 8.5, 8.5, 2.2, '#ffd966');
    pxCirc(ctx, 13.5, 8.5, 2.2, '#ffd966');
    pxRect(ctx, 8, 8, 1, 1, '#182038');
    pxRect(ctx, 13, 8, 1, 1, '#182038');
    pxRect(ctx, 10, 10, 2, 2, '#e8963a');
    return c;
  }

  function makeBoy(excited: boolean): HTMLCanvasElement {
    const c = makeCanvas(28, 32);
    const ctx = c.getContext('2d')!;
    const OUT = '#1a1426';
    // Slippers
    pxRect(ctx, 9, 27, 4, 3, '#e04850');
    pxRect(ctx, 15, 27, 4, 3, '#e04850');
    // Starry blue pajamas
    pxRect(ctx, 8, 16, 12, 12, OUT);
    pxRect(ctx, 9, 17, 10, 10, '#3a70c7');
    pxRect(ctx, 11, 19, 2, 2, '#ffe175'); // tiny pajama stars!
    pxRect(ctx, 15, 22, 2, 2, '#ffe175');
    // Arms
    if (excited) {
      pxRect(ctx, 4, 12, 4, 7, '#3a70c7');
      pxRect(ctx, 20, 12, 4, 7, '#3a70c7');
      pxRect(ctx, 4, 11, 4, 2, '#ffdec2');
      pxRect(ctx, 20, 11, 4, 2, '#ffdec2');
    } else {
      pxRect(ctx, 6, 18, 3, 6, '#3a70c7');
      pxRect(ctx, 19, 18, 3, 6, '#3a70c7');
    }
    // Head & joyful anime eyes
    pxRect(ctx, 7, 4, 14, 13, OUT);
    pxRect(ctx, 8, 5, 12, 11, '#ffdec2');
    pxRect(ctx, 8, 5, 12, 4, '#5e3622');
    pxRect(ctx, 10, 10, 2, 3, '#1a2545');
    pxRect(ctx, 16, 10, 2, 3, '#1a2545');
    pxRect(ctx, 10, 10, 1, 1, '#ffffff');
    pxRect(ctx, 16, 10, 1, 1, '#ffffff');
    pxRect(ctx, 9, 13, 2, 1, '#ff92a1');
    pxRect(ctx, 17, 13, 2, 1, '#ff92a1');
    return c;
  }

  // =========================================================================
  // 7. PIXEL-ART ORNATE FLYING CHRISTMAS SLEIGH (104x64 -> 52x32 world units)
  //    Curved golden runners, crimson Victorian scrollwork hull, glowing brass
  //    prow lantern, overflowing present sack & jolly waving Santa Claus!
  // =========================================================================
  function makeFlyingSleigh(): HTMLCanvasElement[] {
    const build = (frame: number) => {
      const c = makeCanvas(104, 64);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      const OUT = '#1a0e1b';
      const GOLD_D = '#a86e14';
      const GOLD_M = '#f2c14e';
      const GOLD_H = '#fff3b0';
      const RED_D = '#751120';
      const RED_M = '#c72436';
      const RED_H = '#ed4756';
      const wave = frame === 1 ? -2 : 0;

      // Helper for crisp outlined curved pixel strokes
      const drawStroke = (
        pts: () => void,
        outerW: number,
        midW: number,
        colOut: string,
        colMid: string
      ) => {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = colOut;
        ctx.lineWidth = outerW;
        ctx.beginPath();
        pts();
        ctx.stroke();
        ctx.strokeStyle = colMid;
        ctx.lineWidth = midW;
        ctx.beginPath();
        pts();
        ctx.stroke();
      };

      // --- 1. Back / Far Golden Runner (subtle depth offset) ---
      drawStroke(
        () => {
          ctx.moveTo(12, 54);
          ctx.lineTo(80, 54);
          ctx.quadraticCurveTo(96, 54, 96, 40);
          ctx.quadraticCurveTo(95, 34, 88, 36);
        },
        4.5,
        2.2,
        OUT,
        GOLD_D
      );

      // --- 2. Overflowing Velvet Toy Sack & Wrapped Christmas Presents in Rear! ---
      // Plush burlap/crimson toy sack behind Santa
      pxEllipse(ctx, 29, 25, 14, 12, OUT);
      pxEllipse(ctx, 29, 25, 12.6, 10.6, '#9c6334');
      pxEllipse(ctx, 25, 26, 7.5, 9, '#734420');
      pxEllipse(ctx, 32, 23, 7, 7, '#bd824d');
      // Golden rope tie near top of sack
      pxRect(ctx, 20, 17, 16, 2.5, GOLD_M);
      // Colorful wrapped gifts & candy cane peeking joyfully out the top of the sack!
      // Evergreen gift with gold ribbon
      pxRect(ctx, 18, 9, 11, 10, OUT);
      pxRect(ctx, 19, 10, 9, 8, '#1f8a58');
      pxRect(ctx, 22.5, 10, 2, 8, GOLD_H);
      pxRect(ctx, 19, 13, 9, 2, GOLD_H);
      // Blue starlight gift with crimson bow
      pxRect(ctx, 29, 7, 11, 11, OUT);
      pxRect(ctx, 30, 8, 9, 9, '#3988cc');
      pxRect(ctx, 33.5, 8, 2, 9, '#ff5964');
      pxRect(ctx, 30, 11.5, 9, 2, '#ff5964');
      // Gold gift peeking on the back
      pxRect(ctx, 12, 14, 9, 9, OUT);
      pxRect(ctx, 13, 15, 7, 7, '#f0be43');
      pxRect(ctx, 15.5, 15, 2, 7, '#d93240');
      // Cute peppermint candy cane sticking out!
      drawStroke(
        () => {
          ctx.moveTo(39, 18);
          ctx.lineTo(42, 9);
          ctx.arc(44.5, 9.5, 2.6, Math.PI, 0, false);
        },
        4,
        2,
        OUT,
        '#ffffff'
      );
      pxRect(ctx, 40, 11, 2, 2, '#e6394c');
      pxRect(ctx, 41, 15, 2, 2, '#e6394c');

      // --- 3. Detailed Lore-Accurate Santa Claus Seated Proudly in the Sleigh! ---
      // Drooping Santa hat tail & bouncing pom-pom streaming back in the wind!
      const pomY = 12 + (frame === 1 ? -1.5 : 0.8);
      pxEllipse(ctx, 46, 11, 5.5, 3.6, OUT);
      pxEllipse(ctx, 46, 11, 4.3, 2.5, RED_D);
      pxCirc(ctx, 41, pomY, 3.8, OUT);
      pxCirc(ctx, 41, pomY, 2.8, '#ffffff');

      // Round crimson velvet Santa torso + white fur shoulder mantle
      pxEllipse(ctx, 57, 29, 10, 9, OUT);
      pxEllipse(ctx, 57, 29, 8.8, 7.8, RED_M);
      pxEllipse(ctx, 60, 28, 5, 6, RED_H);
      pxEllipse(ctx, 57, 23, 9.5, 3.5, '#f5faff'); // lush fur capelet!
      // Santa's head, rosy cheeks, cherry nose, gold spectacles & flowing snow-white beard!
      pxEllipse(ctx, 58, 16, 7.5, 6.8, OUT);
      pxEllipse(ctx, 58, 16, 6.4, 5.7, '#ffcfb0');
      pxCirc(ctx, 53, 16, 2.5, '#eef5fc'); // silver hair & sideburns
      pxEllipse(ctx, 61, 17, 2.2, 1.6, '#ff8599'); // rosy cheek
      pxRect(ctx, 60, 13.5, 2, 2, '#1a233d'); // twinkling eye
      pxRect(ctx, 60, 13.5, 1, 1, '#ffffff');
      pxRect(ctx, 59, 15.2, 4, 1, GOLD_M); // gold spectacle rim
      // Flowing layered snow-white Santa beard blowing softly back
      pxEllipse(ctx, 59, 21.5, 7.6, 5.2, OUT);
      pxEllipse(ctx, 59, 21.5, 6.5, 4.2, '#e3effc');
      pxEllipse(ctx, 60, 20.5, 5.2, 3.2, '#ffffff');
      // Cherry red nose & white mustache
      pxCirc(ctx, 64, 16.2, 1.9, '#eb4c5e');
      pxEllipse(ctx, 62.5, 18.2, 3.4, 1.5, '#ffffff');
      // Plush crimson Santa hat & scalloped white fur headband
      pxEllipse(ctx, 56, 9.5, 8.2, 4.6, OUT);
      pxEllipse(ctx, 56, 9.5, 7, 3.6, RED_H);
      pxRect(ctx, 50, 11, 14, 3.2, OUT);
      pxRect(ctx, 51, 11.6, 12, 2.2, '#ffffff');

      // Santa's waving rear arm (Ho ho ho!) + front arm holding golden reins!
      pxEllipse(ctx, 52, 20 + wave, 3.4, 5.5, OUT);
      pxEllipse(ctx, 52, 20 + wave, 2.3, 4.4, RED_H);
      pxCirc(ctx, 51.5, 15 + wave, 2.8, OUT);
      pxCirc(ctx, 51.5, 15 + wave, 1.9, '#247d54'); // waving green mitten!
      // Front arm reaching forward holding the reins
      pxEllipse(ctx, 67, 27, 5.8, 3.2, OUT);
      pxEllipse(ctx, 67, 27, 4.6, 2.2, RED_H);
      pxCirc(ctx, 72, 27.5, 2.6, OUT);
      pxCirc(ctx, 72, 27.5, 1.8, '#247d54');

      // --- 4. Ornate Victorian Crimson & Gold Sleigh Chariot Hull! ---
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(8, 22); // sweeping high curled backrest
      ctx.quadraticCurveTo(5, 34, 14, 44);
      ctx.lineTo(72, 45);
      ctx.quadraticCurveTo(86, 44, 89, 30); // curved front prow
      ctx.quadraticCurveTo(82, 27, 75, 33); // sculpted dip for dashboard
      ctx.lineTo(54, 34); // side rim
      ctx.quadraticCurveTo(44, 34, 39, 25); // rear bench curve
      ctx.quadraticCurveTo(22, 26, 13, 18);
      ctx.quadraticCurveTo(7, 17, 8, 22);
      ctx.closePath();

      // Rich layered lacquer gradient + dark outline
      const hullG = ctx.createLinearGradient(0, 20, 0, 46);
      hullG.addColorStop(0, RED_H);
      hullG.addColorStop(0.55, RED_M);
      hullG.addColorStop(1, RED_D);
      ctx.fillStyle = hullG;
      ctx.fill();
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      // Gleaming gilded antique-gold trim rim & decorative side filigree scrollwork!
      ctx.clip();
      ctx.fillStyle = RED_D;
      ctx.fillRect(10, 40, 78, 6); // underside shadow
      ctx.fillStyle = GOLD_M;
      ctx.fillRect(14, 38, 68, 2.2); // lower gold pinstripe
      // Ornamental gilded scroll medallions along the sleigh side panel!
      ctx.strokeStyle = GOLD_H;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(28, 34, 4.2, 0, Math.PI * 1.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(52, 39, 3.6, Math.PI, Math.PI * 2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(71, 37, 4, 0, Math.PI * 1.5);
      ctx.stroke();
      ctx.restore();

      // Golden upper rail highlight tracing the sleigh curve
      drawStroke(
        () => {
          ctx.moveTo(10, 19);
          ctx.quadraticCurveTo(22, 26, 39, 25);
          ctx.quadraticCurveTo(44, 34, 54, 34);
          ctx.lineTo(75, 33);
          ctx.quadraticCurveTo(82, 27, 88, 30);
        },
        3.2,
        1.5,
        GOLD_D,
        GOLD_H
      );

      // --- 5. Glowing Brass Sleigh Prow Lantern mounted on the front tip! ---
      pxRect(ctx, 85, 22, 7, 9, OUT);
      pxRect(ctx, 86, 23, 5, 7, '#ffe885');
      pxRect(ctx, 87.5, 24, 2, 4.5, '#ffffff');
      pxRect(ctx, 85, 21, 7, 2, GOLD_M);
      pxRect(ctx, 85, 30, 7, 2, GOLD_D);

      // --- 6. Ornate Sweeping Front Golden Runner & Scrollwork Struts! ---
      // Vertical decorative struts joining hull to runner
      for (const stx of [24, 48, 70]) {
        drawStroke(
          () => {
            ctx.moveTo(stx, 44);
            ctx.quadraticCurveTo(stx + 3, 50, stx - 1, 56);
          },
          4,
          1.8,
          OUT,
          GOLD_M
        );
      }
      // Sweeping front runner blade with classic spiral curl!
      drawStroke(
        () => {
          ctx.moveTo(10, 56);
          ctx.lineTo(80, 56);
          ctx.quadraticCurveTo(99, 56, 99, 41);
          ctx.quadraticCurveTo(98, 33, 90, 35);
          ctx.quadraticCurveTo(86, 37, 89, 41);
        },
        5.5,
        2.8,
        OUT,
        GOLD_M
      );
      // Specular white-gold glint on runner
      ctx.strokeStyle = GOLD_H;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(14, 55.2);
      ctx.lineTo(80, 55.2);
      ctx.quadraticCurveTo(97, 55, 98, 42);
      ctx.stroke();

      return c;
    };
    return [build(0), build(1)];
  }

  // =========================================================================
  // 8. PIXEL-ART ANATOMICAL GALLOPING FLYING REINDEER (64x48 -> 32x24 world units)
  //    4 Fluid Gallop Frames: 0=extended leap, 1=gathering tuck, 2=airbound lift, 3=reaching stride
  //    Detailed branching antlers, crimson jingle-bell harness, shaded coat & glowing Rudolph nose!
  // =========================================================================
  function makeFlyingReindeer(rudolph: boolean): HTMLCanvasElement[] {
    const build = (frame: number) => {
      const c = makeCanvas(64, 48);
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingEnabled = false;
      const OUT = '#1c1119';
      const COAT_D = '#6e3a1e';
      const COAT_M = '#a35f38';
      const COAT_H = '#cc8656';
      const CREAM = '#f0d3b0';

      // Organic body pitch & bounce across the 4-frame gallop cycle
      const bodyY = frame === 0 ? 22 : frame === 1 ? 24 : frame === 2 ? 21 : 23;
      const headY = frame === 0 ? 14 : frame === 1 ? 16 : frame === 2 ? 13 : 15;

      // Helper for jointed anatomical pixel legs (hip -> knee -> hoof!)
      const drawLeg = (
        x0: number,
        y0: number,
        x1: number,
        y1: number,
        x2: number,
        y2: number,
        furColor: string
      ) => {
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        // Dark pixel outline
        ctx.strokeStyle = OUT;
        ctx.lineWidth = 5.4;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        // Shaded deer leg fill
        ctx.strokeStyle = furColor;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        // Crisp dark cloven hoof tip
        pxCirc(ctx, x2, y2, 1.9, '#241512');
      };

      // Leg kinematics for all 4 fluid galloping frames
      const poses = [
        // 0: Full majestic mid-air leap (front stretched forward, back stretched behind!)
        {
          bh: [16, bodyY + 4, 8, bodyY + 11, 4, bodyY + 16],
          fh: [18, bodyY + 4, 11, bodyY + 12, 7, bodyY + 17],
          bf: [37, bodyY + 3, 47, bodyY + 5, 53, bodyY + 9],
          ff: [39, bodyY + 3, 49, bodyY + 3, 56, bodyY + 6],
        },
        // 1: Gathering stride (legs swinging smoothly inward!)
        {
          bh: [16, bodyY + 4, 14, bodyY + 12, 10, bodyY + 18],
          fh: [18, bodyY + 4, 17, bodyY + 13, 15, bodyY + 19],
          bf: [37, bodyY + 3, 43, bodyY + 10, 41, bodyY + 16],
          ff: [39, bodyY + 3, 46, bodyY + 10, 47, bodyY + 16],
        },
        // 2: Tucked powerful bound!
        {
          bh: [16, bodyY + 4, 21, bodyY + 11, 20, bodyY + 16],
          fh: [18, bodyY + 4, 24, bodyY + 12, 24, bodyY + 17],
          bf: [37, bodyY + 3, 40, bodyY + 11, 34, bodyY + 15],
          ff: [39, bodyY + 3, 43, bodyY + 10, 38, bodyY + 15],
        },
        // 3: Reaching forward into the next bound!
        {
          bh: [16, bodyY + 4, 11, bodyY + 12, 9, bodyY + 17],
          fh: [18, bodyY + 4, 15, bodyY + 13, 13, bodyY + 18],
          bf: [37, bodyY + 3, 45, bodyY + 8, 50, bodyY + 13],
          ff: [39, bodyY + 3, 48, bodyY + 6, 54, bodyY + 11],
        },
      ];
      const leg = poses[frame];

      // --- 1. Far-side Legs (shaded darker for true depth!) ---
      drawLeg(leg.bh[0], leg.bh[1], leg.bh[2], leg.bh[3], leg.bh[4], leg.bh[5], COAT_D);
      drawLeg(leg.bf[0], leg.bf[1], leg.bf[2], leg.bf[3], leg.bf[4], leg.bf[5], COAT_D);

      // --- 2. Branching Multi-Tine Antlers (drawn crisp above head!) ---
      const ax = 43;
      const ay = headY - 2;
      ctx.lineCap = 'round';
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - 3, ay - 9);
      ctx.moveTo(ax - 2, ay - 5);
      ctx.lineTo(ax - 7, ay - 7);
      ctx.moveTo(ax + 4, ay);
      ctx.lineTo(ax + 6, ay - 10);
      ctx.moveTo(ax + 5, ay - 6);
      ctx.lineTo(ax + 10, ay - 8);
      ctx.moveTo(ax + 5, ay - 4);
      ctx.lineTo(ax + 1, ay - 8);
      ctx.stroke();

      ctx.strokeStyle = '#ebd0a4';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(ax - 3, ay - 9);
      ctx.moveTo(ax - 2, ay - 5);
      ctx.lineTo(ax - 7, ay - 7);
      ctx.moveTo(ax + 4, ay);
      ctx.lineTo(ax + 6, ay - 10);
      ctx.moveTo(ax + 5, ay - 6);
      ctx.lineTo(ax + 10, ay - 8);
      ctx.moveTo(ax + 5, ay - 4);
      ctx.lineTo(ax + 1, ay - 8);
      ctx.stroke();

      // --- 3. Sculpted Muscular Reindeer Body, Fluffy Tail & Arched Neck! ---
      // Flicking snowy white tail
      const tailLift = frame === 0 || frame === 2 ? -2 : 0;
      pxEllipse(ctx, 11.5, bodyY - 2 + tailLift, 4, 2.6, OUT);
      pxEllipse(ctx, 11.5, bodyY - 2 + tailLift, 2.8, 1.7, '#faf5ee');

      // Sculpted torso (slightly tapered waist + strong chest & haunches!)
      pxEllipse(ctx, 28, bodyY + 1, 15.8, 7.6, OUT);
      pxEllipse(ctx, 28, bodyY + 1, 14.5, 6.4, COAT_M);
      // Haunch & chest musculature shading
      pxEllipse(ctx, 19, bodyY + 1, 6.5, 5.8, COAT_M);
      pxEllipse(ctx, 37, bodyY + 0.5, 6.2, 5.8, COAT_M);
      pxEllipse(ctx, 29, bodyY - 2.6, 12.2, 2.6, COAT_H); // moonlit top back!
      pxEllipse(ctx, 28, bodyY + 5.2, 10.5, 2.5, CREAM); // fluffy cream underbelly!

      // Festive Crimson Leather Saddle Strap & Twinkling Golden Jingle Bells!
      ctx.fillStyle = '#c92638';
      ctx.fillRect(24, bodyY - 5, 6, 12);
      ctx.fillStyle = '#ffe078';
      ctx.fillRect(25, bodyY - 4, 4, 1.5);
      pxCirc(ctx, 27, bodyY + 0.5, 1.5, '#ffe885');
      pxCirc(ctx, 27, bodyY + 4.5, 1.5, '#ffe885');

      // Graceful Arched Deer Neck & Fluffy Cream Chest Ruff
      ctx.lineCap = 'round';
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 10.8;
      ctx.beginPath();
      ctx.moveTo(39, bodyY);
      ctx.lineTo(44, headY + 2);
      ctx.stroke();
      ctx.strokeStyle = COAT_M;
      ctx.lineWidth = 8.4;
      ctx.beginPath();
      ctx.moveTo(39, bodyY);
      ctx.lineTo(44, headY + 2);
      ctx.stroke();
      // Fluffy cream chest mane
      pxEllipse(ctx, 42.5, bodyY - 1.5, 3.6, 4.4, CREAM);

      // Festive Crimson Bell Collar around neck!
      ctx.strokeStyle = '#d93240';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(39, bodyY - 3);
      ctx.lineTo(46, bodyY - 1);
      ctx.stroke();
      pxCirc(ctx, 45.5, bodyY + 0.8, 2.1, '#ffe078');
      pxRect(ctx, 44.8, bodyY, 1, 1, '#ffffff');

      // --- 4. Near-side Galloping Legs (in front of torso!) ---
      drawLeg(leg.fh[0], leg.fh[1], leg.fh[2], leg.fh[3], leg.fh[4], leg.fh[5], COAT_M);
      drawLeg(leg.ff[0], leg.ff[1], leg.ff[2], leg.ff[3], leg.ff[4], leg.ff[5], COAT_H);

      // --- 5. Expressive Sculpted Deer Head, Perked Ear & Radiant Nose! ---
      // Alert perked ear
      pxEllipse(ctx, 40.5, headY - 1.5, 3.4, 1.9, OUT);
      pxEllipse(ctx, 40.5, headY - 1.5, 2.4, 1.1, COAT_H);
      // Head cranium & tapered muzzle
      pxEllipse(ctx, 46.5, headY + 1, 6.2, 4.8, OUT);
      pxEllipse(ctx, 52.5, headY + 2.4, 5.2, 3.2, OUT);
      pxEllipse(ctx, 46.5, headY + 1, 5.1, 3.8, COAT_H);
      pxEllipse(ctx, 52.5, headY + 2.4, 4.3, 2.4, CREAM); // soft pale snout!
      pxEllipse(ctx, 49.5, headY + 0.8, 4.2, 2.2, COAT_H); // bridge of snout

      // Bright expressive deer eye with crisp white glint
      pxCirc(ctx, 47.5, headY + 0.5, 1.6, '#171f36');
      pxRect(ctx, 46.8, headY - 0.3, 1, 1, '#ffffff');

      // Crimson Bridle Strap across snout
      ctx.strokeStyle = '#d93240';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(45, headY + 3.5);
      ctx.lineTo(52, headY + 3.5);
      ctx.stroke();
      pxCirc(ctx, 51, headY + 3.8, 1.1, '#ffe078'); // brass rein ring!

      // Nose (Rudolph's iconic luminous glowing crimson nose vs. dark glossy deer nose!)
      if (rudolph) {
        pxCirc(ctx, 57, headY + 1.8, 3.2, '#b8162c');
        pxCirc(ctx, 57, headY + 1.6, 2.5, '#ff334b');
        pxRect(ctx, 55.8, headY + 0.5, 1.3, 1.3, '#fff0f3');
      } else {
        pxCirc(ctx, 56.6, headY + 1.8, 2.0, '#241412');
        pxRect(ctx, 55.8, headY + 1.1, 0.9, 0.9, '#6e5854');
      }

      return c;
    };
    return [build(0), build(1), build(2), build(3)];
  }

  const santaRight: HTMLCanvasElement[] = [
    makeSanta(0),
    makeSanta(1),
    makeSanta(2),
    makeSanta(3),
    makeSanta(4),
  ];
  const santaLeft: HTMLCanvasElement[] = santaRight.map(flipCanvasX);
  const npcElves: HTMLCanvasElement[][] = [
    makeUniqueNpcElf(0),
    makeUniqueNpcElf(1),
    makeUniqueNpcElf(2),
    makeUniqueNpcElf(3),
    makeUniqueNpcElf(4),
  ];
  const npcElvesLeft: HTMLCanvasElement[][] = npcElves.map((frames) => frames.map(flipCanvasX));
  const carolers: HTMLCanvasElement[][] = [
    makeCarolerKid(0),
    makeCarolerKid(1),
    makeCarolerKid(2),
    makeCarolerKid(3),
  ];

  cachedAtlas = {
    elfRight,
    elfLeft,
    santa: santaRight,
    santaLeft,
    npcElves,
    npcElvesLeft,
    carolers,
    reindeer: makeReindeer(false),
    reindeerRudolph: makeReindeer(true),
    flyingSleigh: makeFlyingSleigh(),
    flyingReindeer: makeFlyingReindeer(false),
    flyingRudolph: makeFlyingReindeer(true),
    gifts: {
      small: [
        makeGiftSprite(24, 22, '#db3745', '#961c2b', '#ff6978', '#ffd966'),
        makeGiftSprite(24, 22, '#289c66', '#166341', '#54cc92', '#ff5964'),
        makeGiftSprite(24, 22, '#419be0', '#246096', '#7ac7ff', '#f7fbff'),
      ],
      large: makeGiftSprite(30, 28, '#cf2938', '#851624', '#f7636e', '#ffe078'),
      golden: makeGiftSprite(30, 28, '#f0b835', '#ad7612', '#fff19e', '#e03647'),
      star: makeStarSprite(),
      snowflake: makeSnowflakeSprite(),
    },
    snowman: makeSnowman(),
    snowball: makeSnowball(),
    fox: makeFox(),
    owl: makeOwl(),
    boy: [makeBoy(false), makeBoy(true)],
  };

  return cachedAtlas;
}
