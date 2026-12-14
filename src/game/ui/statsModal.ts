import { AudioManager } from '../../engine/audio/audioManager';
import { ACHIEVEMENTS, BIOME_ORDER } from '../../engine/constants';
import { formatTime, SaveManager } from '../../engine/save';
import { getTotalGameGiftCount, getTotalGameStarCount } from '../levels';

export function mountStatsModal(
  container: HTMLElement,
  mode: 'noticeboard' | 'desk',
  save: SaveManager,
  audio: AudioManager,
  onClose: () => void,
  onOpenAchievements: () => void
): void {
  const run = save.data.currentRun;
  const life = save.data.lifetime;
  const totalGifts = getTotalGameGiftCount();
  const totalStars = getTotalGameStarCount();
  const lifetimeStars = BIOME_ORDER.filter((b) => life.stages[b].starFound).length;
  const completionPct = save.computeCompletionPct(totalGifts, totalStars);

  const title =
    mode === 'noticeboard'
      ? "📋 Santa's Lodge Noticeboard — Statistics"
      : "📜 Santa's Desk — Personal Delivery Records";

  container.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal-card ${mode === 'desk' ? 'warm' : ''}">
        <div class="modal-header">
          <h2 class="modal-title">${title}</h2>
          <button class="btn-close" data-close>&times;</button>
        </div>
        <div class="modal-body">
          ${
            mode === 'noticeboard'
              ? `
            <div class="section-heading">Current Delivery Session</div>
            <div class="stat-grid">
              <div class="stat-card">
                <div class="stat-label">Status</div>
                <div class="stat-value" style="font-size:13px;">${run.active ? `In Progress` : run.completedRun ? 'Delivered!' : 'Not Started'}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">Checkpoint</div>
                <div class="stat-value">${run.checkpoint} / 10</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">Run Presents</div>
                <div class="stat-value">${run.committedGiftIds.length} / ${totalGifts}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">Run Golden Stars</div>
                <div class="stat-value">${run.committedStarIds.length} / ${totalStars}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">Run Time</div>
                <div class="stat-value">${formatTime(run.elapsedSeconds)}</div>
              </div>
              <div class="stat-card">
                <div class="stat-label">Run Deaths</div>
                <div class="stat-value">${run.deaths}</div>
              </div>
            </div>
          `
              : ''
          }

          <div class="section-heading">Lifetime North Pole Records</div>
          <div class="stat-grid">
            <div class="stat-card">
              <div class="stat-label">Deliveries Completed</div>
              <div class="stat-value">${life.deliveriesCompleted}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Best Delivery Time</div>
              <div class="stat-value">${life.bestCompletionTime !== null ? formatTime(life.bestCompletionTime) : '--:--'}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Best Single-Run Gifts</div>
              <div class="stat-value">${life.highestGiftsSingleRun} / ${totalGifts}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Total Gifts Ever</div>
              <div class="stat-value">${life.totalGiftsCollected}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Golden Stars Found</div>
              <div class="stat-value">${lifetimeStars} / ${totalStars}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Completion</div>
              <div class="stat-value">${Math.max(completionPct, life.highestCompletionPct)}%</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Total Playtime</div>
              <div class="stat-value">${formatTime(life.totalPlaytimeSeconds)}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Total Deaths</div>
              <div class="stat-value">${life.totalDeaths}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Achievements</div>
              <div class="stat-value">${life.achievements.length} / ${ACHIEVEMENTS.length}</div>
            </div>
          </div>

          <div class="section-heading">Santa's Town Minigame Records</div>
          <div class="stat-grid">
            <div class="stat-card">
              <div class="stat-label">Gift Wrapping Best</div>
              <div class="stat-value">${life.minigameScores.giftWrappingBest}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Snowball Best</div>
              <div class="stat-value">${life.minigameScores.snowballBest}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Trees Decorated</div>
              <div class="stat-value">${life.minigameScores.treeDecoratedCount}</div>
            </div>
            <div class="stat-card">
              <div class="stat-label">Reindeer Visits</div>
              <div class="stat-value">${life.minigameScores.reindeerCareSessions}</div>
            </div>
          </div>
        </div>
        <div class="modal-footer">
          <button class="btn btn-gold" id="stats-open-ach">🏆 View Achievements</button>
          <button class="btn btn-primary" data-close>Close</button>
        </div>
      </div>
    </div>
  `;

  (container.querySelector('#stats-open-ach') as HTMLButtonElement).onclick = () => {
    audio.playSfx('ui_click');
    onOpenAchievements();
  };

  container.querySelectorAll('[data-close]').forEach((el) => {
    (el as HTMLElement).onclick = () => {
      audio.playSfx('ui_click');
      onClose();
    };
  });
}
