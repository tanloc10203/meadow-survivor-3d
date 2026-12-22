import { AGENT_CLASSES, DIFFICULTIES, QUALITY_PRESETS, SESSION_KEY, STORAGE_KEY } from './config';
import type { AgentClassId, BannerPos, DifficultyId, MinimapPos, MinimapSize, QualityId, SaveData } from '../types/game';

const VALID_MM_POS: MinimapPos[] = ['bottom-right', 'top-right', 'top-left', 'top-center', 'off'];
const VALID_MM_SIZE: MinimapSize[] = ['sm', 'md', 'lg'];
const VALID_BANNER_POS: BannerPos[] = ['top-right', 'bottom', 'top-center'];

const DEFAULT_SAVE: SaveData = {
  bestTime: 0,
  bestKills: 0,
  quality: 'medium',
  difficulty: 'hard',
  agentClass: 'assault',
  muted: false,
  voiceEnabled: true,
  screenShake: true,
  minimapPos: 'bottom-right',
  minimapSize: 'md',
  bannerPos: 'top-right',
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw);
    const q = parsed.quality as QualityId;
    const d = parsed.difficulty as DifficultyId;
    const a = parsed.agentClass as AgentClassId;
    const mmPos = VALID_MM_POS.includes(parsed.minimapPos) ? (parsed.minimapPos as MinimapPos) : DEFAULT_SAVE.minimapPos;
    const mmSize = VALID_MM_SIZE.includes(parsed.minimapSize) ? (parsed.minimapSize as MinimapSize) : DEFAULT_SAVE.minimapSize;
    const banPos = VALID_BANNER_POS.includes(parsed.bannerPos) ? (parsed.bannerPos as BannerPos) : DEFAULT_SAVE.bannerPos;
    return {
      bestTime: Number(parsed.bestTime) || 0,
      bestKills: Number(parsed.bestKills) || 0,
      quality: QUALITY_PRESETS[q] ? q : 'medium',
      difficulty: DIFFICULTIES[d] ? d : 'hard',
      agentClass: AGENT_CLASSES[a] ? a : 'assault',
      muted: Boolean(parsed.muted),
      voiceEnabled: parsed.voiceEnabled !== undefined ? Boolean(parsed.voiceEnabled) : true,
      screenShake: parsed.screenShake !== undefined ? Boolean(parsed.screenShake) : true,
      minimapPos: mmPos,
      minimapSize: mmSize,
      bannerPos: banPos,
    };
  } catch {
    return { ...DEFAULT_SAVE };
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
