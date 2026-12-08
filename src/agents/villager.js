/**
 * Villager entity: pure data + per-tick behaviour.
 * The renderer reads these fields and draws them; nothing here imports three.js.
 *
 * States: idle -> walk -> use -> idle ...  plus 'sleep' at night.
 */
import { CONFIG } from '../config.js';
import { createNeeds, decayNeeds, restoreNeed } from './needs.js';
import { pickThought } from './thoughts.js';
import { decideAction, chatPartnersAt } from './ai.js';
import { POI_BY_ID, WORKPLACES } from '../world/layout.js';

let nextId = 1;

export function resetVillagerIds() {
  nextId = 1;
}

export function createVillager(def, rng, homeId) {
  const home = POI_BY_ID[homeId];
  const workplaceId = WORKPLACES[def.job] ?? null;
  return {
    id: nextId++,
    name: def.name,
    job: def.job,
    shirt: def.shirt,
    pants: def.pants,
    hair: def.hair,
    skin: def.skin,

    home: { id: home.id, name: home.name },
    work: workplaceId ? { id: workplaceId, name: POI_BY_ID[workplaceId].name } : null,

    x: home.spot.x + rng.range(-2.5, 2.5),
    z: home.spot.z + rng.range(-2.5, 2.5),
    facing: rng.range(0, Math.PI * 2),
    walkPhase: 0,

    state: 'idle',
    stateT: rng.range(0.5, 3), // game-minutes until next decision
    useT: 0,                   // game-minutes left doing current activity
    plan: null,

    needs: createNeeds(rng),
    thought: null,
    bubble: null,
    bubbleT: 0,
    memories: [],
  };
}

export function pushMemory(v, text, day) {
  v.memories.push(`Day ${day} · ${text}`);
  if (v.memories.length > 4) v.memories.shift();
}

export function showBubble(v, text, gameMinutes = CONFIG.villagers.bubbleGameMinutes, ctx = null) {
  v.bubble = text;
  v.bubbleT = gameMinutes;
  v.thought = text;
  if (ctx) ctx.emit('bubble', { villager: v, text });
}

function startPlan(v, ctx) {
  const p = decideAction(v, ctx);
  v.plan = p;
  v.state = 'walk';
  ctx.emit('depart', { villager: v, plan: p });
}

function arrive(v, ctx) {
  const p = v.plan;
  v.state = 'use';
  v.useT = p.action === 'sleep' ? -1 : p.useMinutes; // -1 = sleep until morning
  v.x = p.x;
  v.z = p.z;
  ctx.emit('arrive', { villager: v, poiId: p.poiId, action: p.action });

  if (p.action === 'social') {
    const partners = chatPartnersAt(v, ctx);
    for (const other of partners) {
      restoreNeed(other.needs, 'social', 10);
      ctx.emit('chatted', { a: v, b: other });
    }
    if (partners.length) {
      pushMemory(v, `Chatted with ${partners.map((o) => o.name).join(', ')}`, ctx.clock.day);
      showBubble(v, 'What a lovely chat!', CONFIG.villagers.bubbleGameMinutes, ctx);
    }
    restoreNeed(v.needs, 'social', 6);
  }

  if (p.action === 'sleep') {
    showBubble(v, 'Zzz…', 30, ctx);
  }
}

function applyUse(v, dMinutes, ctx) {
  const p = v.plan;
  if (!p) { v.state = 'idle'; v.stateT = 1; return; }

  if (p.action === 'sleep') {
    // Sleep restores rest fast; wake between 06:00 and 08:00 or when fully rested.
    v.useT -= dMinutes; // counts down from -1 so the morning check can fire
    restoreNeed(v.needs, 'rest', CONFIG.needs.restorePerMinute.rest * 3 * dMinutes);
    const h = ctx.clock.hour;
    if ((h >= 6 && h < 8 && v.useT < -2) || v.needs.rest >= 99.5) {
      v.state = 'idle';
      v.stateT = ctx.rng.range(1, 3);
      v.plan = null;
      pushMemory(v, 'Slept well at home', ctx.clock.day);
    }
    return;
  }

  // Gradual restore while "using" the spot.
  for (const [key, perMin] of Object.entries(p.restore)) {
    restoreNeed(v.needs, key, perMin * dMinutes);
  }

  v.useT -= dMinutes;
  if (v.useT <= 0) {
    finishUse(v, ctx);
  }
}

function finishUse(v, ctx) {
  const p = v.plan;
  v.state = 'idle';
  v.stateT = ctx.rng.range(1, 4);
  v.plan = null;
  if (!p) return;

  pushMemory(v, p.label, ctx.clock.day);
  ctx.emit('used', { villager: v, action: p.action, poiId: p.poiId, plan: p });
  if (p.action === 'eat') ctx.emit('ate', { villager: v });
  if (p.action === 'work') ctx.emit('worked', { villager: v, poiId: p.poiId });
}

function separate(v, ctx, step) {
  // Gentle push-apart so villagers do not stack into one pixel.
  for (const other of ctx.villagers) {
    if (other.id === v.id) continue;
    const dx = v.x - other.x;
    const dz = v.z - other.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.001 && d < 1.1) {
      const push = ((1.1 - d) / 1.1) * step * 0.6;
      v.x += (dx / d) * push;
      v.z += (dz / d) * push;
    }
  }
}

/**
 * Advance one villager by dMinutes of game time.
 * ctx: { rng, clock, villagers, emit }.
 */
export function updateVillager(v, dMinutes, ctx) {
  decayNeeds(v.needs, dMinutes);

  if (v.bubbleT > 0) {
    v.bubbleT -= dMinutes;
    if (v.bubbleT <= 0) {
      v.bubble = null;
      v.bubbleT = 0;
    }
  }

  switch (v.state) {
    case 'idle': {
      v.stateT -= dMinutes;
      if (v.stateT <= 0) startPlan(v, ctx);
      break;
    }

    case 'walk': {
      const p = v.plan;
      if (!p) { v.state = 'idle'; v.stateT = 1; break; }
      const dx = p.x - v.x;
      const dz = p.z - v.z;
      const dist = Math.hypot(dx, dz);
      const step = CONFIG.villagers.walkSpeedPerGameMinute * dMinutes;
      if (dist <= step) {
        arrive(v, ctx);
      } else {
        v.x += (dx / dist) * step;
        v.z += (dz / dist) * step;
        v.facing = Math.atan2(dx, dz);
        v.walkPhase += step * 2.4;
        separate(v, ctx, step);
      }
      break;
    }

    case 'use':
      applyUse(v, dMinutes, ctx);
      break;

    default:
      v.state = 'idle';
      v.stateT = 1;
      break;
  }

  // Spontaneous thoughts.
  if (!v.bubble && ctx.rng.chance(CONFIG.villagers.thinkChancePerMinute * dMinutes)) {
    showBubble(v, pickThought(ctx.rng, v), CONFIG.villagers.bubbleGameMinutes, ctx);
  }
}

/** Player says hi: bubble + tiny social bump + memory. */
export function sayHi(v, ctx) {
  showBubble(v, ctx.rng.pick(['Hi there!', 'Oh, hello!', ' Lovely day, isn’t it?', 'Hi hi!']), 3, ctx);
  restoreNeed(v.needs, 'social', 5);
  pushMemory(v, 'Said hi to a visitor', ctx.clock.day);
  ctx.emit('greeted', { villager: v });
}