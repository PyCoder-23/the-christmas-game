import { AudioManager } from '../../engine/audio/audioManager';
import { DEFAULT_KEY_BINDINGS } from '../../engine/constants';
import { formatKeyCode, InputManager } from '../../engine/input';
import { SaveManager } from '../../engine/save';
import { InputAction } from '../../engine/types';

const ACTION_LABELS: Array<{ action: InputAction; label: string }> = [
  { action: 'left', label: 'Move Left' },
  { action: 'right', label: 'Move Right' },
  { action: 'jump', label: 'Jump' },
  { action: 'run', label: 'Sprint / Run' },
  { action: 'interact', label: 'Interact / Talk' },
  { action: 'pause', label: 'Pause Menu' },
];

export function mountSettingsModal(
  container: HTMLElement,
  save: SaveManager,
  audio: AudioManager,
  input: InputManager,
  onClose: () => void
): () => void {
  const settings = save.data.settings;
  let capturingAction: InputAction | null = null;

  const render = () => {
    const keyRows = ACTION_LABELS.map(({ action, label }) => {
      const primary = settings.keyBindings[action][0] ?? '';
      const alts = settings.keyBindings[action].slice(1).map(formatKeyCode).join(', ');
      const isCap = capturingAction === action;
      return `
        <div class="setting-row">
          <div>
            <strong>${label}</strong>
            ${alts ? `<span style="font-size:11px;color:var(--text-muted);margin-left:6px;">(also: ${alts})</span>` : ''}
          </div>
          <button class="btn btn-sm ${isCap ? 'btn-gold' : ''}" data-remap="${action}">
            ${isCap ? 'Press a key...' : formatKeyCode(primary)}
          </button>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card">
          <div class="modal-header">
            <h2 class="modal-title">⚙️ Settings & Controls</h2>
            <button class="btn-close" data-close>&times;</button>
          </div>
          <div class="modal-body">
            <div class="section-heading">Audio & Display</div>
            <div class="setting-row">
              <label for="set-music">🎵 Music Volume (<span id="val-music">${Math.round(settings.musicVolume * 100)}%</span>)</label>
              <input type="range" id="set-music" min="0" max="100" value="${Math.round(settings.musicVolume * 100)}" />
            </div>
            <div class="setting-row">
              <label for="set-sfx">🔔 Sound Effects Volume (<span id="val-sfx">${Math.round(settings.sfxVolume * 100)}%</span>)</label>
              <input type="range" id="set-sfx" min="0" max="100" value="${Math.round(settings.sfxVolume * 100)}" />
            </div>
            <div class="setting-row">
              <div>
                <strong>✨ Reduced Visual Effects</strong>
                <div style="font-size:11px;color:var(--text-muted);">Softens aurora bloom and reduces snow density</div>
              </div>
              <button class="btn btn-sm ${settings.reducedEffects ? 'btn-gold' : ''}" id="set-reduced">
                ${settings.reducedEffects ? 'ON' : 'OFF'}
              </button>
            </div>
            <div class="setting-row">
              <div>
                <strong>📱 On-Screen Touch Controls</strong>
                <div style="font-size:11px;color:var(--text-muted);">Auto shows on phones &amp; tablets (◀ ▶ Jump Run Talk)</div>
              </div>
              <button class="btn btn-sm ${settings.touchControls === 'on' ? 'btn-gold' : ''}" id="set-touch">
                ${settings.touchControls.toUpperCase()}
              </button>
            </div>
            <div class="setting-row">
              <strong>🖥️ Fullscreen Mode</strong>
              <button class="btn btn-sm" id="set-fullscreen">
                ${document.fullscreenElement ? 'Exit Fullscreen' : 'Enter Fullscreen'}
              </button>
            </div>

            <div class="section-heading" style="margin-top:16px;">Keyboard Controls (Click to Remap Primary Key)</div>
            ${keyRows}
          </div>
          <div class="modal-footer">
            <button class="btn btn-sm" id="set-reset-keys" style="margin-right:auto;">Reset Default Keys</button>
            <button class="btn btn-primary" data-close>Save & Close</button>
          </div>
        </div>
      </div>
    `;

    const musicSlider = container.querySelector('#set-music') as HTMLInputElement;
    const sfxSlider = container.querySelector('#set-sfx') as HTMLInputElement;
    const valMusic = container.querySelector('#val-music')!;
    const valSfx = container.querySelector('#val-sfx')!;

    musicSlider.oninput = () => {
      settings.musicVolume = Number(musicSlider.value) / 100;
      valMusic.textContent = `${musicSlider.value}%`;
      audio.setVolumes(settings.musicVolume, settings.sfxVolume);
      save.save();
    };

    sfxSlider.oninput = () => {
      settings.sfxVolume = Number(sfxSlider.value) / 100;
      valSfx.textContent = `${sfxSlider.value}%`;
      audio.setVolumes(settings.musicVolume, settings.sfxVolume);
      audio.playSfx('ui_click');
      save.save();
    };

    (container.querySelector('#set-reduced') as HTMLButtonElement).onclick = () => {
      settings.reducedEffects = !settings.reducedEffects;
      audio.playSfx('ui_click');
      save.save();
      render();
    };

    (container.querySelector('#set-touch') as HTMLButtonElement).onclick = () => {
      const order: Array<'auto' | 'on' | 'off'> = ['auto', 'on', 'off'];
      settings.touchControls = order[(order.indexOf(settings.touchControls) + 1) % order.length];
      audio.playSfx('ui_click');
      save.save();
      render();
    };

    (container.querySelector('#set-fullscreen') as HTMLButtonElement).onclick = () => {
      audio.playSfx('ui_click');
      const frame = document.getElementById('stage-frame');
      if (!document.fullscreenElement && frame) {
        void frame.requestFullscreen().then(() => render()).catch(() => {});
      } else if (document.fullscreenElement) {
        void document.exitFullscreen().then(() => render()).catch(() => {});
      }
    };

    (container.querySelector('#set-reset-keys') as HTMLButtonElement).onclick = () => {
      settings.keyBindings = {
        left: [...DEFAULT_KEY_BINDINGS.left],
        right: [...DEFAULT_KEY_BINDINGS.right],
        jump: [...DEFAULT_KEY_BINDINGS.jump],
        run: [...DEFAULT_KEY_BINDINGS.run],
        interact: [...DEFAULT_KEY_BINDINGS.interact],
        pause: [...DEFAULT_KEY_BINDINGS.pause],
      };
      input.setBindings(settings.keyBindings);
      audio.playSfx('ui_click');
      save.save();
      render();
    };

    container.querySelectorAll('[data-remap]').forEach((btn) => {
      (btn as HTMLButtonElement).onclick = () => {
        const action = (btn as HTMLElement).dataset.remap as InputAction;
        capturingAction = action;
        render();
        input.startCapture((code) => {
          capturingAction = null;
          if (code) {
            const list = settings.keyBindings[action].filter((c) => c !== code);
            list.unshift(code);
            settings.keyBindings[action] = list;
            input.setBindings(settings.keyBindings);
            save.save();
            audio.playSfx('collect_gift');
          }
          render();
        });
      };
    });

    container.querySelectorAll('[data-close]').forEach((el) => {
      (el as HTMLElement).onclick = () => {
        input.cancelCapture();
        audio.playSfx('ui_click');
        onClose();
      };
    });
  };

  render();

  return () => {
    input.cancelCapture();
  };
}
