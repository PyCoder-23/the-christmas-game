import { NATIVE_H, NATIVE_W } from './constants';

export class Camera {
  public x = 0;
  public y = 0;
  public shakeTime = 0;
  public shakeIntensity = 0;
  public shakeOffsetX = 0;
  public shakeOffsetY = 0;

  public snapTo(targetX: number, targetY: number, worldW: number, worldH: number): void {
    this.x = clamp(targetX - NATIVE_W * 0.42, 0, Math.max(0, worldW - NATIVE_W));
    this.y = clamp(targetY - NATIVE_H * 0.56, 0, Math.max(0, worldH - NATIVE_H));
  }

  public update(
    dt: number,
    targetX: number,
    targetY: number,
    facing: number,
    worldW: number,
    worldH: number
  ): void {
    const lookAhead = facing * 34;
    const desiredX = clamp(targetX + lookAhead - NATIVE_W * 0.44, 0, Math.max(0, worldW - NATIVE_W));
    const desiredY = clamp(targetY - NATIVE_H * 0.58, 0, Math.max(0, worldH - NATIVE_H));

    const smoothX = 1 - Math.exp(-7.5 * dt);
    const smoothY = 1 - Math.exp(-6.0 * dt);
    this.x += (desiredX - this.x) * smoothX;
    this.y += (desiredY - this.y) * smoothY;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      const amp = this.shakeIntensity * (this.shakeTime / 0.25);
      this.shakeOffsetX = (Math.random() * 2 - 1) * amp;
      this.shakeOffsetY = (Math.random() * 2 - 1) * amp;
    } else {
      this.shakeOffsetX = 0;
      this.shakeOffsetY = 0;
    }
  }

  public shake(intensity = 3, duration = 0.2): void {
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  public get renderX(): number {
    return Math.round(this.x + this.shakeOffsetX);
  }

  public get renderY(): number {
    return Math.round(this.y + this.shakeOffsetY);
  }
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
