import type { DifficultyId, QualityId } from '../types/game';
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
 * live Difficulty, Graphics (including ⚡ 120 FPS), SFX, Countdown Voice, FPS HUD & Screen Shake toggles.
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
    if (togSfx) togSfx.checked = !engine.sound.muted;
    if (togVoice) togVoice.checked = engine.sound.voiceEnabled;
    if (togPerf) togPerf.checked = hud.isPerfVisible();
    if (togShake) togShake.checked = engine.screenShakeEnabled;
  };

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
