import { drawGlow, drawPixelStringLights } from '../../art/pixelCanvas';
import { getSpriteAtlas } from '../../art/sprites';
import { AudioManager } from '../../engine/audio/audioManager';
import { SaveManager } from '../../engine/save';

type CareActionKind = 'carrot' | 'cookie' | 'brush' | 'pet';

interface CareParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  kind: 'heart' | 'spark' | 'crumb_orange' | 'crumb_cookie' | 'fluff' | 'note' | 'stardust';
}

interface ActiveCareSeq {
  kind: CareActionKind;
  t: number;
  actDur: number;
  totalDur: number;
  reacted: boolean;
  bitesDone: number;
  strokesDone: number;
}

export function mountReindeerCareMinigame(
  container: HTMLElement,
  save: SaveManager,
  audio: AudioManager,
  onClose: () => void
): () => void {
  let activeIdx = 0;
  const moods = [
    { name: 'Dasher', happiness: 65, status: 'Dasher wiggles his ears and looks ready for some care!' },
    { name: 'Rudolph', happiness: 70, status: "Rudolph's red nose is glowing softly in the warm stable." },
  ];

  let animId = 0;
  let lastTs = performance.now();
  let time = 0;
  let activeSeq: ActiveCareSeq | null = null;
  let recordedSession = false;
  const particles: CareParticle[] = [];

  container.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card warm">
        <div class="modal-header">
          <h2 class="modal-title">🦌 Cozy Reindeer Stables</h2>
          <button class="btn-close" data-close>&times;</button>
        </div>
        <div class="modal-body">
          <div style="display:flex; gap:8px; margin-bottom:10px; align-items:center; flex-wrap:wrap;">
            <button class="btn btn-sm btn-gold" id="rd-tab-0">🦌 Dasher</button>
            <button class="btn btn-sm" id="rd-tab-1">🔴 Rudolph</button>
            <div style="margin-left:auto; display:flex; align-items:center; gap:8px;">
              <span style="font-size:11px; font-weight:800; color:var(--accent-gold);">MOOD</span>
              <div style="width:96px; height:10px; background:rgba(0,0,0,0.45); border:1px solid rgba(255,224,125,0.45); border-radius:999px; overflow:hidden;">
                <div id="rd-bar" style="height:100%; width:65%; background:linear-gradient(90deg,#ff6b81,#ffe078); transition:width 0.25s ease;"></div>
              </div>
              <span id="rd-happy" style="font-size:11px; font-weight:800; color:var(--accent-gold);">65%</span>
            </div>
          </div>

          <div class="minigame-canvas-wrap" style="margin-bottom:10px;">
            <canvas class="minigame-canvas" id="rd-canvas" width="380" height="200" style="width:100%;max-width:460px;height:auto;cursor:pointer;"></canvas>
          </div>

          <p id="rd-status" style="margin:0 0 12px; text-align:center; font-size:13.5px; font-weight:700; color:var(--text-cream); min-height:20px;"></p>

          <div style="display:flex; justify-content:center; flex-wrap:wrap; gap:8px;">
            <button class="btn btn-green btn-sm" id="rd-carrot">🥕 Give Carrot</button>
            <button class="btn btn-gold btn-sm" id="rd-cookie">🍪 Gingerbread Treat</button>
            <button class="btn btn-sm" id="rd-brush">✨ Brush Coat</button>
            <button class="btn btn-sm" id="rd-pet">❤️ Pet Gently</button>
          </div>
        </div>
        <div class="modal-footer">
          <span style="margin-right:auto; font-size:11.5px; color:var(--text-muted);">
            Tip: Try each action or tap right on their head or back!
          </span>
          <button class="btn btn-primary" data-close>Back to Town</button>
        </div>
      </div>
    </div>
  `;

  const canvas = container.querySelector('#rd-canvas') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d')!;
  const tab0 = container.querySelector('#rd-tab-0') as HTMLButtonElement;
  const tab1 = container.querySelector('#rd-tab-1') as HTMLButtonElement;
  const happyEl = container.querySelector('#rd-happy')!;
  const barEl = container.querySelector('#rd-bar') as HTMLElement;
  const statusEl = container.querySelector('#rd-status')!;

  const actionBtns: Record<CareActionKind, HTMLButtonElement> = {
    carrot: container.querySelector('#rd-carrot') as HTMLButtonElement,
    cookie: container.querySelector('#rd-cookie') as HTMLButtonElement,
    brush: container.querySelector('#rd-brush') as HTMLButtonElement,
    pet: container.querySelector('#rd-pet') as HTMLButtonElement,
  };

  const spawnBurst = (
    x: number,
    y: number,
    kind: CareParticle['kind'],
    count: number,
    spreadX = 34,
    upSpeed = 30
  ) => {
    for (let i = 0; i < count; i++) {
      const life = 0.75 + Math.random() * 0.55;
      particles.push({
        x: x + (Math.random() - 0.5) * spreadX,
        y: y + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 32,
        vy: -upSpeed - Math.random() * 24,
        life,
        maxLife: life,
        kind,
      });
    }
  };

  const syncLabels = () => {
    const m = moods[activeIdx];
    happyEl.textContent = `${m.happiness}%`;
    barEl.style.width = `${m.happiness}%`;
    statusEl.textContent = m.status;
    tab0.className = `btn btn-sm ${activeIdx === 0 ? 'btn-gold' : ''}`;
    tab1.className = `btn btn-sm ${activeIdx === 1 ? 'btn-gold' : ''}`;
    (Object.keys(actionBtns) as CareActionKind[]).forEach((k) => {
      actionBtns[k].disabled = activeSeq !== null;
      actionBtns[k].style.opacity = activeSeq && activeSeq.kind !== k ? '0.55' : '1';
    });
  };

  const startAction = (kind: CareActionKind) => {
    if (activeSeq) return;
    const m = moods[activeIdx];

    if (kind === 'carrot') {
      m.status = `Offering a crisp snow-carrot to ${m.name}...`;
      activeSeq = { kind, t: 0, actDur: 1.05, totalDur: 2.35, reacted: false, bitesDone: 0, strokesDone: 0 };
      audio.playSfx('ui_click');
    } else if (kind === 'cookie') {
      m.status = `Holding out Mrs. Claus's warm gingerbread cookie...`;
      activeSeq = { kind, t: 0, actDur: 0.95, totalDur: 2.55, reacted: false, bitesDone: 0, strokesDone: 0 };
      audio.playSfx('ui_click');
    } else if (kind === 'brush') {
      m.status = `Gently brushing ${m.name}'s fluffy winter coat...`;
      activeSeq = { kind, t: 0, actDur: 1.35, totalDur: 2.55, reacted: false, bitesDone: 0, strokesDone: 0 };
      audio.playSfx('ice_slide');
    } else {
      m.status = `Giving ${m.name} warm, gentle head pats...`;
      activeSeq = { kind, t: 0, actDur: 1.15, totalDur: 2.35, reacted: false, bitesDone: 0, strokesDone: 0 };
      audio.playSfx('ui_click');
    }

    if (!recordedSession) {
      recordedSession = true;
      save.recordMinigame('reindeer');
    }
    syncLabels();
  };

  const triggerFollowUpReaction = (seq: ActiveCareSeq) => {
    const m = moods[activeIdx];
    const isRudolph = activeIdx === 1;

    if (seq.kind === 'carrot') {
      m.happiness = Math.min(100, m.happiness + 12);
      m.status = isRudolph
        ? '*Crunch, crunch!* Rudolph nods happily—his red nose blinks bright with every bite!'
        : '*Crunch, crunch!* Dasher taps his hooves eagerly—ready to sprint across the sky!';
      audio.playSfx('reindeer_happy');
      spawnBurst(212, 92, 'spark', 10, 48, 34);
    } else if (seq.kind === 'cookie') {
      m.happiness = Math.min(100, m.happiness + 16);
      m.status = isRudolph
        ? 'Whoa! Stardust gingerbread! Rudolph floats off the hay with a dazzling red glow!'
        : 'Whoa! Stardust gingerbread! Dasher hovers joyfully in a swirl of golden magic!';
      audio.playSfx('collect_star');
      spawnBurst(190, 146, 'stardust', 18, 72, 42);
    } else if (seq.kind === 'brush') {
      m.happiness = Math.min(100, m.happiness + 10);
      m.status = isRudolph
        ? `${m.name} closes his eyes with a cozy sigh—his winter coat is gleaming!`
        : `${m.name} closes his eyes and wags his tail—his coat shines like fresh snow!`;
      audio.playSfx('reindeer_happy');
      spawnBurst(188, 90, 'note', 7, 56, 26);
      spawnBurst(188, 108, 'spark', 8, 60, 18);
    } else {
      m.happiness = Math.min(100, m.happiness + 11);
      m.status = isRudolph
        ? `${m.name} leans right into your mitten and nuzzles you warmly! ❤️`
        : `${m.name} leans in for extra ear scratches with a huge rosy blush! ❤️`;
      audio.playSfx('reindeer_happy');
      spawnBurst(214, 86, 'heart', 10, 46, 28);
    }
    syncLabels();
  };

  tab0.onclick = () => {
    if (activeSeq) return;
    activeIdx = 0;
    audio.playSfx('ui_click');
    syncLabels();
  };
  tab1.onclick = () => {
    if (activeSeq) return;
    activeIdx = 1;
    audio.playSfx('ui_click');
    syncLabels();
  };

  actionBtns.carrot.onclick = () => startAction('carrot');
  actionBtns.cookie.onclick = () => startAction('cookie');
  actionBtns.brush.onclick = () => startAction('brush');
  actionBtns.pet.onclick = () => startAction('pet');

  canvas.onclick = (e) => {
    if (activeSeq) return;
    const rect = canvas.getBoundingClientRect();
    const mx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    // Click near head/antlers -> gentle pet; click near back/body -> cozy brush!
    if (mx >= 198) {
      startAction('pet');
    } else {
      startAction('brush');
    }
  };

  container.querySelectorAll('[data-close]').forEach((el) => {
    (el as HTMLElement).onclick = () => {
      audio.playSfx('ui_click');
      onClose();
    };
  });

  syncLabels();

  // Hand-drawn props for each distinct care action!
  const drawCarrotProp = (x: number, y: number, bitesLeft: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.35);
    // Leafy green stems
    ctx.fillStyle = '#28a863';
    ctx.beginPath();
    ctx.ellipse(12, -3, 6, 2.6, -0.3, 0, Math.PI * 2);
    ctx.ellipse(13, 2, 6, 2.4, 0.3, 0, Math.PI * 2);
    ctx.fill();
    // Orange carrot body shrinks cleanly with each bite!
    if (bitesLeft > 0) {
      const len = bitesLeft === 3 ? 22 : bitesLeft === 2 ? 15 : 8;
      ctx.fillStyle = '#f27824';
      ctx.beginPath();
      ctx.moveTo(10, -4.5);
      ctx.lineTo(10 - len, 0);
      ctx.lineTo(10, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffa64d';
      ctx.fillRect(10 - len * 0.7, -2.5, len * 0.55, 1.8);
    }
    ctx.restore();
  };

  const drawGingerbreadCookie = (x: number, y: number, scale: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    // Warm golden aroma wisps
    ctx.strokeStyle = 'rgba(255, 232, 166, 0.55)';
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i += 2) {
      ctx.beginPath();
      ctx.moveTo(i * 4, -13);
      ctx.quadraticCurveTo(i * 7 + Math.sin(time * 8 + i) * 2, -19, i * 4, -24);
      ctx.stroke();
    }
    // Cute gingerbread man silhouette
    ctx.fillStyle = '#b8682c';
    ctx.beginPath();
    ctx.arc(0, -6, 5.5, 0, Math.PI * 2); // head
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-8, -1, 16, 4.5, 2.2); // arms
    ctx.roundRect(-4.5, -1, 9, 10, 3); // torso
    ctx.roundRect(-5, 7, 4, 6, 2); // left leg
    ctx.roundRect(1, 7, 4, 6, 2); // right leg
    ctx.fill();
    // Icing eyes, smile & gumdrop buttons!
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-2.5, -7.5, 1.5, 1.5);
    ctx.fillRect(1, -7.5, 1.5, 1.5);
    ctx.fillStyle = '#ff4d6d';
    ctx.fillRect(-1, 1.5, 2, 2);
    ctx.fillStyle = '#38bd80';
    ctx.fillRect(-1, 5, 2, 2);
    ctx.restore();
  };

  const drawGroomingBrush = (x: number, y: number, tilt: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    // Warm carved wood brush back + golden trim
    ctx.fillStyle = '#6e371c';
    ctx.beginPath();
    ctx.roundRect(-14, -6, 28, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#a65c32';
    ctx.fillRect(-11, -4.5, 22, 3);
    ctx.fillStyle = '#ffd966';
    ctx.fillRect(-3, -4, 6, 2);
    // Soft pale bristles
    ctx.fillStyle = '#f5e6c8';
    for (let bx = -11; bx <= 10; bx += 3) {
      ctx.fillRect(bx, 2, 2, 6);
    }
    ctx.restore();
  };

  const drawElfMitten = (x: number, y: number, press: number) => {
    ctx.save();
    ctx.translate(x, y + press);
    ctx.rotate(-0.2);
    // Plush white fur cuff
    ctx.fillStyle = '#f5faff';
    ctx.beginPath();
    ctx.roundRect(-9, -14, 18, 6, 3);
    ctx.fill();
    // Cozy crimson winter mitten
    ctx.fillStyle = '#d9323e';
    ctx.beginPath();
    ctx.roundRect(-8, -9, 16, 15, [4, 4, 7, 7]);
    ctx.fill();
    // Thumb
    ctx.beginPath();
    ctx.ellipse(-9, -2, 4, 2.8, -0.4, 0, Math.PI * 2);
    ctx.fill();
    // Highlight
    ctx.fillStyle = '#ff6b78';
    ctx.fillRect(-4, -6, 4, 8);
    ctx.restore();
  };

  const draw = (now: number) => {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;
    time += dt;

    // Update active action & follow-up reaction timeline!
    if (activeSeq) {
      activeSeq.t += dt;

      // Action-phase progressive visual beats
      if (activeSeq.kind === 'carrot' && activeSeq.t <= activeSeq.actDur) {
        const expectedBites = Math.min(3, Math.floor((activeSeq.t - 0.22) / 0.27) + 1);
        if (expectedBites > activeSeq.bitesDone && activeSeq.t >= 0.22) {
          activeSeq.bitesDone = expectedBites;
          audio.playSfx('step_snow');
          spawnBurst(236, 102, 'crumb_orange', 5, 10, 14);
        }
      } else if (activeSeq.kind === 'cookie' && activeSeq.t >= 0.65 && activeSeq.bitesDone === 0) {
        activeSeq.bitesDone = 1;
        audio.playSfx('collect_gift');
        spawnBurst(234, 102, 'crumb_cookie', 9, 14, 18);
      } else if (activeSeq.kind === 'brush' && activeSeq.t <= activeSeq.actDur) {
        const expectedStrokes = Math.floor(activeSeq.t / 0.32);
        if (expectedStrokes > activeSeq.strokesDone) {
          activeSeq.strokesDone = expectedStrokes;
          spawnBurst(184, 106, 'fluff', 3, 28, 16);
          spawnBurst(184, 112, 'spark', 2, 34, 10);
        }
      } else if (activeSeq.kind === 'pet' && activeSeq.t <= activeSeq.actDur) {
        const expectedPats = Math.floor(activeSeq.t / 0.36);
        if (expectedPats > activeSeq.strokesDone) {
          activeSeq.strokesDone = expectedPats;
          spawnBurst(216, 82, 'heart', 2, 18, 22);
        }
      }

      // Transition from acting -> tailored follow-up reaction!
      if (!activeSeq.reacted && activeSeq.t >= activeSeq.actDur) {
        activeSeq.reacted = true;
        triggerFollowUpReaction(activeSeq);
      }

      // Continuous reaction sparkles during gingerbread flight!
      if (activeSeq.kind === 'cookie' && activeSeq.reacted && Math.random() < dt * 16) {
        spawnBurst(190, 142, 'stardust', 1, 56, 12);
      }

      if (activeSeq.t >= activeSeq.totalDur) {
        activeSeq = null;
        syncLabels();
      }
    }

    const atlas = getSpriteAtlas();

    // Rich warm timber barn background
    const wall = ctx.createLinearGradient(0, 0, 0, 200);
    wall.addColorStop(0, '#3a1d14');
    wall.addColorStop(0.55, '#592e1b');
    wall.addColorStop(1, '#2d160d');
    ctx.fillStyle = wall;
    ctx.fillRect(0, 0, 380, 200);

    for (let y = 16; y < 146; y += 16) {
      ctx.fillStyle = 'rgba(20, 8, 4, 0.35)';
      ctx.fillRect(0, y, 380, 2);
      ctx.fillStyle = 'rgba(255, 198, 140, 0.06)';
      ctx.fillRect(0, y + 2, 380, 1);
    }

    // Snowy barn window looking out at midnight aurora
    const sky = ctx.createLinearGradient(0, 28, 0, 84);
    sky.addColorStop(0, '#07112b');
    sky.addColorStop(1, '#1d3c70');
    ctx.fillStyle = sky;
    ctx.fillRect(28, 28, 86, 56);
    ctx.fillStyle = 'rgba(85, 245, 185, 0.28)';
    for (let ax = 30; ax < 112; ax += 6) {
      ctx.fillRect(ax, 38 + Math.sin(ax * 0.1 + time) * 4, 6, 14);
    }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 14; i++) {
      ctx.fillRect(30 + ((i * 19 + time * 12) % 82), 30 + ((i * 13 + time * 18) % 52), 1.5, 1.5);
    }
    ctx.strokeStyle = '#2b140c';
    ctx.lineWidth = 4;
    ctx.strokeRect(28, 28, 86, 56);
    ctx.fillStyle = '#2b140c';
    ctx.fillRect(70, 28, 3, 56);
    ctx.fillRect(28, 55, 86, 3);

    drawPixelStringLights(ctx, 10, 18, 370, 18, time, 8);

    // Golden warm hay floor
    const hay = ctx.createLinearGradient(0, 148, 0, 200);
    hay.addColorStop(0, '#d9a441');
    hay.addColorStop(0.5, '#b07b26');
    hay.addColorStop(1, '#6e4712');
    ctx.fillStyle = hay;
    ctx.fillRect(0, 148, 380, 52);
    ctx.fillStyle = '#ffe08a';
    for (let hx = 10; hx < 370; hx += 18) {
      ctx.fillRect(hx, 152 + (hx % 9), 11, 2);
    }

    // Hanging brass barn lantern + warm glow
    ctx.fillStyle = '#2b1912';
    ctx.fillRect(302, 0, 3, 24);
    ctx.fillStyle = '#ffe585';
    ctx.fillRect(297, 24, 13, 16);
    if (!save.data.settings.reducedEffects) {
      drawGlow(ctx, 303, 32, 95, '#ffcf6b', 0.36);
    }

    // Determine reindeer pose, lift, blush, and glow based on EXACT active action & follow-up reaction!
    const frames = activeIdx === 1 ? atlas.reindeerRudolph : atlas.reindeer;
    let frame = 0;
    let liftY = 0;
    let showBlush = false;
    let showCoatShine = false;
    let nosePulseBoost = 0;

    if (activeSeq) {
      const { kind, t, actDur, totalDur, reacted } = activeSeq;
      if (!reacted) {
        // ACTING PHASE
        if (kind === 'carrot') {
          frame = Math.floor(t * 7) % 2 === 0 ? 2 : 0; // Munching lean-in!
          if (activeIdx === 1) nosePulseBoost = Math.sin(t * 22) * 0.25 + 0.25;
        } else if (kind === 'cookie') {
          frame = t > 0.35 ? 2 : 0; // Eager sniff & gobble!
        } else if (kind === 'brush') {
          frame = 1; // Blissfully relaxing while being brushed!
          showBlush = true;
        } else {
          frame = 2; // Leaning happily into your petting mitten!
          showBlush = true;
        }
      } else {
        // FOLLOW-UP REACTION PHASE
        const rt = t - actDur;
        const rFrac = Math.min(1, rt / Math.max(0.1, totalDur - actDur));
        if (kind === 'carrot') {
          // Proud energetic hoof-prance & eager nods!
          frame = Math.floor(rt * 6.5) % 2 === 0 ? 3 : 0;
          liftY = Math.abs(Math.sin(rt * 11)) * 6;
          if (activeIdx === 1) nosePulseBoost = 0.35 * Math.abs(Math.sin(rt * 14));
        } else if (kind === 'cookie') {
          // MAGICAL STARDUST FLIGHT HOVER!!
          frame = Math.floor(rt * 8) % 2 === 0 ? 3 : 0;
          liftY = Math.sin(rFrac * Math.PI) * 24 + Math.sin(rt * 12) * 2.5;
          nosePulseBoost = 0.55;
        } else if (kind === 'brush') {
          // Content eyes-closed bliss + glistening coat sheen!
          frame = 1;
          showBlush = true;
          showCoatShine = true;
        } else {
          // Affectionate nuzzle + warm rosy glow!
          frame = Math.floor(rt * 4) % 2 === 0 ? 2 : 1;
          showBlush = true;
          liftY = Math.sin(rt * 6) * 1.5;
        }
      }
    } else {
      const cyc = Math.floor(time * 1.9) % 8;
      frame = cyc === 2 ? 1 : cyc === 5 ? 2 : 0;
    }

    // Contact shadow shrinks smoothly when floating on gingerbread stardust!
    const shadowScale = Math.max(0.55, 1 - liftY * 0.015);
    ctx.fillStyle = 'rgba(28, 14, 6, 0.35)';
    ctx.beginPath();
    ctx.ellipse(190, 162, 46 * shadowScale, 8 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Magical golden stardust aura underneath hooves during cookie hover!
    if (activeSeq?.kind === 'cookie' && activeSeq.reacted && !save.data.settings.reducedEffects) {
      drawGlow(ctx, 190, 148, 62, '#ffe585', 0.45);
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(frames[frame], 134, 66 - liftY, 112, 96);

    // Cute warm rosy blush during petting / brushing!
    if (showBlush) {
      ctx.fillStyle = 'rgba(255, 118, 148, 0.55)';
      ctx.beginPath();
      ctx.ellipse(216, 106 - liftY, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glossy diagonal coat sparkle sweep right after brushing!
    if (showCoatShine && activeSeq) {
      const shineX = 152 + ((activeSeq.t * 95) % 68);
      ctx.fillStyle = 'rgba(255, 255, 240, 0.65)';
      ctx.fillRect(shineX, 110 - liftY, 5, 14);
      ctx.fillStyle = '#fff5b8';
      ctx.fillRect(shineX - 2, 108 - liftY, 9, 2);
    }

    // Rudolph's radiant red nose glow (flashes brighter on carrots & gingerbread magic!)
    if (activeIdx === 1 && !save.data.settings.reducedEffects) {
      drawGlow(
        ctx,
        233,
        100 - liftY,
        28 + nosePulseBoost * 24,
        '#ff334b',
        Math.min(0.95, 0.45 + moods[1].happiness / 260 + nosePulseBoost)
      );
    }

    // DRAW THE LIVE ACTION PROP BEING PERFORMED!
    if (activeSeq && !activeSeq.reacted) {
      const p = activeSeq.t / activeSeq.actDur;
      if (activeSeq.kind === 'carrot') {
        const cx = 272 - Math.min(1, p * 2.2) * 28;
        const cy = 104 + Math.sin(activeSeq.t * 16) * 2;
        const bitesLeft = Math.max(0, 3 - activeSeq.bitesDone);
        drawCarrotProp(cx, cy, bitesLeft);
      } else if (activeSeq.kind === 'cookie') {
        if (activeSeq.bitesDone === 0) {
          const cx = 274 - Math.min(1, p * 1.45) * 34;
          const cy = 106 - Math.sin(p * Math.PI) * 10;
          drawGingerbreadCookie(cx, cy, 1);
        }
      } else if (activeSeq.kind === 'brush') {
        const strokeX = 180 + Math.sin(activeSeq.t * 10.5) * 28;
        const strokeY = 106 + Math.cos(activeSeq.t * 10.5) * 4;
        drawGroomingBrush(strokeX, strokeY, Math.sin(activeSeq.t * 10.5) * 0.18);
      } else if (activeSeq.kind === 'pet') {
        const approach = Math.min(1, p * 3.5);
        const patDip = Math.abs(Math.sin(activeSeq.t * 8.5)) * 6;
        drawElfMitten(215, 68 + approach * 16, patDip);
      }
    }

    // Floating warm dust motes
    ctx.fillStyle = '#ffe8a8';
    for (let i = 0; i < 12; i++) {
      ctx.globalAlpha = 0.25 + 0.15 * Math.sin(time * 2 + i);
      ctx.fillRect((i * 41 + Math.sin(time + i) * 8) % 380, 34 + ((i * 23) % 110), 2, 2);
    }
    ctx.globalAlpha = 1;

    // Distinct custom particles (crumbs, coat fluff, musical notes, hearts, stardust!)
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.kind === 'crumb_orange' || pt.kind === 'crumb_cookie') {
        pt.vy += 95 * dt; // crumbs fall onto the hay!
      }
      ctx.globalAlpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      if (pt.kind === 'heart') {
        ctx.font = '14px sans-serif';
        ctx.fillText('❤️', pt.x, pt.y);
      } else if (pt.kind === 'note') {
        ctx.font = 'bold 14px sans-serif';
        ctx.fillStyle = '#ffe585';
        ctx.fillText('♪', pt.x, pt.y);
      } else if (pt.kind === 'crumb_orange') {
        ctx.fillStyle = '#ff8b2b';
        ctx.fillRect(pt.x, pt.y, 3.2, 3.2);
      } else if (pt.kind === 'crumb_cookie') {
        ctx.fillStyle = '#c47533';
        ctx.fillRect(pt.x, pt.y, 3.4, 3.4);
      } else if (pt.kind === 'fluff') {
        ctx.fillStyle = '#f2dec4';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'stardust') {
        ctx.fillStyle = '#fff099';
        ctx.fillRect(pt.x - 1, pt.y - 3, 2, 6);
        ctx.fillRect(pt.x - 3, pt.y - 1, 6, 2);
      } else {
        ctx.fillStyle = '#ffe078';
        ctx.fillRect(pt.x, pt.y, 3, 3);
      }
    }
    ctx.globalAlpha = 1;

    animId = requestAnimationFrame(draw);
  };
  animId = requestAnimationFrame(draw);

  return () => {
    cancelAnimationFrame(animId);
  };
}
