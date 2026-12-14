import { getSpriteAtlas } from '../../art/sprites';
import { AudioManager } from '../../engine/audio/audioManager';
import { ACHIEVEMENTS } from '../../engine/constants';
import { InputManager } from '../../engine/input';
import { formatTime, SaveManager } from '../../engine/save';
import { InputAction, SceneId } from '../../engine/types';
import { getTotalGameGiftCount, getTotalGameStarCount, LEVELS } from '../levels';
import { mountGiftWrappingMinigame } from '../minigames/giftWrapping';
import { mountReindeerCareMinigame } from '../minigames/reindeerCare';
import { mountSnowballChallengeMinigame } from '../minigames/snowballChallenge';
import { mountTreeDecoratingMinigame } from '../minigames/treeDecorating';
import { mountAchievementsModal } from './achievementsModal';
import { mountSettingsModal } from './settingsModal';
import { mountStatsModal } from './statsModal';
import { mountWorldMapModal } from './worldMap';

export type PortraitId = 'santa' | 'pip' | 'holly' | 'jingle' | 'chip' | 'barnaby' | 'elf';

export interface DialogueChoice {
  label: string;
  accent?: boolean;
  nextNodeId?: string;
  action?: () => void;
}

export interface DialogueNode {
  id: string;
  text: string;
  choices?: DialogueChoice[];
  nextNodeId?: string;
}

export interface ConversationSpec {
  speaker: string;
  portrait: PortraitId;
  nodes: DialogueNode[];
  onClose?: () => void;
}

export interface UIActions {
  onEnterGame: () => void;
  onContinueDelivery: () => void;
  onStartFreshDelivery: () => void;
  onTravelToStage: (stageIndex: number) => void;
  onRestartStage: () => void;
  onReturnToTown: () => void;
  onEnterLodge: () => void;
  onExitToTown: () => void;
}

export class UIManager {
  private uiLayer: HTMLElement;
  private toastLayer: HTMLElement;
  private hudWrap: HTMLDivElement;
  private modalWrap: HTMLDivElement;
  private dialogueWrap: HTMLDivElement;
  private titleBanner: HTMLDivElement;
  private coverWrap: HTMLDivElement;
  private endingWrap: HTMLDivElement;
  private touchWrap: HTMLDivElement;

  private activeModalCleanup: (() => void) | null = null;
  private modalOpen = false;

  // Champion Island-style interactive branching dialogue with typewriter effect
  private activeConv: {
    spec: ConversationSpec;
    nodeMap: Map<string, DialogueNode>;
    currentNode: DialogueNode;
    revealedChars: number;
    typeTimer: number | null;
  } | null = null;

  private save: SaveManager;
  private audio: AudioManager;
  private input: InputManager;
  private actions: UIActions;
  private lastHudKey = '';
  private currentScene: SceneId = 'cover';

  constructor(save: SaveManager, audio: AudioManager, input: InputManager, actions: UIActions) {
    this.save = save;
    this.audio = audio;
    this.input = input;
    this.actions = actions;

    this.uiLayer = document.getElementById('ui-layer')!;
    this.toastLayer = document.getElementById('toast-layer')!;

    this.hudWrap = document.createElement('div');
    this.hudWrap.className = 'hud-layer';
    this.modalWrap = document.createElement('div');
    this.modalWrap.className = 'modal-layer';
    this.dialogueWrap = document.createElement('div');
    this.dialogueWrap.className = 'dialogue-layer';
    this.endingWrap = document.createElement('div');
    this.endingWrap.className = 'ending-layer';
    this.coverWrap = this.createCoverOverlay();

    this.titleBanner = document.createElement('div');
    this.titleBanner.className = 'title-banner hidden';
    this.titleBanner.innerHTML = `
      <h1>The Christmas Game</h1>
      <p>Walk around Santa's Lodge &bull; Press [E] or tap Talk to chat</p>
    `;

    this.touchWrap = this.createTouchControls();

    this.uiLayer.append(
      this.hudWrap,
      this.titleBanner,
      this.touchWrap,
      this.coverWrap,
      this.dialogueWrap,
      this.endingWrap,
      this.modalWrap
    );

    window.addEventListener('resize', () => this.syncTouchVisibility());
    this.syncTouchVisibility();
  }

  private createCoverOverlay(): HTMLDivElement {
    const wrap = document.createElement('div');
    wrap.className = 'cover-layer';

    const life = this.save.data.lifetime;
    const run = this.save.data.currentRun;
    const hasSaved = life.deliveriesCompleted > 0 || run.active || life.totalGiftsCollected > 0;
    const subNote = hasSaved
      ? '✨ Welcome back! Your saved progress is waiting inside Santa\'s Lodge'
      : 'Press Enter or click to step inside Santa\'s Lodge';

    wrap.innerHTML = `
      <div class="cover-crest">
        <div class="cover-eyebrow">✦ A North Pole Christmas Adventure ✦</div>
        <h1 class="cover-title">The Christmas Game</h1>
        <div class="cover-divider"></div>
        <p class="cover-tagline">Carry Christmas cheer from Santa's Town across ten magical winter worlds.</p>
        <button class="cover-enter-btn" id="cover-enter-btn">✨ Enter Game</button>
        <div class="cover-subnote">${subNote}</div>
      </div>
    `;

    const enterBtn = wrap.querySelector('#cover-enter-btn') as HTMLButtonElement;
    enterBtn.onclick = () => {
      this.actions.onEnterGame();
    };
    return wrap;
  }

  public setCoverVisible(visible: boolean): void {
    this.coverWrap.classList.toggle('hidden', !visible);
  }

  private createTouchControls(): HTMLDivElement {
    const wrap = document.createElement('div');
    wrap.className = 'touch-controls hidden';
    wrap.innerHTML = `
      <div class="touch-cluster">
        <button class="touch-btn" data-action="left" aria-label="Move Left">◀</button>
        <button class="touch-btn" data-action="right" aria-label="Move Right">▶</button>
      </div>
      <div class="touch-cluster">
        <button class="touch-btn run" data-action="run" aria-label="Run">RUN</button>
        <button class="touch-btn interact" data-action="interact" aria-label="Talk or Use">TALK</button>
        <button class="touch-btn jump" data-action="jump" aria-label="Jump">JUMP</button>
      </div>
    `;

    wrap.querySelectorAll<HTMLButtonElement>('[data-action]').forEach((btn) => {
      const action = btn.dataset.action as InputAction;
      const press = (e: Event) => {
        e.preventDefault();
        btn.classList.add('active');
        this.input.setVirtualAction(action, true);
      };
      const release = (e: Event) => {
        e.preventDefault();
        btn.classList.remove('active');
        this.input.setVirtualAction(action, false);
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    });

    return wrap;
  }

  public syncTouchVisibility(): void {
    const mode = this.save.data.settings.touchControls ?? 'auto';
    const isSmallOrTouch =
      window.innerWidth <= 900 ||
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window;
    const shouldShow =
      this.currentScene !== 'cover' &&
      this.currentScene !== 'ending' &&
      !this.isBlockingGameplay &&
      (mode === 'on' || (mode === 'auto' && isSmallOrTouch));

    this.touchWrap.classList.toggle('hidden', !shouldShow);
    // Hide desktop keyboard hint whenever touch gamepad, dialogue, or modal is active so nothing overlaps!
    this.hudWrap.classList.toggle('hide-hint', shouldShow || this.isBlockingGameplay);
    // Toggle Talk button label nicely between hub & adventure
    const talkBtn = this.touchWrap.querySelector<HTMLButtonElement>('[data-action="interact"]');
    if (talkBtn) {
      talkBtn.style.display = this.currentScene === 'adventure' ? 'none' : 'flex';
    }
  }

  public get isBlockingGameplay(): boolean {
    return this.modalOpen || this.activeConv !== null;
  }

  public dismissTitleBanner(): void {
    this.titleBanner.classList.add('hidden');
  }

  public showToast(icon: string, title: string, desc: string): void {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `
      <div class="toast-icon">${icon}</div>
      <div>
        <div class="toast-title">${title}</div>
        <div class="toast-desc">${desc}</div>
      </div>
    `;
    this.toastLayer.appendChild(el);
    window.setTimeout(() => {
      el.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
      el.style.opacity = '0';
      el.style.transform = 'translateX(20px)';
      window.setTimeout(() => el.remove(), 380);
    }, 3600);
  }

  public showAchievementToast(id: string): void {
    const ach = ACHIEVEMENTS.find((a) => a.id === id);
    if (!ach) return;
    this.audio.playSfx('achievement');
    this.showToast(ach.icon, `Achievement: ${ach.name}`, ach.description);
  }

  // =========================================================================
  // CHAMPION ISLAND-STYLE INTERACTIVE CONVERSATIONS (Portrait + Typewriter + Choices!)
  // =========================================================================
  public startConversation(spec: ConversationSpec): void {
    this.endConversation(false);
    const nodeMap = new Map<string, DialogueNode>();
    for (const n of spec.nodes) nodeMap.set(n.id, n);
    const first = spec.nodes[0];
    if (!first) return;

    this.activeConv = {
      spec,
      nodeMap,
      currentNode: first,
      revealedChars: 0,
      typeTimer: null,
    };
    this.syncTouchVisibility();
    this.beginTypingCurrentNode();
  }

  /** Convenience wrapper for simple linear lines */
  public showDialogue(speaker: string, lines: string[], portrait: PortraitId = 'santa', onClose?: () => void): void {
    const nodes: DialogueNode[] = lines.map((text, idx) => ({
      id: `n${idx}`,
      text,
      nextNodeId: idx < lines.length - 1 ? `n${idx + 1}` : undefined,
    }));
    this.startConversation({ speaker, portrait, nodes, onClose });
  }

  private beginTypingCurrentNode(): void {
    if (!this.activeConv) return;
    if (this.activeConv.typeTimer !== null) {
      window.clearInterval(this.activeConv.typeTimer);
      this.activeConv.typeTimer = null;
    }
    this.activeConv.revealedChars = 0;
    this.renderConversation();

    let blipCounter = 0;
    this.activeConv.typeTimer = window.setInterval(() => {
      if (!this.activeConv) return;
      const fullLen = this.activeConv.currentNode.text.length;
      this.activeConv.revealedChars = Math.min(fullLen, this.activeConv.revealedChars + 2);
      blipCounter++;
      if (blipCounter % 4 === 0 && this.activeConv.revealedChars < fullLen) {
        this.audio.playSfx('npc_talk');
      }
      const textEl = this.dialogueWrap.querySelector('#dlg-text');
      if (textEl) {
        textEl.textContent = this.activeConv.currentNode.text.slice(0, this.activeConv.revealedChars);
      }
      if (this.activeConv.revealedChars >= fullLen) {
        if (this.activeConv.typeTimer !== null) {
          window.clearInterval(this.activeConv.typeTimer);
          this.activeConv.typeTimer = null;
        }
        this.renderConversation();
      }
    }, 24);
  }

  public advanceDialogue(): void {
    if (!this.activeConv) return;
    const node = this.activeConv.currentNode;
    // If still typing, reveal full sentence immediately
    if (this.activeConv.revealedChars < node.text.length) {
      if (this.activeConv.typeTimer !== null) {
        window.clearInterval(this.activeConv.typeTimer);
        this.activeConv.typeTimer = null;
      }
      this.activeConv.revealedChars = node.text.length;
      this.renderConversation();
      return;
    }
    // If there are player reply choices, let the player pick one (or click first with Enter)
    if (node.choices && node.choices.length > 0) {
      return;
    }
    if (node.nextNodeId && this.activeConv.nodeMap.has(node.nextNodeId)) {
      this.activeConv.currentNode = this.activeConv.nodeMap.get(node.nextNodeId)!;
      this.audio.playSfx('npc_talk');
      this.beginTypingCurrentNode();
    } else {
      this.endConversation(true);
    }
  }

  public endConversation(fireOnClose = true): void {
    if (!this.activeConv) return;
    if (this.activeConv.typeTimer !== null) {
      window.clearInterval(this.activeConv.typeTimer);
    }
    const cb = this.activeConv.spec.onClose;
    this.activeConv = null;
    this.dialogueWrap.innerHTML = '';
    this.input.clearAll();
    this.syncTouchVisibility();
    if (fireOnClose && cb) cb();
  }

  private renderConversation(): void {
    if (!this.activeConv) {
      this.dialogueWrap.innerHTML = '';
      return;
    }
    const { spec, currentNode, revealedChars } = this.activeConv;
    const doneTyping = revealedChars >= currentNode.text.length;
    const hasChoices = doneTyping && currentNode.choices && currentNode.choices.length > 0;
    const hasNext = Boolean(currentNode.nextNodeId);

    this.dialogueWrap.innerHTML = `
      <div class="dialogue-wrap">
        <div class="dialogue-portrait">
          <canvas id="dlg-portrait-cv" width="56" height="56"></canvas>
        </div>
        <div class="dialogue-main">
          <div class="dialogue-header">
            <span class="dialogue-speaker">${spec.speaker}</span>
            <button class="btn-close" id="dlg-close-x" title="Close" style="width:24px;height:24px;font-size:14px;">&times;</button>
          </div>
          <div class="dialogue-text" id="dlg-text">${currentNode.text.slice(0, revealedChars)}</div>
          ${
            hasChoices
              ? `<div class="dialogue-choices" id="dlg-choices"></div>`
              : `
                <div class="dialogue-footer">
                  <button class="btn btn-sm btn-gold" id="dlg-next">
                    ${!doneTyping ? 'Skip' : hasNext ? 'Next →' : 'Bye!'}
                  </button>
                </div>
              `
          }
        </div>
      </div>
    `;

    // Draw crisp zoomed pixel portrait with expressive face framing!
    const pCanvas = this.dialogueWrap.querySelector('#dlg-portrait-cv') as HTMLCanvasElement | null;
    if (pCanvas) {
      const pctx = pCanvas.getContext('2d')!;
      pctx.imageSmoothingEnabled = false;
      const atlas = getSpriteAtlas();
      const expr = doneTyping ? 0 : 1; // Animated cheerful expression while speaking!
      let spr: HTMLCanvasElement = atlas.santa[expr];
      if (spec.portrait === 'pip') spr = atlas.npcElves[0][expr];
      else if (spec.portrait === 'holly') spr = atlas.npcElves[1][expr];
      else if (spec.portrait === 'jingle') spr = atlas.npcElves[2][expr];
      else if (spec.portrait === 'chip') spr = atlas.npcElves[3]?.[expr] ?? atlas.npcElves[0][0];
      else if (spec.portrait === 'barnaby') spr = atlas.npcElves[4]?.[expr] ?? atlas.npcElves[0][0];
      else if (spec.portrait === 'elf') spr = atlas.elfRight.idle[0];

      if (spec.portrait === 'santa') {
        // Center Santa's iconic drooping cap, cherry nose, gold spectacles & billowy cloud beard!
        pctx.drawImage(spr, 6, 2, 48, 44, 3, 4, 50, 48);
      } else {
        pctx.drawImage(spr, 2, 2, spr.width - 4, Math.round(spr.height * 0.68), 4, 4, 48, 48);
      }
    }

    (this.dialogueWrap.querySelector('#dlg-close-x') as HTMLButtonElement).onclick = () => {
      this.audio.playSfx('ui_click');
      this.endConversation(true);
    };

    if (hasChoices && currentNode.choices) {
      const wrap = this.dialogueWrap.querySelector('#dlg-choices')!;
      for (const ch of currentNode.choices) {
        const b = document.createElement('button');
        b.className = `dialogue-choice-btn ${ch.accent ? 'accent' : ''}`;
        b.textContent = ch.label;
        b.onclick = () => {
          this.audio.playSfx('ui_click');
          if (ch.action) {
            const act = ch.action;
            this.endConversation(true);
            act();
          } else if (ch.nextNodeId && this.activeConv?.nodeMap.has(ch.nextNodeId)) {
            this.activeConv.currentNode = this.activeConv.nodeMap.get(ch.nextNodeId)!;
            this.beginTypingCurrentNode();
          } else {
            this.endConversation(true);
          }
        };
        wrap.appendChild(b);
      }
    } else {
      const nextBtn = this.dialogueWrap.querySelector('#dlg-next') as HTMLButtonElement | null;
      if (nextBtn) {
        nextBtn.onclick = () => this.advanceDialogue();
      }
    }
  }

  public closeModal(): void {
    if (this.activeModalCleanup) {
      this.activeModalCleanup();
      this.activeModalCleanup = null;
    }
    this.modalWrap.innerHTML = '';
    this.modalOpen = false;
    this.input.clearAll();
    this.syncTouchVisibility();
  }

  private bindBackdropClose(): void {
    const backdrop = this.modalWrap.querySelector('.modal-backdrop') as HTMLElement | null;
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) {
          this.audio.playSfx('ui_click');
          this.closeModal();
        }
      });
    }
  }

  public openWorldMap(): void {
    this.closeModal();
    this.modalOpen = true;
    this.syncTouchVisibility();
    this.activeModalCleanup = mountWorldMapModal(
      this.modalWrap,
      this.save,
      this.audio,
      () => this.closeModal(),
      (stageIndex) => this.actions.onTravelToStage(stageIndex)
    );
    this.bindBackdropClose();
  }

  public openStats(mode: 'noticeboard' | 'desk'): void {
    this.closeModal();
    this.modalOpen = true;
    this.syncTouchVisibility();
    mountStatsModal(
      this.modalWrap,
      mode,
      this.save,
      this.audio,
      () => this.closeModal(),
      () => this.openAchievements()
    );
    this.bindBackdropClose();
  }

  public openAchievements(): void {
    this.closeModal();
    this.modalOpen = true;
    this.syncTouchVisibility();
    mountAchievementsModal(this.modalWrap, this.save, this.audio, () => this.closeModal());
    this.bindBackdropClose();
  }

  public openSettings(): void {
    this.closeModal();
    this.modalOpen = true;
    this.syncTouchVisibility();
    this.activeModalCleanup = mountSettingsModal(
      this.modalWrap,
      this.save,
      this.audio,
      this.input,
      () => this.closeModal()
    );
  }

  public openMinigame(kind: 'tree' | 'wrapping' | 'reindeer' | 'snowball'): void {
    this.closeModal();
    this.modalOpen = true;
    this.syncTouchVisibility();
    if (kind === 'tree') {
      this.activeModalCleanup = mountTreeDecoratingMinigame(this.modalWrap, this.save, this.audio, () =>
        this.closeModal()
      );
    } else if (kind === 'wrapping') {
      this.activeModalCleanup = mountGiftWrappingMinigame(this.modalWrap, this.save, this.audio, () =>
        this.closeModal()
      );
    } else if (kind === 'reindeer') {
      this.activeModalCleanup = mountReindeerCareMinigame(this.modalWrap, this.save, this.audio, () =>
        this.closeModal()
      );
    } else {
      this.activeModalCleanup = mountSnowballChallengeMinigame(this.modalWrap, this.save, this.audio, () =>
        this.closeModal()
      );
    }
  }

  public openDeliveryLaunchPrompt(): void {
    this.closeModal();
    this.modalOpen = true;
    this.syncTouchVisibility();
    const run = this.save.data.currentRun;
    const hasProgress = run.active && (run.checkpoint > 0 || run.committedGiftIds.length > 0 || run.elapsedSeconds > 3);
    const stageName = LEVELS[run.stageIndex]?.name ?? 'The North Pole';

    this.modalWrap.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card narrow warm">
          <div class="modal-header">
            <h2 class="modal-title">🛷 Ready to Deliver?</h2>
            <button class="btn-close" data-close>&times;</button>
          </div>
          <div class="modal-body">
            <p style="margin:0 0 14px; font-size:13.5px; color:var(--text-cream); line-height:1.5;">
              Time to carry the presents across 10 snowy worlds all the way to the little boy's house! Pick up as many gifts and hidden stars as you can along the way.
            </p>
            ${
              hasProgress
                ? `
              <div class="stat-card" style="margin-bottom:14px;">
                <div class="stat-label">Trip In Progress</div>
                <div style="font-weight:800; color:var(--accent-gold); margin-top:3px;">
                  ${stageName} (Stage ${run.stageIndex + 1}/10)
                </div>
                <div style="font-size:12px; color:var(--text-muted); margin-top:3px;">
                  🎁 ${run.committedGiftIds.length} gifts saved &bull; ⏱ ${formatTime(run.elapsedSeconds)}
                </div>
              </div>
            `
                : ''
            }
            <div class="menu-stack">
              ${
                hasProgress
                  ? `<button class="btn btn-green" id="dlv-continue">▶ Keep Going from ${stageName}</button>`
                  : ''
              }
              <button class="btn btn-primary" id="dlv-fresh">
                ${hasProgress ? '↻ Start a Fresh Delivery' : '🛷 Head Out for Delivery!'}
              </button>
              <button class="btn" id="dlv-map">🗺️ Look at the World Map</button>
              <button class="btn" data-close>Hang Out in Town</button>
            </div>
          </div>
        </div>
      </div>
    `;

    const contBtn = this.modalWrap.querySelector('#dlv-continue') as HTMLButtonElement | null;
    if (contBtn) {
      contBtn.onclick = () => {
        this.audio.playSfx('door');
        this.closeModal();
        this.actions.onContinueDelivery();
      };
    }

    (this.modalWrap.querySelector('#dlv-fresh') as HTMLButtonElement).onclick = () => {
      this.audio.playSfx('door');
      this.closeModal();
      this.actions.onStartFreshDelivery();
    };

    (this.modalWrap.querySelector('#dlv-map') as HTMLButtonElement).onclick = () => {
      this.audio.playSfx('ui_click');
      this.openWorldMap();
    };

    this.modalWrap.querySelectorAll('[data-close]').forEach((el) => {
      (el as HTMLElement).onclick = () => {
        this.audio.playSfx('ui_click');
        this.closeModal();
      };
    });
    this.bindBackdropClose();
  }

  public openPauseMenu(scene: SceneId): void {
    this.closeModal();
    this.modalOpen = true;
    this.syncTouchVisibility();
    const inAdv = scene === 'adventure';

    this.modalWrap.innerHTML = `
      <div class="modal-backdrop">
        <div class="modal-card narrow">
          <div class="modal-header">
            <h2 class="modal-title">${inAdv ? '❄️ Taking a Breather' : "🎄 Santa's Town"}</h2>
            <button class="btn-close" data-close>&times;</button>
          </div>
          <div class="modal-body">
            <div class="menu-stack">
              <button class="btn btn-green" data-close>▶ Back to Game</button>
              ${inAdv ? `<button class="btn" id="pm-restart-stage">↺ Retry This Stage</button>` : ''}
              ${inAdv ? `<button class="btn" id="pm-restart-run">↻ Start Delivery Over</button>` : ''}
              <button class="btn" id="pm-map">🗺️ World Map</button>
              <button class="btn" id="pm-stats">📋 Stats &amp; Records</button>
              <button class="btn" id="pm-ach">🏆 Achievements</button>
              <button class="btn" id="pm-settings">⚙️ Settings &amp; Controls</button>
              ${
                inAdv
                  ? `<button class="btn btn-gold" id="pm-return-town">🏠 Head Back to Santa's Town</button>`
                  : scene === 'lodge'
                    ? `<button class="btn btn-gold" id="pm-go-town">⛄ Step Outside to Town</button>`
                    : `<button class="btn btn-gold" id="pm-go-lodge">🔥 Go Inside Santa's Lodge</button>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    const bind = (id: string, fn: () => void) => {
      const el = this.modalWrap.querySelector(id) as HTMLButtonElement | null;
      if (el) {
        el.onclick = () => {
          this.audio.playSfx('ui_click');
          fn();
        };
      }
    };

    bind('#pm-restart-stage', () => {
      this.closeModal();
      this.actions.onRestartStage();
    });
    bind('#pm-restart-run', () => {
      this.closeModal();
      this.actions.onStartFreshDelivery();
    });
    bind('#pm-map', () => this.openWorldMap());
    bind('#pm-stats', () => this.openStats('noticeboard'));
    bind('#pm-ach', () => this.openAchievements());
    bind('#pm-settings', () => this.openSettings());
    bind('#pm-return-town', () => {
      this.closeModal();
      this.actions.onReturnToTown();
    });
    bind('#pm-go-town', () => {
      this.closeModal();
      this.actions.onExitToTown();
    });
    bind('#pm-go-lodge', () => {
      this.closeModal();
      this.actions.onEnterLodge();
    });

    this.modalWrap.querySelectorAll('[data-close]').forEach((el) => {
      (el as HTMLElement).onclick = () => {
        this.audio.playSfx('ui_click');
        this.closeModal();
      };
    });
    this.bindBackdropClose();
  }

  public setEndingOverlay(html: string | null): void {
    if (!html) {
      this.endingWrap.innerHTML = '';
      return;
    }
    if (this.endingWrap.innerHTML !== html) {
      this.endingWrap.innerHTML = html;
      const retBtn = this.endingWrap.querySelector('#ending-return-town') as HTMLButtonElement | null;
      const newBtn = this.endingWrap.querySelector('#ending-new-run') as HTMLButtonElement | null;
      if (retBtn) {
        retBtn.onclick = () => {
          this.audio.playSfx('door');
          this.endingWrap.innerHTML = '';
          this.actions.onReturnToTown();
        };
      }
      if (newBtn) {
        newBtn.onclick = () => {
          this.audio.playSfx('door');
          this.endingWrap.innerHTML = '';
          this.actions.onStartFreshDelivery();
        };
      }
    }
  }

  public updateHud(
    scene: SceneId,
    info?: {
      stageNumber: number;
      stageName: string;
      checkpoint: number;
      provisionalGifts: number;
      provisionalStars: number;
      provisionalSnowflakes: number;
    }
  ): void {
    if (this.currentScene !== scene) {
      this.currentScene = scene;
      this.syncTouchVisibility();
    }

    if (scene === 'cover' || scene === 'ending') {
      if (this.lastHudKey !== scene) {
        this.hudWrap.innerHTML = '';
        this.lastHudKey = scene;
      }
      return;
    }

    const run = this.save.data.currentRun;
    const totalGifts = getTotalGameGiftCount();
    const totalStars = getTotalGameStarCount();

    if (scene === 'adventure' && info) {
      const committed = run.committedGiftIds.length;
      const prov = info.provisionalGifts;
      const stars = run.committedStarIds.length + info.provisionalStars;
      const timeStr = formatTime(run.elapsedSeconds);
      const key = `adv|${info.stageNumber}|${info.checkpoint}|${committed}|${prov}|${stars}|${timeStr}`;
      if (key === this.lastHudKey) return;
      this.lastHudKey = key;

      this.hudWrap.innerHTML = `
        <div class="hud-bar">
          <div class="hud-group">
            <div class="hud-pill">
              🎁 <span class="hud-mono hud-gold">${committed + prov} / ${totalGifts}</span>
              ${prov > 0 ? `<span class="hud-prov">(+${prov})</span>` : ''}
            </div>
            <div class="hud-pill">
              ⭐ <span class="hud-mono hud-gold">${stars} / ${totalStars}</span>
            </div>
            <div class="hud-pill">
              ❄️ <span class="hud-mono hud-cyan">${info.stageNumber}/10 &bull; ${info.stageName}</span>
            </div>
          </div>
          <div class="hud-group">
            <div class="hud-pill">⏱ <span class="hud-mono">${timeStr}</span></div>
            <button class="hud-pill clickable" id="hud-pause-btn">⏸ Menu</button>
          </div>
        </div>
        <div class="hub-quick-bar">
          <div class="controls-hint">
            <span><span class="keycap">←/→</span> Move</span>
            <span><span class="keycap">SHIFT</span> Run</span>
            <span><span class="keycap">SPACE</span> Jump</span>
            <span><span class="keycap">ESC</span> Menu</span>
          </div>
        </div>
      `;
      (this.hudWrap.querySelector('#hud-pause-btn') as HTMLButtonElement).onclick = () => {
        this.audio.playSfx('ui_click');
        this.openPauseMenu('adventure');
      };
      return;
    }

    // Hub HUD (Lodge or Santa's Town)
    const locLabel = scene === 'lodge' ? "🔥 Santa's Lodge" : "❄️ Santa's Town";
    const key = `hub|${scene}|${run.checkpoint}|${this.save.data.lifetime.deliveriesCompleted}`;
    if (key === this.lastHudKey) return;
    this.lastHudKey = key;

    this.hudWrap.innerHTML = `
      <div class="hud-bar">
        <div class="hud-group">
          <div class="hud-pill"><span class="hud-mono hud-gold">${locLabel}</span></div>
          ${
            scene === 'lodge'
              ? `<button class="hud-pill clickable" id="hud-go-town">⛄ Step Outside</button>`
              : `<button class="hud-pill clickable" id="hud-go-lodge">🔥 Go Inside</button>`
          }
          <button class="hud-pill clickable" id="hud-go-delivery" style="border-color:#ffca85; background:linear-gradient(180deg, rgba(196,42,54,0.9), rgba(138,22,36,0.94));">
            🛷 <span class="hud-mono hud-gold">GO OUT FOR DELIVERY</span>
          </button>
        </div>
        <div class="hud-group">
          <button class="hud-pill clickable" id="hud-map-btn">🗺️ Map</button>
          <button class="hud-pill clickable" id="hud-ach-btn">🏆</button>
          <button class="hud-pill clickable" id="hud-set-btn">⚙️</button>
        </div>
      </div>
      <div class="hub-quick-bar">
        <div class="controls-hint">
          <span><span class="keycap">A/D</span> or <span class="keycap">←/→</span> Walk</span>
          <span><span class="keycap">E</span> Talk / Use</span>
          <span><span class="keycap">ESC</span> Menu</span>
        </div>
      </div>
    `;

    const bind = (id: string, fn: () => void) => {
      const el = this.hudWrap.querySelector(id) as HTMLElement | null;
      if (el) {
        el.onclick = () => {
          this.audio.playSfx('ui_click');
          fn();
        };
      }
    };
    bind('#hud-go-town', () => this.actions.onExitToTown());
    bind('#hud-go-lodge', () => this.actions.onEnterLodge());
    bind('#hud-go-delivery', () => this.openDeliveryLaunchPrompt());
    bind('#hud-map-btn', () => this.openWorldMap());
    bind('#hud-ach-btn', () => this.openAchievements());
    bind('#hud-set-btn', () => this.openSettings());
  }
}
