import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RNG } from '../src/core/rng.js';
import { Clock } from '../src/core/clock.js';
import { createVillager, updateVillager } from '../src/agents/villager.js';
import { decideAction, chatPartnersAt } from '../src/agents/ai.js';
import { POI_BY_ID, VILLAGER_DEFS } from '../src/world/layout.js';

function makeCtx(overrides = {}) {
  return {
    rng: new RNG(42),
    clock: new Clock(),
    villagers: [],
    emit: () => {},
    ...overrides,
  };
}

function makeVillager(job = 'cafe', homeId = 'home1') {
  const def = VILLAGER_DEFS.find((d) => d.job === job) ?? VILLAGER_DEFS[0];
  return createVillager(def, new RNG(7), homeId);
}

test('ai: every decision targets a real POI with matching spot coords', () => {
  const ctx = makeCtx();
  for (let i = 0; i < 300; i++) {
    const v = makeVillager(VILLAGER_DEFS[i % VILLAGER_DEFS.length].job);
    // Randomise needs and time to exercise every branch.
    for (const k of Object.keys(v.needs)) v.needs[k] = ctx.rng.range(0, 100);
    ctx.clock.minutes = ctx.rng.range(0, 1440);
    const p = decideAction(v, ctx);
    assert.ok(POI_BY_ID[p.poiId], `unknown poi ${p.poiId}`);
    assert.equal(p.x, POI_BY_ID[p.poiId].spot.x);
    assert.equal(p.z, POI_BY_ID[p.poiId].spot.z);
    assert.ok(Number.isFinite(p.x) && Number.isFinite(p.z));
    assert.ok(typeof p.label === 'string' && p.label.length > 0);
    assert.ok(['eat', 'social', 'nap', 'fun', 'work', 'sleep'].includes(p.action), p.action);
  }
});

test('ai: at night villagers head home to sleep', () => {
  const clock = new Clock();
  clock.minutes = 23 * 60;
  const ctx = makeCtx({ clock });
  const v = makeVillager('wander');
  for (let i = 0; i < 50; i++) {
    const p = decideAction(v, ctx);
    assert.equal(p.action, 'sleep', `night plan was ${p.action}`);
    assert.equal(p.poiId, v.home.id);
  }
});

test('ai: starving villager eats at the café', () => {
  const ctx = makeCtx();
  ctx.clock.minutes = 12 * 60;
  const v = makeVillager('shop');
  v.needs = { hunger: 2, social: 90, rest: 90, fun: 90 };
  const p = decideAction(v, ctx);
  assert.equal(p.action, 'eat');
  assert.equal(p.poiId, 'cafe');
});

test('ai: walkers actually reach their target and use it', () => {
  const ctx = makeCtx();
  ctx.clock.minutes = 10 * 60;
  const v = makeVillager('garden');
  v.needs = { hunger: 5, social: 80, rest: 80, fun: 80 };
  // Force an eat plan and teleport near the café spot.
  const p = decideAction(v, ctx);
  v.plan = p;
  v.state = 'walk';
  v.x = p.x + 1.5;
  v.z = p.z;

  let guard = 0;
  while (v.state === 'walk' && guard++ < 200) updateVillager(v, 0.5, ctx);
  assert.equal(v.state, 'use', 'villager should arrive');
  assert.ok(Math.hypot(v.x - p.x, v.z - p.z) < 0.01, 'should be exactly on the spot');

  // Using the spot for long enough finishes the activity.
  guard = 0;
  while (v.state === 'use' && guard++ < 200) updateVillager(v, 0.5, ctx);
  assert.equal(v.state, 'idle');
  assert.ok(v.memories.some((m) => m.includes('café')), 'memory of eating');
});

test('ai: chat partners are found within radius only', () => {
  const a = makeVillager('wander');
  const b = makeVillager('wander');
  const c = makeVillager('wander');
  a.x = 0; a.z = 0;
  b.x = 2; b.z = 0;   // within radius 4
  c.x = 30; c.z = 30; // far away
  const ctx = makeCtx({ villagers: [a, b, c] });
  const partners = chatPartnersAt(a, ctx);
  assert.deepEqual(partners.map((p) => p.id), [b.id]);
});

test('villager: needs stay within [0,100] across a long run', () => {
  const ctx = makeCtx();
  const v = makeVillager('mill');
  for (let i = 0; i < 5000; i++) updateVillager(v, 1, ctx);
  for (const [k, val] of Object.entries(v.needs)) {
    assert.ok(val >= 0 && val <= 100, `${k}=${val}`);
  }
  assert.ok(Number.isFinite(v.x) && Number.isFinite(v.z));
});