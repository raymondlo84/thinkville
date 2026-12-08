/**
 * Pure villager planner: decides what a villager does next based on
 * needs, time of day, job and rng. No side effects — unit-testable.
 *
 * A plan is { action, poiId, x, z, useMinutes, restore, label }.
 */
import { CONFIG } from '../config.js';
import { urgency } from './needs.js';
import { POI_BY_ID, WORKPLACES, SOCIAL_POI_IDS, FUN_POI_IDS } from '../world/layout.js';

function plan(v, action, poiId, useMinutes, restore, label) {
  const poi = POI_BY_ID[poiId];
  return {
    action,
    poiId,
    x: poi.spot.x,
    z: poi.spot.z,
    useMinutes,
    restore,
    label,
  };
}

/** Choose a chat/stroll social spot, preferring variety. */
function socialPlan(v, rng) {
  const poiId = rng.pick(SOCIAL_POI_IDS);
  return plan(v, 'social', poiId, 8, { social: CONFIG.needs.restorePerMinute.social * 0.4, fun: 0.6 },
    `Socialise at the ${POI_BY_ID[poiId].name}`);
}

function funPlan(v, rng) {
  const poiId = rng.pick(FUN_POI_IDS);
  return plan(v, 'fun', poiId, 8, { fun: CONFIG.needs.restorePerMinute.fun },
    `Enjoy the ${POI_BY_ID[poiId].name}`);
}

/**
 * Decide the next plan for villager v.
 * ctx: { rng, clock, villagers }.
 */
export function decideAction(v, ctx) {
  const { rng, clock } = ctx;
  const u = urgency(v.needs);
  const night = clock.isNight();
  const hour = clock.hour;

  // 1) Night (or exhaustion late in the day): go home and sleep.
  if (night && (u.key === 'rest' || hour >= 21 || hour < 5)) {
    return plan(v, 'sleep', v.home.id, 0, {}, 'Sleep at home');
  }

  // 2) Urgent needs win over everything else.
  if (u.score >= CONFIG.needs.urgentScore) {
    switch (u.key) {
      case 'hunger':
        return plan(v, 'eat', 'cafe', 12, { hunger: CONFIG.needs.restorePerMinute.hunger },
          'Eat at the café');
      case 'social':
        return socialPlan(v, rng);
      case 'rest':
        // Daytime nap at home; keeps the routine readable.
        return plan(v, 'nap', v.home.id, 10, { rest: CONFIG.needs.restorePerMinute.rest },
          'Nap at home');
      case 'fun':
        return funPlan(v, rng);
      default:
        break;
    }
  }

  // 3) Daytime work shift for employed villagers (not at night).
  const workplaceId = WORKPLACES[v.job];
  if (workplaceId && hour >= 8 && hour < 20 && rng.chance(0.4)) {
    return plan(v, 'work', workplaceId, 20, { fun: 0.4 },
      `Work at the ${POI_BY_ID[workplaceId].name}`);
  }

  // 4) Otherwise: wander / leisure by mood.
  if (rng.chance(0.5)) return socialPlan(v, rng);
  return funPlan(v, rng);
}

/**
 * On arrival at a social spot, chat with anyone nearby.
 * Returns the list of other villagers chatted with (may be empty).
 */
export function chatPartnersAt(v, ctx) {
  const out = [];
  for (const other of ctx.villagers) {
    if (other.id === v.id) continue;
    const d = Math.hypot(other.x - v.x, other.z - v.z);
    if (d <= CONFIG.villagers.chatRadius) out.push(other);
  }
  return out;
}