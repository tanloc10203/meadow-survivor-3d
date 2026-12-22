import { AGENT_CLASSES } from '../game/config';
import type { GameEngine } from '../game/engine';
import type { AgentClassId } from '../types/game';
import { $, createModalController, formatTime } from './components/dom';

export interface LeaderboardEntry {
  name: string;
  time: number;
  kills: number;
  level: number;
  agent: AgentClassId;
  diff: string;
}

const LOCAL_LB_KEY = 'meadowfall_local_leaderboard_v1';

function readLocalBoard(): LeaderboardEntry[] {
  try {
    const raw = localStorage.getItem(LOCAL_LB_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function writeLocalBoard(entries: LeaderboardEntry[]) {
  try {
    localStorage.setItem(LOCAL_LB_KEY, JSON.stringify(entries.slice(0, 10)));
  } catch {
    // Ignore storage errors
  }
}

export function createLeaderboardModal(engine: GameEngine, onVisibilityChange: (open: boolean) => void) {
  const overlay = $('overlay-leaderboard');
  const closeBtn = $('btn-lb-close');
  const listEl = $('lb-list');
  const statusEl = $('lb-status');

  const renderRows = (entries: LeaderboardEntry[]) => {
    if (!entries.length) {
      listEl.innerHTML = `<div class="lb-empty">Chưa có kỷ lục nào — hãy là người đầu tiên ghi danh Top 1!</div>`;
      return;
    }
    const medals = ['🥇', '🥈', '🥉'];
    listEl.innerHTML = entries
      .map((e, i) => {
        const ag = AGENT_CLASSES[e.agent] || AGENT_CLASSES.assault;
        const rank = medals[i] || `#${i + 1}`;
        return `
          <div class="lb-row${i < 3 ? ` top-${i + 1}` : ''}">
            <span class="lb-rank">${rank}</span>
            <div class="lb-player">
              <strong>${e.name}</strong>
              <small>${ag.icon} ${ag.name} · Lv.${e.level}</small>
            </div>
            <div class="lb-stats">
              <strong class="lb-time">${formatTime(e.time)}</strong>
              <small>☠ ${e.kills.toLocaleString('vi-VN')}</small>
            </div>
          </div>
        `;
      })
      .join('');
  };

  const refresh = async () => {
    statusEl.textContent = 'Đang tải bảng xếp hạng...';
    const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (isLocal) {
      renderRows(readLocalBoard());
      statusEl.textContent = 'Chế độ cục bộ (Local)';
      return;
    }
    try {
      const r = await fetch('/api/leaderboard', { cache: 'no-store' });
      if (r.ok) {
        const d = await r.json();
        const entries = Array.isArray(d?.entries) ? d.entries : [];
        if (entries.length > 0) writeLocalBoard(entries);
        renderRows(entries.length > 0 ? entries : readLocalBoard());
        statusEl.textContent = 'Top 10 Sinh Tồn Toàn Cầu (Realtime)';
        return;
      }
    } catch {
      // Fallback to local cache
    }
    renderRows(readLocalBoard());
    statusEl.textContent = 'Đang hiển thị bản lưu gần nhất';
  };

  const submitScore = async (name: string, time: number, kills: number, level: number): Promise<boolean> => {
    const clean = name.trim().slice(0, 16);
    if (clean.length < 2) return false;
    const entry: LeaderboardEntry = {
      name: clean,
      time: Math.floor(time),
      kills: Math.floor(kills),
      level: Math.floor(level),
      agent: engine.save.agentClass || 'assault',
      diff: engine.difficulty.id,
    };
    try {
      localStorage.setItem('meadowfall_player_name', clean);
    } catch {
      // Ignore
    }
    const local = [...readLocalBoard(), entry]
      .sort((a, b) => b.time - a.time || b.kills - a.kills)
      .slice(0, 10);
    writeLocalBoard(local);

    const isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
    if (isLocal) return true;
    try {
      const r = await fetch('/api/leaderboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
      });
      if (r.ok) {
        const d = await r.json();
        if (Array.isArray(d?.entries)) writeLocalBoard(d.entries);
        return true;
      }
    } catch {
      // Saved locally
    }
    return true;
  };

  const modal = createModalController({
    overlay,
    closeBtn,
    onSoundClick: () => engine.sound.click(),
    onOpen: () => {
      refresh();
    },
    onVisibilityChange,
  });

  return {
    isOpen: modal.isOpen,
    setOpen: modal.setOpen,
    submitScore,
    refresh,
  };
}
