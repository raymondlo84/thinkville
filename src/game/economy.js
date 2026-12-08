/**
 * Pure town economy. Gold is earned from work shifts and quest rewards,
 * spent on parties. All mutations go through these helpers.
 */
import { CONFIG } from '../config.js';

export function createEconomy() {
  return {
    gold: CONFIG.economy.startGold,
    earned: 0,
    spent: 0,
  };
}

export function addGold(econ, amount, reason = '') {
  if (!Number.isFinite(amount)) throw new Error(`addGold: bad amount ${amount}`);
  econ.gold += amount;
  econ.earned += amount;
  return { gold: econ.gold, amount, reason };
}

export function spendGold(econ, amount) {
  if (!Number.isFinite(amount) || amount < 0) throw new Error(`spendGold: bad amount ${amount}`);
  if (econ.gold < amount) return false;
  econ.gold -= amount;
  econ.spent += amount;
  return true;
}

/** Wage for finishing a work shift at a job site. */
export function wageFor(job) {
  return CONFIG.economy.wages[job] ?? 0;
}