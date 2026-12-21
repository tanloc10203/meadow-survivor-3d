import { DIFFICULTIES, QUALITY_PRESETS, SESSION_KEY, STORAGE_KEY } from './config';
import type { DifficultyId, QualityId, SaveData } from '../types/game';

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { bestTime: 0, bestKills: 0, quality: 'medium', difficulty: 'hard', muted: false, voiceEnabled: true, screenShake: true };
    }
    const parsed = JSON.parse(raw);
    const q = parsed.quality as QualityId;
    const d = parsed.difficulty as DifficultyId;
    return {
      bestTime: Number(parsed.bestTime) || 0,
      bestKills: Number(parsed.bestKills) || 0,
      quality: QUALITY_PRESETS[q] ? q : 'medium',
      difficulty: DIFFICULTIES[d] ? d : 'hard',
      muted: Boolean(parsed.muted),
      voiceEnabled: parsed.voiceEnabled !== undefined ? Boolean(parsed.voiceEnabled) : true,
      screenShake: parsed.screenShake !== undefined ? Boolean(parsed.screenShake) : true,
    };
  } catch {
    return { bestTime: 0, bestKills: 0, quality: 'medium', difficulty: 'hard', muted: false, voiceEnabled: true, screenShake: true };
  }
}

export function writeSave(data: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota / private-mode errors
  }
}

export function readSessionRaw(): any | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.v !== 1 || !data.player) return null;
    if (Date.now() - (data.savedAt || 0) > 1000 * 60 * 60 * 24 * 3) return null;
    return data;
  } catch {
    return null;
  }
}

export function writeSessionRaw(payload: unknown): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(payload));
  } catch {
    // Ignore private-mode / quota errors
  }
}

export function clearSessionRaw(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore
  }
}
