import { $ } from './components/dom';
import type { GameEngine } from '../game/engine';

export interface UpdateService {
  isUpdatingReload: () => boolean;
  showUpdatePopup: (ver: string) => void;
  checkForUpdate: () => Promise<void>;
  finishPostUpdateBoot: (restoredInRun: boolean) => void;
}

const POST_UPDATE_KEY = 'meadowfall_post_update';
const sleep = (ms: number) => new Promise((r) => window.setTimeout(r, ms));

/**
 * Live `/version.json` update detector with an animated Game Patch Downloader
 * that prefetches the new JS/CSS bundle before reloading so the new version boots instantly!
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

  const loaderOverlay = $('update-loader');
  const ulVerFlow = $('ul-ver-flow');
  const ulStatus = $('ul-status');
  const ulFill = $('ul-fill');
  const ulPct = $('ul-pct');

  // Strip temporary cache-bust query param (?v=...) after reloading into a freshly patched build
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('v')) {
      url.searchParams.delete('v');
      window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }
  } catch {
    // Ignore history API issues
  }

  // Hydrate post-update placeholder text immediately if we just reloaded from the Update button
  let postUpdateInfo: { from?: string; to?: string; inRun?: boolean; ts?: number } | null = null;
  try {
    const raw = sessionStorage.getItem(POST_UPDATE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Date.now() - (parsed.ts || 0) < 20000) {
        postUpdateInfo = parsed;
      }
      sessionStorage.removeItem(POST_UPDATE_KEY);
    }
  } catch {
    // Ignore storage issues
  }

  const isBootUpdating = document.documentElement.classList.contains('boot-updating') || Boolean(postUpdateInfo);
  if (isBootUpdating && loaderOverlay) {
    loaderOverlay.classList.remove('hidden', 'fade-out');
    if (ulVerFlow) {
      ulVerFlow.textContent = postUpdateInfo?.from ? `${postUpdateInfo.from} → ${appVersion}` : `Đã tải ${appVersion}`;
    }
    if (ulFill) ulFill.style.transform = 'scaleX(0.92)';
    if (ulPct) ulPct.textContent = '92%';
    if (ulStatus) {
      ulStatus.textContent = postUpdateInfo?.inRun
        ? 'Đang khởi tạo bản mới & khôi phục trận đấu...'
        : 'Đang hoàn tất khởi động phiên bản mới...';
    }
  }

  let latestSeenVersion = rawVersion;
  let updateDismissedUntil = 0;
  let updatingReload = false;

  const setProgress = (pct: number, statusText: string) => {
    const clamped = Math.max(0, Math.min(100, Math.round(pct)));
    if (ulFill) ulFill.style.transform = `scaleX(${(clamped / 100).toFixed(3)})`;
    if (ulPct) ulPct.textContent = `${clamped}%`;
    if (ulStatus) ulStatus.textContent = statusText;
  };

  const showUpdatePopup = (ver: string) => {
    latestSeenVersion = ver;
    utVer.textContent = `v${ver}`;
    versionTag.textContent = `${appVersion} ⬆️`;
    versionTag.classList.add('has-update');
    versionTag.dataset.tipTitle = `🚀 Bản mới v${ver}`;
    versionTag.dataset.tip = `Đã có bản cập nhật v${ver} — bấm để tải & chơi tiếp ngay!`;
    versionTag.dataset.tipAccent = '#fde047';
    if (Date.now() >= updateDismissedUntil) {
      updateToast.classList.remove('hidden');
    }
  };

  const checkForUpdate = async () => {
    if (updatingReload) return;
    try {
      const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data && data.version && data.version !== rawVersion) {
        showUpdatePopup(data.version);
      }
    } catch {
      // Offline / transient network error — ignore silently
    }
  };

  const runAnimatedPatchUpdate = async () => {
    if (updatingReload) return;
    updatingReload = true;

    const targetVer = latestSeenVersion !== rawVersion ? latestSeenVersion : rawVersion;
    const engine = getEngine();
    engine.sound.unlock(true);
    engine.sound.click();

    const inRun = engine.state === 'playing' || engine.state === 'paused' || engine.state === 'levelup';
    if (inRun) {
      engine.saveSession(true);
      if (engine.state === 'playing') engine.pause();
    }

    updateToast.classList.add('hidden');
    if (ulVerFlow) ulVerFlow.textContent = `${appVersion} → v${targetVer}`;
    if (loaderOverlay) loaderOverlay.classList.remove('hidden');

    setProgress(12, inRun ? '💾 Đang lưu toàn bộ tiến trình ván chơi...' : '⚡ Đang chuẩn bị gói cập nhật...');
    await sleep(180);

    // Real prefetch: download fresh index.html + new hashed JS/CSS chunks into browser cache
    setProgress(28, `⬇️ Đang tải bản cập nhật v${targetVer}...`);
    const freshHtmlUrl = `./?v=${encodeURIComponent(targetVer)}&t=${Date.now()}`;
    const assetUrls: string[] = [];
    try {
      const htmlRes = await fetch(freshHtmlUrl, { cache: 'reload' });
      if (htmlRes.ok) {
        const html = await htmlRes.text();
        const matches = html.matchAll(/(?:src|href)=["'](\/?assets\/[^"']+\.(?:js|css))["']/g);
        for (const m of matches) {
          if (m[1]) assetUrls.push(m[1]);
        }
      }
    } catch {
      // Non-blocking fallback
    }

    setProgress(48, `⬇️ Đang tải tài nguyên mới (${Math.max(1, assetUrls.length)} tệp)...`);

    if (assetUrls.length > 0) {
      let done = 0;
      await Promise.all(
        assetUrls.map(async (asset) => {
          try {
            await fetch(asset, { cache: 'force-cache' });
          } catch {
            // Ignore single asset failure
          } finally {
            done++;
            const p = 48 + Math.round((done / assetUrls.length) * 38);
            setProgress(p, `⬇️ Đang tải tài nguyên mới (${done}/${assetUrls.length})...`);
          }
        })
      );
    } else {
      await sleep(220);
      setProgress(82, `⬇️ Đang tải gói cập nhật v${targetVer}...`);
    }

    // Clear stale CacheStorage if any
    setProgress(93, '🧹 Đang áp dụng bản vá & tối ưu bộ nhớ đệm...');
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Ignore
    }
    await sleep(180);

    setProgress(100, `🚀 Hoàn tất! Đang vào ngay v${targetVer}...`);
    engine.sound.loot(3);
    try {
      sessionStorage.setItem(
        POST_UPDATE_KEY,
        JSON.stringify({ from: appVersion, to: `v${targetVer}`, inRun, ts: Date.now() })
      );
    } catch {
      // Ignore storage issues
    }
    await sleep(220);

    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('v', `${targetVer}_${Date.now().toString(36)}`);
    window.location.replace(nextUrl.toString());
  };

  /**
   * Smoothly completes the post-update placeholder loading screen ONLY AFTER the 3D scene
   * and restored run have painted cleanly behind it — zero flash of the Start Menu!
   */
  const finishPostUpdateBoot = (restoredInRun: boolean) => {
    if (!isBootUpdating) {
      document.documentElement.classList.remove('boot-updating');
      return;
    }
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        setProgress(
          100,
          restoredInRun
            ? `✓ Đã lên ${appVersion} — vào lại đúng trận đấu!`
            : `✓ Đã cập nhật ${appVersion} thành công!`
        );
        if (ulStatus) ulStatus.classList.add('done');
        window.setTimeout(() => {
          document.documentElement.classList.remove('boot-updating');
          if (loaderOverlay) {
            loaderOverlay.classList.add('fade-out');
            window.setTimeout(() => {
              loaderOverlay.classList.add('hidden');
              loaderOverlay.classList.remove('fade-out');
              if (ulStatus) ulStatus.classList.remove('done');
            }, 320);
          }
        }, 420);
      });
    });
  };

  btnUpdateNow.addEventListener('click', () => {
    void runAnimatedPatchUpdate();
  });

  btnUpdateLater.addEventListener('click', () => {
    updateToast.classList.add('hidden');
    updateDismissedUntil = Date.now() + 5 * 60 * 1000;
  });

  versionTag.style.pointerEvents = 'auto';
  versionTag.style.cursor = 'pointer';
  versionTag.dataset.tipTitle = '📜 Phiên bản game';
  versionTag.dataset.tip = 'Bấm để xem lịch sử cập nhật (Changelogs).';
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
    finishPostUpdateBoot,
  };
}
