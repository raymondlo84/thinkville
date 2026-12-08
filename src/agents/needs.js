/**
 * Pure needs simulation: decay, restore, clamping and urgency ranking.
 * Needs live in [0, 100]; higher is better.
 */
import { CONFIG } from '../config.js';

export const NEED_KEYS = Object.freeze(['hunger', 'social', 'rest', 'fun']);

export function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function createNeeds(rng) {
  const needs = {};
  for (const k of NEED_KEYS) {
    needs[k] = rng.range(CONFIG.needs.startMin, CONFIG.needs.startMax);
  }
  return needs;
}

/** Decay all needs by game-minutes elapsed. Mutates and returns needs. */
export function decayNeeds(needs, dMinutes) {
  const dHours = dMinutes / 60;
  for (const k of NEED_KEYS) {
    needs[k] = clamp(needs[k] - CONFIG.needs.decayPerHour[k] * dHours, 0, 100);
  }
  return needs;
}

export function restoreNeed(needs, key, amount) {
  needs[key] = clamp(needs[key] + amount, 0, 100);
}

/**
 * Most pressing need: { key, score }.
 * Score = (100 - value) * weight, so 100 means "critical".
 */
export function urgency(needs) {
  let best = null;
  for (const k of NEED_KEYS) {
    const score = (100 - needs[k]) * CONFIG.needs.urgencyWeight[k];
    if (!best || score > best.score) best = { key: k, score };
  }
  return best;
}

/** True when any need is at or below the low threshold. */
export function hasLowNeed(needs) {
  return NEED_KEYS.some((k) => needs[k] <= (CONFIG.needs.lowThreshold ?? 35));
}