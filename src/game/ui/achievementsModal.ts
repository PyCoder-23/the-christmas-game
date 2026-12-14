import { AudioManager } from '../../engine/audio/audioManager';
import { ACHIEVEMENTS } from '../../engine/constants';
import { SaveManager } from '../../engine/save';

export function mountAchievementsModal(
  container: HTMLElement,
  save: SaveManager,
  audio: AudioManager,
  onClose: () => void
): void {
  const unlockedSet = new Set(save.data.lifetime.achievements);

  const cards = ACHIEVEMENTS.map((a) => {
    const unlocked = unlockedSet.has(a.id);
    return `
      <div class="ach-card ${unlocked ? 'unlocked' : 'locked'}">
        <div class="ach-icon">${unlocked ? a.icon : '🔒'}</div>
        <div>
          <div class="ach-name">${a.name}</div>
          <div class="ach-desc">${a.description}</div>
        </div>
      </div>
    `;
  }).join('');

  container.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card wide">
        <div class="modal-header">
          <h2 class="modal-title">🏆 North Pole Achievements (${unlockedSet.size} / ${ACHIEVEMENTS.length})</h2>
          <button class="btn-close" data-close>&times;</button>
        </div>
        <div class="modal-body">
          <div class="ach-grid">${cards}</div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-primary" data-close>Close</button>
        </div>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-close]').forEach((el) => {
    (el as HTMLElement).onclick = () => {
      audio.playSfx('ui_click');
      onClose();
    };
  });
}
