import { $ } from './components/dom';
import type { GameEngine } from '../game/engine';

export interface UpdateService {
  isUpdatingReload: () => boolean;
  showUpdatePopup: (ver: string) => void;
  checkForUpdate: () => Promise<void>;
}

/**
 * Live `/version.json` update detector with save-and-resume reload flow.
 */
export function createUpdateService(
  rawVersion: string,
  appVersion: string,
  getEngine: () => GameEngine,
  onOpenChangelog: () => void
): UpdateService {
  const versionTag = $<HTMLButtonElement>('version-tag');
  const updateToast = $('update-toast');
  const utVer = $('ut-ver');
  const btnUpdateNow = $('btn-update-now');
  const btnUpdateLater = $('btn-update-later');

  let latestSeenVersion = rawVersion;
  let updateDismissedUntil = 0;
  let updatingReload = false;

  const showUpdatePopup = (ver: string) => {
    utVer.textContent = `v${ver}`;
    versionTag.textContent = `${appVersion} ⬆️`;
    versionTag.classList.add('has-update');
    versionTag.title = `Có bản mới v${ver} — bấm để cập nhật`;
    if (Date.now() >= updateDismissedUntil) {
      updateToast.classList.remove('hidden');
    }
  };

  const checkForUpdate = async () => {
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.version && data.version !== rawVersion) {
        latestSeenVersion = data.version;
        showUpdatePopup(data.version);
      }
    } catch {
      // Offline / transient network error — ignore silently
    }
  };

  btnUpdateNow.addEventListener('click', () => {
    updatingReload = true;
    const engine = getEngine();
    const inRun = engine.state === 'playing' || engine.state === 'paused' || engine.state === 'levelup';
    if (inRun) engine.saveSession(true);
    window.location.reload();
  });

  btnUpdateLater.addEventListener('click', () => {
    updateToast.classList.add('hidden');
    updateDismissedUntil = Date.now() + 5 * 60 * 1000;
  });

  versionTag.style.pointerEvents = 'auto';
  versionTag.style.cursor = 'pointer';
  versionTag.title = 'Xem nhật ký cập nhật';
  versionTag.addEventListener('click', () => {
    if (latestSeenVersion !== rawVersion) {
      updateDismissedUntil = 0;
      showUpdatePopup(latestSeenVersion);
    } else {
      const engine = getEngine();
      engine.sound.unlock(true);
      engine.sound.click();
      onOpenChangelog();
    }
  });

  window.setInterval(checkForUpdate, 45000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) checkForUpdate();
  });

  (window as unknown as Record<string, unknown>).__showUpdatePopup = showUpdatePopup;

  return {
    isUpdatingReload: () => updatingReload,
    showUpdatePopup,
    checkForUpdate,
  };
}
