import type { BannerPos, DifficultyId, MinimapPos, MinimapSize } from '../types/game';
import type { GameEngine } from '../game/engine';
import type { HudController } from './hud';
import { $, createModalController } from './components/dom';

export interface SettingsModalOptions {
  engine: GameEngine;
  hud: HudController;
  syncDifficultyButtons: (id: DifficultyId) => void;
  onVisibilityChange: (open: boolean) => void;
}

/**
 * Dedicated in-game & pause Settings modal:
 * live Difficulty, Graphics (including ⚡ 120 FPS), Minimap position & size,
 * Notification position, SFX, Countdown Voice, FPS HUD & Screen Shake toggles.
 */
export function createSettingsModal({
  engine,
  hud,
  syncDifficultyButtons,
  onVisibilityChange,
}: SettingsModalOptions) {
  const overlay = $('overlay-settings');
  const closeBtn = $('btn-settings-close');
  const backBtn = $('btn-settings-back');

  const togSfx = $<HTMLInputElement>('set-sfx');
  const togVoice = $<HTMLInputElement>('set-voice');
  const togPerf = $<HTMLInputElement>('set-perf');
  const togShake = $<HTMLInputElement>('set-shake');

  const sync = () => {
    syncDifficultyButtons(engine.difficulty.id);
    hud.syncQualityButtons(engine.preset.id);
    hud.applyHudLayout(engine.save.minimapPos, engine.save.minimapSize, engine.save.bannerPos);
    if (togSfx) togSfx.checked = !engine.sound.muted;
    if (togVoice) togVoice.checked = engine.sound.voiceEnabled;
    if (togPerf) togPerf.checked = hud.isPerfVisible();
    if (togShake) togShake.checked = engine.screenShakeEnabled;
  };

  overlay.querySelectorAll<HTMLButtonElement>('[data-minimap-pos]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pos = btn.dataset.minimapPos as MinimapPos;
      engine.sound.click();
      engine.setMinimapPos(pos);
      hud.applyHudLayout(pos, engine.save.minimapSize, engine.save.bannerPos);
    });
  });

  overlay.querySelectorAll<HTMLButtonElement>('[data-minimap-size]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const size = btn.dataset.minimapSize as MinimapSize;
      engine.sound.click();
      engine.setMinimapSize(size);
      hud.applyHudLayout(engine.save.minimapPos, size, engine.save.bannerPos);
    });
  });

  overlay.querySelectorAll<HTMLButtonElement>('[data-banner-pos]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pos = btn.dataset.bannerPos as BannerPos;
      engine.sound.click();
      engine.setBannerPos(pos);
      hud.applyHudLayout(engine.save.minimapPos, engine.save.minimapSize, pos);
    });
  });

  togSfx?.addEventListener('change', () => {
    const muted = !togSfx.checked;
    if (engine.sound.muted !== muted) {
      const next = engine.toggleMute();
      hud.updateMuteIcon(next);
      if (!next) {
        engine.sound.unlock(true);
        engine.sound.click();
      }
    }
  });

  togVoice?.addEventListener('change', () => {
    engine.sound.unlock(true);
    engine.sound.click();
    engine.setVoiceEnabled(togVoice.checked);
  });

  togPerf?.addEventListener('change', () => {
    engine.sound.click();
    hud.setPerfVisible(togPerf.checked);
  });

  togShake?.addEventListener('change', () => {
    engine.sound.click();
    engine.setScreenShake(togShake.checked);
  });

  const modal = createModalController({
    overlay,
    closeBtn,
    onSoundClick: () => engine.sound.click(),
    onOpen: sync,
    onVisibilityChange,
  });

  backBtn?.addEventListener('click', () => {
    engine.sound.click();
    modal.setOpen(false);
  });

  return {
    isOpen: modal.isOpen,
    setOpen: (open: boolean) => {
      if (open) sync();
      modal.setOpen(open);
    },
    sync,
  };
}
