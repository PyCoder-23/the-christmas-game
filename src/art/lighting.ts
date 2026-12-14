import { NATIVE_H, NATIVE_W } from '../engine/constants';

export interface LightSource {
  x: number; // screen-space logical coords (0..480)
  y: number; // screen-space logical coords (0..270)
  radius: number;
  color: string; // e.g. '#ffcf6b'
  intensity: number; // 0..1
  flicker?: number; // subtle flicker speed/seed
}

export interface LightCone {
  x: number;
  y: number;
  widthTop: number;
  widthBottom: number;
  height: number;
  angle?: number;
  color: string;
  alpha: number;
}

export interface LightingTheme {
  ambientColor: string; // multiplied darkness tint (e.g. 'rgb(115, 138, 185)')
  bloomStrength: number;
  fogColor?: string;
  fogHeight?: number;
  vignetteAlpha: number;
}

export const LIGHTING_THEMES: Record<string, LightingTheme> = {
  lodge: {
    ambientColor: 'rgb(138, 114, 106)',
    bloomStrength: 0.42,
    vignetteAlpha: 0.32,
  },
  santas_town: {
    ambientColor: 'rgb(108, 130, 178)',
    bloomStrength: 0.45,
    fogColor: 'rgba(135, 185, 235, 0.14)',
    fogHeight: 58,
    vignetteAlpha: 0.24,
  },
  north_pole: {
    ambientColor: 'rgb(122, 146, 192)',
    bloomStrength: 0.36,
    fogColor: 'rgba(148, 198, 245, 0.14)',
    fogHeight: 54,
    vignetteAlpha: 0.2,
  },
  evergreen_forest: {
    ambientColor: 'rgb(96, 132, 162)',
    bloomStrength: 0.4,
    fogColor: 'rgba(98, 175, 185, 0.16)',
    fogHeight: 64,
    vignetteAlpha: 0.26,
  },
  gingerbread_kingdom: {
    ambientColor: 'rgb(218, 192, 210)',
    bloomStrength: 0.42,
    fogColor: 'rgba(255, 210, 224, 0.16)',
    fogHeight: 46,
    vignetteAlpha: 0.12,
  },
  frozen_lake: {
    ambientColor: 'rgb(104, 142, 196)',
    bloomStrength: 0.44,
    fogColor: 'rgba(130, 215, 255, 0.18)',
    fogHeight: 62,
    vignetteAlpha: 0.22,
  },
  snowfall_summit: {
    ambientColor: 'rgb(132, 152, 188)',
    bloomStrength: 0.32,
    fogColor: 'rgba(195, 224, 250, 0.2)',
    fogHeight: 74,
    vignetteAlpha: 0.22,
  },
  christmas_village: {
    ambientColor: 'rgb(112, 128, 174)',
    bloomStrength: 0.46,
    fogColor: 'rgba(162, 184, 235, 0.12)',
    fogHeight: 50,
    vignetteAlpha: 0.22,
  },
  northern_lights: {
    ambientColor: 'rgb(96, 122, 186)',
    bloomStrength: 0.52,
    fogColor: 'rgba(90, 230, 200, 0.14)',
    fogHeight: 70,
    vignetteAlpha: 0.26,
  },
  christmas_express: {
    ambientColor: 'rgb(106, 126, 172)',
    bloomStrength: 0.44,
    fogColor: 'rgba(150, 190, 235, 0.14)',
    fogHeight: 48,
    vignetteAlpha: 0.26,
  },
  real_world: {
    ambientColor: 'rgb(116, 130, 168)',
    bloomStrength: 0.42,
    fogColor: 'rgba(170, 195, 230, 0.13)',
    fogHeight: 52,
    vignetteAlpha: 0.24,
  },
  final_delivery: {
    ambientColor: 'rgb(112, 128, 172)',
    bloomStrength: 0.5,
    fogColor: 'rgba(180, 208, 245, 0.14)',
    fogHeight: 56,
    vignetteAlpha: 0.24,
  },
  ending: {
    ambientColor: 'rgb(172, 146, 132)',
    bloomStrength: 0.44,
    vignetteAlpha: 0.24,
  },
};

export class LightingEngine {
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private lights: LightSource[] = [];
  private cones: LightCone[] = [];
  private vignetteCanvas: HTMLCanvasElement;

  constructor() {
    // Half-scale smooth lightmap (480x270) gives silky HD-2D light falloff at zero CPU cost
    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = NATIVE_W;
    this.lightCanvas.height = NATIVE_H;
    this.lightCtx = this.lightCanvas.getContext('2d')!;

    this.vignetteCanvas = document.createElement('canvas');
    this.vignetteCanvas.width = NATIVE_W;
    this.vignetteCanvas.height = NATIVE_H;
    const vctx = this.vignetteCanvas.getContext('2d')!;
    const g = vctx.createRadialGradient(
      NATIVE_W / 2,
      NATIVE_H * 0.48,
      NATIVE_W * 0.28,
      NATIVE_W / 2,
      NATIVE_H * 0.5,
      NATIVE_W * 0.65
    );
    g.addColorStop(0, 'rgba(6, 10, 24, 0)');
    g.addColorStop(0.72, 'rgba(6, 10, 24, 0.25)');
    g.addColorStop(1, 'rgba(4, 7, 18, 0.85)');
    vctx.fillStyle = g;
    vctx.fillRect(0, 0, NATIVE_W, NATIVE_H);
  }

  public beginFrame(): void {
    this.lights.length = 0;
    this.cones.length = 0;
  }

  public addLight(light: LightSource): void {
    if (
      light.x + light.radius < -12 ||
      light.x - light.radius > NATIVE_W + 12 ||
      light.y + light.radius < -12 ||
      light.y - light.radius > NATIVE_H + 12
    ) {
      return;
    }
    this.lights.push(light);
  }

  public addCone(cone: LightCone): void {
    this.cones.push(cone);
  }

  /**
   * Composites true HD-2D atmospheric fog, multiply night/interior lightmap,
   * volumetric light cones, warm bloom halos, and subtle cinematic vignette.
   * Assumes main ctx is already scaled to logical 480x270 space.
   */
  public render(
    ctx: CanvasRenderingContext2D,
    themeKey: string,
    time: number,
    reducedEffects: boolean
  ): void {
    const theme = LIGHTING_THEMES[themeKey] ?? LIGHTING_THEMES.north_pole;

    // 1. Subtle low-lying winter mist / atmospheric fog along the bottom
    if (theme.fogColor && theme.fogHeight && !reducedEffects) {
      const fy = NATIVE_H - theme.fogHeight;
      const fogGrad = ctx.createLinearGradient(0, fy, 0, NATIVE_H);
      fogGrad.addColorStop(0, 'rgba(0,0,0,0)');
      fogGrad.addColorStop(0.55, theme.fogColor);
      fogGrad.addColorStop(1, theme.fogColor);
      ctx.fillStyle = fogGrad;
      ctx.fillRect(0, fy, NATIVE_W, theme.fogHeight);
    }

    // 2. Build dynamic multiply lightmap (gives genuine Octopath/Eastward warm-vs-cold drama!)
    // Use a vertical gradient outdoors so the starry sky, moon & silky Aurora Borealis stay vibrant & luminous,
    // while the mid/foreground terrain & architecture sit in rich atmospheric twilight pierced by warm golden lights!
    const lctx = this.lightCtx;
    lctx.globalCompositeOperation = 'source-over';
    lctx.globalAlpha = 1;
    if (themeKey === 'lodge' || themeKey === 'ending') {
      lctx.fillStyle = theme.ambientColor;
    } else {
      const ambGrad = lctx.createLinearGradient(0, 0, 0, NATIVE_H);
      ambGrad.addColorStop(0, 'rgb(232, 240, 255)');
      ambGrad.addColorStop(0.42, 'rgb(205, 222, 248)');
      ambGrad.addColorStop(0.66, theme.ambientColor);
      ambGrad.addColorStop(1, theme.ambientColor);
      lctx.fillStyle = ambGrad;
    }
    lctx.fillRect(0, 0, NATIVE_W, NATIVE_H);

    // Add warm/colored light pools into the lightmap with 'lighter' so shadows lift richly
    lctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < this.lights.length; i++) {
      const l = this.lights[i];
      const flick = l.flicker
        ? 0.92 + 0.08 * Math.sin(time * 9.5 + l.flicker) + 0.04 * Math.sin(time * 17.3 + l.flicker * 2)
        : 1;
      const r = l.radius * (l.flicker ? 0.97 + 0.03 * flick : 1);
      const grad = lctx.createRadialGradient(l.x, l.y, 1, l.x, l.y, r);
      grad.addColorStop(0, l.color);
      grad.addColorStop(0.45, l.color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.globalAlpha = Math.min(1, l.intensity * flick);
      lctx.fillStyle = grad;
      lctx.beginPath();
      lctx.arc(l.x, l.y, r, 0, Math.PI * 2);
      lctx.fill();
    }
    lctx.globalAlpha = 1;
    lctx.globalCompositeOperation = 'source-over';

    // Multiply lightmap over world
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(this.lightCanvas, 0, 0, NATIVE_W, NATIVE_H);
    ctx.restore();

    if (!reducedEffects) {
      // 3. Volumetric light cones (moonbeams, streetlamps, locomotive headlight, glowing windows)
      if (this.cones.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < this.cones.length; i++) {
          const c = this.cones[i];
          ctx.save();
          ctx.translate(c.x, c.y);
          if (c.angle) ctx.rotate(c.angle);
          const g = ctx.createLinearGradient(0, 0, 0, c.height);
          g.addColorStop(0, c.color);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.globalAlpha = c.alpha;
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(-c.widthTop / 2, 0);
          ctx.lineTo(c.widthTop / 2, 0);
          ctx.lineTo(c.widthBottom / 2, c.height);
          ctx.lineTo(-c.widthBottom / 2, c.height);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();
      }

      // 4. Soft restrained additive bloom around bright light sources
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.lights.length; i++) {
        const l = this.lights[i];
        const flick = l.flicker ? 0.92 + 0.08 * Math.sin(time * 9.5 + l.flicker) : 1;
        const bloomR = l.radius * 0.72;
        const grad = ctx.createRadialGradient(l.x, l.y, 0.5, l.x, l.y, bloomR);
        grad.addColorStop(0, l.color);
        grad.addColorStop(0.35, l.color);
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = l.intensity * theme.bloomStrength * 0.42 * flick;
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(l.x, l.y, bloomR, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 5. Subtle cinematic vignette framing the scene
    if (theme.vignetteAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = reducedEffects ? theme.vignetteAlpha * 0.5 : theme.vignetteAlpha;
      ctx.drawImage(this.vignetteCanvas, 0, 0, NATIVE_W, NATIVE_H);
      ctx.restore();
    }
  }
}
