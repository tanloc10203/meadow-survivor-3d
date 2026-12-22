import { ATTACHMENTS, getActiveGunEvolution, GUNS, RARITIES } from './lootConfig';
import type { CombatSummary, PlayerState } from '../types/game';

export const WEAPON_ORB_COUNTS = [2, 3, 4, 5, 6, 8] as const;
export const WEAPON_BOLT_COUNTS = [1, 2, 2, 3, 3, 5] as const;

export const DASH_BASE_CD = 2.2;
export const DASH_MIN_CD = 0.55;
const MAG_DASH_CDR = [0.03, 0.06, 0.09, 0.12, 0.15] as const;

export function computeDashCooldown(p: PlayerState, level: number): { dashMaxCd: number; dashCdrPct: number } {
  const hasteMult = Math.max(0.3, p.stats.cooldownMult || 1);
  const levelRed = Math.min(0.18, Math.max(0, level - 1) * 0.015);
  const magRed = p.gear.mag >= 0 ? MAG_DASH_CDR[Math.min(p.gear.mag, 4)] : 0;
  const rawCd = DASH_BASE_CD * hasteMult * (1 - levelRed) * (1 - magRed);
  const dashMaxCd = Math.max(DASH_MIN_CD, Math.round(rawCd * 100) / 100);
  const dashCdrPct = Math.max(0, Math.round((1 - dashMaxCd / DASH_BASE_CD) * 100));
  return { dashMaxCd, dashCdrPct };
}

export function calcXpToNext(level: number): number {
  return Math.round(85 + (level - 1) * 80 + Math.pow(level - 1, 1.82) * 20);
}

export function computeCombatSummary(p: PlayerState, level: number): CombatSummary {
  const gun = GUNS[p.gun.id] || GUNS.m416;
  const rar = RARITIES[p.gun.tier] || RARITIES[0];
  const lvIdx = Math.min(Math.max(0, p.weapons.bow - 1), 5);
  const lvDmg = [1.0, 1.18, 1.22, 1.28, 1.62, 1.75][lvIdx];
  const lvRate = [1.0, 1.0, 1.18, 1.18, 1.35, 1.4][lvIdx];
  const lvExtra = [0, 1, 1, 2, 2, 3][lvIdx];
  const lvPierce = [0, 0, 0, 1, 1, 2][lvIdx];

  const muzDmg = p.gear.muzzle >= 0 ? 1 + (ATTACHMENTS.muzzle.dmgBonus?.[p.gear.muzzle] ?? 0) : 1;
  const magRate = p.gear.mag >= 0 ? 1 + (ATTACHMENTS.mag.rateBonus?.[p.gear.mag] ?? 0) : 1;
  const magExtra = p.gear.mag >= 0 ? ATTACHMENTS.mag.extraPellets?.[p.gear.mag] ?? 0 : 0;
  const scpCrit = p.gear.scope >= 0 ? ATTACHMENTS.scope.critChance?.[p.gear.scope] ?? 0 : 0;
  const apPierce = p.gear.ap >= 0 ? ATTACHMENTS.ap.pierceBonus?.[p.gear.ap] ?? 0 : 0;
  const vestRed = p.gear.vest >= 0 ? ATTACHMENTS.vest.reduction?.[p.gear.vest] ?? 0 : 0;
  const levelCrit = Math.min(0.25, Math.floor((level - 1) / 2) * 0.01);

  const evo = getActiveGunEvolution(p);
  const plusDmg = 1 + (p.gun.plus || 0) * 0.08;
  const plusRate = 1 + (p.gun.plus || 0) * 0.03;
  const perkRate = (p.stats.fireRateMult || 1) * (evo ? evo.rateMult : 1);
  const perkPellets = (p.stats.extraPellets || 0) + (evo ? evo.extraPellets : 0);
  const perkCrit = (p.stats.critChanceBonus || 0) + (evo ? evo.critChance : 0);
  const perkPierce = (p.stats.extraPierce || 0) + (evo ? evo.extraPierce : 0);
  const evoDmg = evo ? evo.dmgMult : 1;
  const gunDmg = Math.round(gun.damage * rar.dmgMult * lvDmg * muzDmg * plusDmg * evoDmg * p.stats.damageMult);
  const dmgBonusPct = Math.round((lvDmg * muzDmg * plusDmg * evoDmg * p.stats.damageMult - 1) * 100);
  const rateBonusPct = Math.round(((rar.rateMult * lvRate * magRate * plusRate * perkRate) / p.stats.cooldownMult - 1) * 100);
  const extraPellets = lvExtra + magExtra + perkPellets;
  const critPct = Math.round(Math.min(1, gun.critBonus + levelCrit + scpCrit + perkCrit) * 100);
  const pierce = gun.pierce + lvPierce + apPierce + perkPierce;
  const armorPct = Math.round(vestRed * 100);
  const cdrPct = Math.round((1 - p.stats.cooldownMult) * 100);
  const lifestealPct = Math.round((p.stats.lifesteal || 0) * 1000) / 10;
  const bossDmgPct = Math.round(((p.stats.bossDamageMult || 1) - 1) * 100);
  const critDmgPct = Math.round(((p.stats.critDmgBonus || 0) + (evo ? evo.critDmg : 0)) * 100);

  return { gunDmg, dmgBonusPct, rateBonusPct, extraPellets, critPct, pierce, armorPct, cdrPct, lifestealPct, bossDmgPct, critDmgPct };
}
