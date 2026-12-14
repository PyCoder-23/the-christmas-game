import { DEFAULT_KEY_BINDINGS } from './constants';
import { InputAction, KeyBindings } from './types';

export class InputManager {
  private heldCodes = new Set<string>();
  private pressedCodes = new Set<string>();
  private virtualHeld = new Set<InputAction>();
  private virtualPressed = new Set<InputAction>();
  private bindings: KeyBindings;
  private captureCallback: ((code: string) => void) | null = null;
  private anyKeyListeners: Array<() => void> = [];

  constructor(bindings?: KeyBindings) {
    this.bindings = bindings ? cloneBindings(bindings) : cloneBindings(DEFAULT_KEY_BINDINGS);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public setBindings(bindings: KeyBindings): void {
    this.bindings = cloneBindings(bindings);
  }

  public getBindings(): KeyBindings {
    return cloneBindings(this.bindings);
  }

  public startCapture(cb: (code: string) => void): void {
    this.captureCallback = cb;
  }

  public cancelCapture(): void {
    this.captureCallback = null;
  }

  public onFirstGesture(cb: () => void): void {
    this.anyKeyListeners.push(cb);
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (this.anyKeyListeners.length > 0) {
      const fns = this.anyKeyListeners.splice(0);
      fns.forEach((fn) => fn());
    }

    if (this.captureCallback) {
      e.preventDefault();
      e.stopPropagation();
      const cb = this.captureCallback;
      this.captureCallback = null;
      if (e.code !== 'Escape') {
        cb(e.code);
      } else {
        cb('');
      }
      return;
    }

    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code) &&
      !(e.target instanceof HTMLInputElement)
    ) {
      e.preventDefault();
    }

    if (!this.heldCodes.has(e.code)) {
      this.pressedCodes.add(e.code);
    }
    this.heldCodes.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldCodes.delete(e.code);
  };

  private onBlur = (): void => {
    this.heldCodes.clear();
    this.pressedCodes.clear();
  };

  public setVirtualAction(action: InputAction, down: boolean): void {
    if (this.anyKeyListeners.length > 0 && down) {
      const fns = this.anyKeyListeners.splice(0);
      fns.forEach((fn) => fn());
    }
    if (down) {
      if (!this.virtualHeld.has(action)) {
        this.virtualPressed.add(action);
      }
      this.virtualHeld.add(action);
    } else {
      this.virtualHeld.delete(action);
    }
  }

  public isDown(action: InputAction): boolean {
    if (this.virtualHeld.has(action)) return true;
    const codes = this.bindings[action];
    for (let i = 0; i < codes.length; i++) {
      if (this.heldCodes.has(codes[i])) return true;
    }
    return false;
  }

  public wasPressed(action: InputAction): boolean {
    if (this.virtualPressed.has(action)) return true;
    const codes = this.bindings[action];
    for (let i = 0; i < codes.length; i++) {
      if (this.pressedCodes.has(codes[i])) return true;
    }
    return false;
  }

  public endFrame(): void {
    this.pressedCodes.clear();
    this.virtualPressed.clear();
  }

  public clearAll(): void {
    this.heldCodes.clear();
    this.pressedCodes.clear();
    this.virtualHeld.clear();
    this.virtualPressed.clear();
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }
}

function cloneBindings(b: KeyBindings): KeyBindings {
  return {
    left: [...b.left],
    right: [...b.right],
    jump: [...b.jump],
    run: [...b.run],
    interact: [...b.interact],
    pause: [...b.pause],
  };
}

export function formatKeyCode(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  switch (code) {
    case 'ArrowLeft':
      return '←';
    case 'ArrowRight':
      return '→';
    case 'ArrowUp':
      return '↑';
    case 'ArrowDown':
      return '↓';
    case 'Space':
      return 'SPACE';
    case 'ShiftLeft':
    case 'ShiftRight':
      return 'SHIFT';
    case 'Escape':
      return 'ESC';
    case 'Enter':
      return 'ENTER';
    default:
      return code;
  }
}
