import './style.css';
import { GameEngine } from './game/engine';
import type { AgentClassId, DifficultyId, GameState, QualityId } from './types/game';
import { $, formatTime } from './ui/components/dom';
import { createHudController } from './ui/hud';
import { createArmoryModal } from './ui/armoryModal';
import { createChangelogModal } from './ui/changelogModal';
import { createGuideModal } from './ui/guideModal';
import { createLeaderboardModal } from './ui/leaderboardModal';
import { createSettingsModal } from './ui/settingsModal';
import { createUpdateService } from './ui/updateService';
import { initOnlineCounter, initVisitCounter } from './ui/visitCounter';
import { initTooltips } from './ui/components/tooltip';
import { hydrateStaticIcons, iconHtml } from './ui/components/icons';
import { bindTouchControls } from './ui/touchInput';

const QUALITY_ORDER: QualityId[] = ['turbo', 'low', 'medium', 'high'];
const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;

const RAW_VERSION = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.0.0';
const APP_VERSION = `v${RAW_VERSION}`;

const canvas = $<HTMLCanvasElement>('game-canvas');
const overlayMenu = $('overlay-menu');
const btnContinue = $('btn-continue');
const btnPlay = $('btn-play');
const btnGuide = $('btn-guide');
const btnGuidePause = $('btn-guide-pause');
const btnSettingsPause = $('btn-settings-pause');
const btnSettingsHud = $('btn-settings-hud');
const btnMenuPause = $('btn-menu-pause');
const btnArmory = $('btn-armory');
const btnLeaderboard = $('btn-leaderboard');
const btnChangelog = $('btn-changelog');
const lbNameInput = $<HTMLInputElement>('lb-name-input');
const btnLbSubmit = $('btn-lb-submit');
const lbSubmitMsg = $('lb-submit-msg');
const btnResume = $('btn-resume');
const btnRestartPause = $('btn-restart-pause');
const btnRestart = $('btn-restart');
const btnPerf = $('btn-perf');
const btnMute = $('btn-mute');
const btnPause = $('btn-pause');
const pickupPrompt = $('pickup-prompt');

$('version-tag').textContent = APP_VERSION;
$('menu-eyebrow').textContent = `THREE.JS · INSTANCED 3D · ${APP_VERSION}`;
$('pause-version').textContent = `Meadowfall ${APP_VERSION}`;

// Hydrate bespoke Meadowfall Tactical SVG icon pack, custom tooltips & public visit/online badges
hydrateStaticIcons();
initTooltips();
initVisitCounter();
initOnlineCounter();

let engine!: GameEngine;
let armoryModal: ReturnType<typeof createArmoryModal>;
let changelogModal: ReturnType<typeof createChangelogModal>;
let guideModal: ReturnType<typeof createGuideModal>;
let leaderboardModal: ReturnType<typeof createLeaderboardModal>;
let settingsModal: ReturnType<typeof createSettingsModal>;

const overlayPause = $('overlay-pause');

const syncModalVisibility = () => {
  if (!engine) return;
  const anySubModal = Boolean(
    armoryModal?.isOpen() || changelogModal?.isOpen() || guideModal?.isOpen() || leaderboardModal?.isOpen() || settingsModal?.isOpen()
  );
  engine.subModalOpen = anySubModal;
  if (engine.state === 'menu') {
    overlayMenu.classList.toggle('hidden', anySubModal);
  } else if (engine.state === 'paused') {
    overlayPause.classList.toggle('hidden', Boolean(guideModal?.isOpen() || settingsModal?.isOpen()));
  }
};

const hud = createHudController(
  () => engine,
  isTouchDevice,
  (state: GameState) => {
    if (state !== 'menu' && armoryModal?.isOpen()) armoryModal.setOpen(false);
    if (state !== 'menu' && changelogModal?.isOpen()) changelogModal.setOpen(false);
    if (state !== 'menu' && leaderboardModal?.isOpen()) leaderboardModal.setOpen(false);
    if (state === 'gameover') {
      lbSubmitMsg.classList.add('hidden');
      btnLbSubmit.removeAttribute('disabled');
      btnLbSubmit.textContent = 'Gửi';
      try {
        const savedName = localStorage.getItem('meadowfall_player_name');
        if (savedName && !lbNameInput.value) lbNameInput.value = savedName;
      } catch {
        // Ignore
      }
    }
    if (state !== 'menu' && state !== 'paused' && guideModal?.isOpen()) guideModal.setOpen(false);
    if (state !== 'paused' && settingsModal?.isOpen()) settingsModal.setOpen(false);
    if (state === 'menu') {
      const saved = engine?.getSavedSessionMeta();
      if (saved) {
        btnContinue.classList.remove('hidden');
        btnContinue.innerHTML = `${iconHtml('play', 16)} Tiếp tục (Lv.${saved.level} · ${formatTime(saved.elapsed)})`;
      }
    }
    syncModalVisibility();
  }
);

engine = new GameEngine(canvas, hud.callbacks);

const syncDifficultyButtons = (activeId: DifficultyId) => {
  document.querySelectorAll<HTMLElement>('[data-difficulty]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.difficulty === activeId);
  });
};

const syncAgentButtons = (activeId: AgentClassId) => {
  document.querySelectorAll<HTMLElement>('[data-agent]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.agent === activeId);
  });
};

armoryModal = createArmoryModal(engine, syncModalVisibility);
changelogModal = createChangelogModal(engine, syncModalVisibility);
guideModal = createGuideModal(engine, syncModalVisibility);
leaderboardModal = createLeaderboardModal(engine, syncModalVisibility);
settingsModal = createSettingsModal({
  engine,
  hud,
  syncDifficultyButtons,
  onVisibilityChange: syncModalVisibility,
});

hud.syncQualityButtons(engine.preset.id);
hud.updateMuteIcon(engine.sound.muted);
hud.applyHudLayout(engine.save.minimapPos, engine.save.minimapSize, engine.save.bannerPos);
syncDifficultyButtons(engine.difficulty.id);
syncAgentButtons(engine.save.agentClass);

// Live version update detector & reload-with-save service
const updateService = createUpdateService(
  RAW_VERSION,
  APP_VERSION,
  () => engine,
  () => changelogModal.setOpen(true)
);

// Auto-save active session on exit (unless reloading via the Update button)
const persistOnExit = () => {
  if (updateService.isUpdatingReload()) return;
  if (engine.state === 'playing' || engine.state === 'paused' || engine.state === 'levelup') {
    engine.saveSession(false);
  }
};
window.addEventListener('beforeunload', persistOnExit);
window.addEventListener('pagehide', persistOnExit);

// Auto-resume after update reload, or show Continue button on menu
const initialSaved = engine.getSavedSessionMeta();
let restoredFromUpdate = false;
if (initialSaved) {
  if (initialSaved.autoResume) {
    restoredFromUpdate = engine.restoreSession(
      initialSaved,
      `🚀 Đã cập nhật ${APP_VERSION} — chạm hoặc bấm phím bất kỳ để bật âm thanh!`
    );
  } else {
    btnContinue.classList.remove('hidden');
    btnContinue.innerHTML = `${iconHtml('play', 16)} Tiếp tục (Lv.${initialSaved.level} · ${formatTime(initialSaved.elapsed)})`;
  }
}
updateService.finishPostUpdateBoot(restoredFromUpdate);

// Primary menu & HUD buttons
btnContinue.addEventListener('click', () => {
  const saved = engine.getSavedSessionMeta();
  if (saved) engine.restoreSession(saved);
});
btnPlay.addEventListener('click', () => engine.startGame());
btnResume.addEventListener('click', () => engine.resume());
btnRestartPause.addEventListener('click', () => engine.startGame());
btnRestart.addEventListener('click', () => engine.startGame());
btnPause.addEventListener('click', () => engine.togglePause());
pickupPrompt.addEventListener('click', () => engine.interactLoot());
btnPerf.addEventListener('click', () => hud.togglePerf());

btnMute.addEventListener('click', () => {
  const muted = engine.toggleMute();
  hud.updateMuteIcon(muted);
  btnMute.blur();
  if (!muted && engine.sound.ctx && engine.sound.ctx.state !== 'running') {
    engine.sound.ctx.resume().then(() => engine.sound.click()).catch(() => {});
  }
});

btnArmory.addEventListener('click', () => {
  engine.sound.unlock(true);
  engine.sound.click();
  armoryModal.setOpen(true);
});

btnChangelog.addEventListener('click', () => {
  engine.sound.unlock(true);
  engine.sound.click();
  changelogModal.setOpen(true);
});

btnLeaderboard.addEventListener('click', () => {
  engine.sound.unlock(true);
  engine.sound.click();
  leaderboardModal.setOpen(true);
});

btnLbSubmit.addEventListener('click', async () => {
  const name = lbNameInput.value.trim();
  if (name.length < 2) {
    lbSubmitMsg.textContent = 'Nhập tên ít nhất 2 ký tự nhé!';
    lbSubmitMsg.classList.remove('hidden');
    return;
  }
  btnLbSubmit.setAttribute('disabled', 'true');
  btnLbSubmit.textContent = '...';
  await leaderboardModal.submitScore(name, engine.elapsed, engine.kills, engine.level);
  engine.sound.levelUp();
  lbSubmitMsg.textContent = '✅ Đã ghi danh lên Bảng Xếp Hạng Top 10!';
  lbSubmitMsg.classList.remove('hidden');
  btnLbSubmit.textContent = 'Đã gửi';
});

document.querySelectorAll<HTMLButtonElement>('[data-agent]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const a = btn.dataset.agent as AgentClassId;
    engine.setAgentClass(a);
    syncAgentButtons(a);
  });
});

btnGuide.addEventListener('click', () => {
  engine.sound.unlock(true);
  engine.sound.click();
  guideModal.openAt(0);
});

btnGuidePause.addEventListener('click', () => {
  engine.sound.click();
  guideModal.openAt(0);
});

btnSettingsPause.addEventListener('click', () => {
  engine.sound.click();
  settingsModal.setOpen(true);
});

btnSettingsHud.addEventListener('click', () => {
  engine.sound.click();
  btnSettingsHud.blur();
  if (engine.state === 'playing') engine.togglePause();
  if (engine.state === 'paused') settingsModal.setOpen(true);
});

btnMenuPause.addEventListener('click', () => {
  engine.sound.click();
  engine.returnToMenu();
});

document.querySelectorAll<HTMLButtonElement>('[data-difficulty]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const d = btn.dataset.difficulty as DifficultyId;
    engine.setDifficulty(d);
    syncDifficultyButtons(d);
  });
});

document.querySelectorAll<HTMLButtonElement>('[data-quality]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const q = btn.dataset.quality as QualityId;
    engine.setQuality(q);
    hud.syncQualityButtons(q);
  });
});

// Global Web Audio unlock on first gesture & tab return
const unlockAudioOnGesture = () => engine.sound.unlock(true);
window.addEventListener('pointerdown', unlockAudioOnGesture, { capture: true, passive: true });
window.addEventListener('touchstart', unlockAudioOnGesture, { capture: true, passive: true });
window.addEventListener('keydown', unlockAudioOnGesture, { capture: true, passive: true });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !engine.sound.muted && engine.sound.ctx && engine.sound.ctx.state !== 'running') {
    engine.sound.ctx.resume().catch(() => {});
  }
});

// Keyboard navigation for menus, modals, map, level-up & crate pickers
const cycleQuality = (dir: number) => {
  const cur = QUALITY_ORDER.indexOf(engine.preset.id);
  const next = QUALITY_ORDER[(cur + dir + QUALITY_ORDER.length) % QUALITY_ORDER.length];
  engine.setQuality(next);
  hud.syncQualityButtons(next);
};

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const code = e.code;
  const st = engine.state;

  if (st === 'playing') {
    if (code === 'KeyM' || code === 'Tab') {
      e.preventDefault();
      engine.sound.click();
      hud.setMapOpen(!hud.isMapOpen());
    }
    return;
  }

  if (st === 'levelup') {
    if (code === 'ArrowLeft' || code === 'KeyA') {
      e.preventDefault();
      engine.sound.click();
      hud.selectCard(hud.getSelectedCard() - 1);
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      engine.sound.click();
      hud.selectCard(hud.getSelectedCard() + 1);
    } else if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      engine.chooseUpgrade(hud.getSelectedCard());
    } else if (code === 'Digit1') {
      engine.chooseUpgrade(0);
    } else if (code === 'Digit2') {
      engine.chooseUpgrade(1);
    } else if (code === 'Digit3') {
      engine.chooseUpgrade(2);
    }
    return;
  }

  if (st === 'menu') {
    if (guideModal.isOpen()) {
      if (code === 'Escape') { e.preventDefault(); guideModal.setOpen(false); }
      else if (code === 'ArrowLeft' || code === 'KeyA') { e.preventDefault(); guideModal.prev(); }
      else if (code === 'ArrowRight' || code === 'KeyD') { e.preventDefault(); guideModal.next(); }
      return;
    }
    if (changelogModal.isOpen()) {
      if (code === 'Escape') { e.preventDefault(); changelogModal.setOpen(false); }
      return;
    }
    if (armoryModal.isOpen()) {
      if (code === 'Escape') { e.preventDefault(); armoryModal.setOpen(false); }
      return;
    }
    if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      engine.startGame();
    } else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      cycleQuality(code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1);
    }
    return;
  }

  if (st === 'paused') {
    if (settingsModal.isOpen()) {
      if (code === 'Escape') { e.preventDefault(); settingsModal.setOpen(false); }
      return;
    }
    if (guideModal.isOpen()) {
      if (code === 'Escape') { e.preventDefault(); guideModal.setOpen(false); }
      else if (code === 'ArrowLeft' || code === 'KeyA') { e.preventDefault(); guideModal.prev(); }
      else if (code === 'ArrowRight' || code === 'KeyD') { e.preventDefault(); guideModal.next(); }
      return;
    }
    if (code === 'Enter' || code === 'Space') {
      e.preventDefault();
      engine.resume();
    } else if (code === 'KeyR') {
      engine.startGame();
    } else if (code === 'ArrowLeft' || code === 'KeyA' || code === 'ArrowRight' || code === 'KeyD') {
      e.preventDefault();
      cycleQuality(code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1);
    }
    return;
  }

  if (st === 'gameover' && (code === 'Enter' || code === 'Space' || code === 'KeyR')) {
    if (document.activeElement === lbNameInput) return;
    e.preventDefault();
    engine.startGame();
  }
});

// Virtual touch controls
bindTouchControls(engine);

// Expose minimal handle for debugging / automated inspection
window.__meadowfall = engine;

if (import.meta.hot) {
  import.meta.hot.dispose(() => engine.dispose());
}
